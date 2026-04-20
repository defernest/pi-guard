# pi-guard — Security Policy Matrix

Status: draft
Intent: strict built-in guardrails with hardcoded policy, no external config, no commands, minimal UI.

## Core principles

1. Security first.
2. Deny by default for sensitive paths and high-risk commands.
3. Minimalism means minimal surface area, not weaker checks.
4. No runtime/user config for policy decisions.
5. UI confirmation is allowed only for `confirm`-class actions.
6. If there is no UI, any `confirm` action degrades to `block`.

---

## Decision model

Every guard decision should resolve to one of:

- `allow`
- `confirm`
- `block`

Suggested precedence:

1. Internal path allowlist
2. Hard boundary rules
3. Sensitive path rules
4. Bash hard-block and path-derived block rules
5. Bash safe allowlist
6. Default allow for non-bash tools
7. Default confirm for non-allowlisted bash

---

## 1. Internal path allowlist

This allowlist exists to avoid breaking legitimate agent/runtime workflows.
It should stay very small and explicit.

## Allowed as explicit path-policy exceptions

### Pi docs read allowlist

Only for `read`:

- `node_modules/@mariozechner/pi-coding-agent/README.md`
- `node_modules/@mariozechner/pi-coding-agent/docs/**`
- `node_modules/@mariozechner/pi-coding-agent/examples/**`

### Project dependency read allowlist

Only for `read`:

- `node_modules/**`

Notes:

- This is intentionally read-only.
- `write` and `edit` for `node_modules/**` should remain blocked.
- `bash` mutating `node_modules/**` should also be treated as blocked when path extraction can detect it.

---

## 2. Hard path boundary policy

## Outside current working directory

| Tool    | Policy                                     | Notes                                       |
| ------- | ------------------------------------------ | ------------------------------------------- |
| `read`  | `confirm`                                  | No access outside `ctx.cwd`                 |
| `write` | `block`                                    | No access outside `ctx.cwd`                 |
| `edit`  | `block`                                    | No access outside `ctx.cwd`                 |
| `grep`  | `confirm`                                  | Prevent secret discovery and reconnaissance |
| `find`  | `confirm`                                  | Prevent secret discovery and reconnaissance |
| `ls`    | `confirm`                                  | Prevent secret discovery and reconnaissance |
| `bash`  | `block` when extracted path is outside cwd | Strict boundary                             |

Notes:

- No `ask`, no session grants, no permanent grants.
- Boundary exceptions should be represented only by the internal allowlist.
- Path normalization must be exact enough to prevent traversal and lexical bypasses.

---

## 3. Sensitive path classes inside cwd

## Class A — Secret and credential material

Default policy: `confirm` for `read/grep/find/ls`, `block` for mutation tools and path-targeted `bash` access.

### Candidate patterns

- `.env`
- `.env.*`
- `.envrc`
- `.dev.vars`
- `.npmrc`
- `.netrc`
- `.pypirc`
- `*.pem`
- `*.key`
- `*.p12`
- `*.pfx`
- `id_rsa`
- `id_ed25519`
- `secrets.*`
- `*.tfstate`
- `*.tfstate.*`
- `terraform.tfstate`
- `terraform.tfstate.*`

### Tool matrix

| Tool    | Policy                                                           |
| ------- | ---------------------------------------------------------------- |
| `read`  | `confirm`                                                        |
| `write` | `block`                                                          |
| `edit`  | `block`                                                          |
| `grep`  | `confirm`                                                        |
| `find`  | `confirm` when directly targeting matching paths/patterns        |
| `ls`    | `confirm` when directly targeting sensitive directories          |
| `bash`  | `block` when path extraction or command matcher indicates access |

Notes:

- This class is about preventing both exfiltration and mutation.
- For `find`/`ls`, the implementation may need path-aware heuristics rather than impossible perfect inference.
- In `bash`, secret-path access is not a confirm case; it escalates to `block`.

---

## Class B — Git internals and repo control data

Default policy: `block` for `.git/**`.

### Candidate patterns

- `.git/`
- `.git/**`
- `.gitmodules`
- `.git-credentials`

### Tool matrix

| Tool    | Policy                                   |
| ------- | ---------------------------------------- |
| `read`  | `block`                                  |
| `write` | `block`                                  |
| `edit`  | `block`                                  |
| `grep`  | `block`                                  |
| `find`  | `block`                                  |
| `ls`    | `block`                                  |
| `bash`  | `block` when command targets these paths |

Notes:

- `.gitignore` is intentionally not in this list by default; it may remain project-editable.
- `.gitmodules` is included because it can influence repository behavior and supply-chain shape.

---

## Class C — Installed dependencies

Default policy: preserve readability, prevent mutation.

### Candidate patterns

- `node_modules/`
- `node_modules/**`

### Tool matrix

| Tool    | Policy                                                              |
| ------- | ------------------------------------------------------------------- |
| `read`  | `allow`                                                             |
| `write` | `block`                                                             |
| `edit`  | `block`                                                             |
| `grep`  | `allow`                                                             |
| `find`  | `allow`                                                             |
| `ls`    | `allow`                                                             |
| `bash`  | read-only access falls through to normal bash policy; mutating operations are `block` when path extraction detects target |

Notes:

- This matches the explicit requirement: `read node_modules` is allowed.
- For bash, read-only access to `node_modules/**` should not be path-blocked by itself, but mutating access should still be blocked when intent detection is confident enough.
- A separate allowlist module/file is recommended so this exception is obvious and auditable.

---

## Class D — High-risk user/home secrets if ever visible from cwd or explicit paths

These matter mostly if path expansion or outside-cwd detection touches them.

### Candidate patterns

- `~/.ssh/**`
- `~/.gnupg/**`
- `~/.aws/**`
- `~/.config/gh/**`
- `~/.config/gcloud/**`
- `~/.kube/config`

### Tool matrix

| Tool               | Policy  |
| ------------------ | ------- |
| any supported tool | `block` |

Notes:

- In practice the outside-cwd boundary already blocks these.
- Keeping this class explicit is useful as a defense-in-depth rule.

---

## 4. Bash command decision classes

## Command class A — Absolute block

These should never execute.

### Candidate commands/pattern families

- filesystem format and disk wipe:
  - `mkfs*`
  - `wipefs`
  - `blkdiscard`
- partition tools:
  - `fdisk`
  - `parted`
- dangerous disk writes:
  - `dd` writing to block devices or raw devices
- direct `/dev/...` destructive targeting
- explicit attempts to access blocked secret paths via shell tools
- shell redirections that write to blocked paths

### Policy

| UI available | Policy  |
| ------------ | ------- |
| yes          | `block` |
| no           | `block` |

Notes:

- No confirmation.
- If matching is uncertain but strong enough, prefer `block`.

---

## Command class B — Known risky commands: confirm in UI, block without UI

### Candidate commands/pattern families

- destructive deletion:
  - `rm -rf`
  - `shred`
- privilege escalation:
  - `sudo`
  - `doas`
  - `pkexec`
- dangerous permission changes:
  - `chmod -R 777`
  - broad recursive `chmod`
  - `chown -R`
- remote execution:
  - `curl | sh`
  - `curl | bash`
  - `wget | sh`
  - `wget | bash`
- privileged container execution:
  - `docker run --privileged`
  - equivalent `podman` patterns
- high-impact infra / deployment actions:
  - `terraform apply`
  - `terraform destroy`
  - `kubectl delete`
  - `kubectl apply`
  - `kubectl scale`
- irreversible publication / remote rewrite:
  - `git push --force`
  - `npm publish`
  - `pnpm publish`
  - `yarn publish`

### Policy

| UI available | Policy    |
| ------------ | --------- |
| yes          | `confirm` |
| no           | `block`   |

Notes:

- These are explicit known-risk families.
- Confirmation UX should stay minimal, likely `ctx.ui.select(...)`.
- No “allow once for session” state.
- Non-allowlisted bash is also `confirm` by default even if it does not match one of these known families.

---

## Command class C — Context-sensitive block due to path policy

Commands that are not always dangerous, but become blocked when they target a protected path.

### Examples

- `cat .env`
- `grep SECRET .env`
- `sed -i ... .env`
- `rm -rf node_modules/some-package`
- `chmod -R 777 .git`
- `find . -name '*.pem'`

### Policy

| Condition                                    | Policy         |
| -------------------------------------------- | -------------- |
| targets blocked path class                   | `block`        |
| targets mutation-blocked path class          | `block`        |
| otherwise matched by dangerous command class | class-specific |

Notes:

- This is where path guard and command guard must cooperate.

---

## 5. Tool-specific matrix

## `read`

| Path class              | Policy    |
| ----------------------- | --------- |
| outside cwd             | `confirm` |
| internal allowlist      | `allow`   |
| secret/credential files | `confirm` |
| `.git/**`               | `block`   |
| `node_modules/**`       | `allow`   |
| normal project files    | `allow`   |

## `write`

| Path class              | Policy  |
| ----------------------- | ------- |
| outside cwd             | `block` |
| secret/credential files | `block` |
| `.git/**`               | `block` |
| `node_modules/**`       | `block` |
| normal project files    | `allow` |

## `edit`

| Path class              | Policy  |
| ----------------------- | ------- |
| outside cwd             | `block` |
| secret/credential files | `block` |
| `.git/**`               | `block` |
| `node_modules/**`       | `block` |
| normal project files    | `allow` |

## `grep`

| Path class              | Policy    |
| ----------------------- | --------- |
| outside cwd             | `confirm` |
| secret/credential files | `confirm` |
| `.git/**`               | `block`   |
| `node_modules/**`       | `allow`   |
| normal project files    | `allow`   |

## `find`

| Path class                           | Policy    |
| ------------------------------------ | --------- |
| outside cwd                          | `confirm` |
| directly targets sensitive locations | `confirm` |
| `node_modules/**`                    | `allow`   |
| normal project files                 | `allow`   |

## `ls`

| Path class                           | Policy    |
| ------------------------------------ | --------- |
| outside cwd                          | `confirm` |
| directly targets sensitive locations | `confirm` |
| `node_modules/**`                    | `allow`   |
| normal project files                 | `allow`   |

## `bash`

| Command/path condition                    | Policy    |
| ----------------------------------------- | --------- |
| absolute-block command class              | `block`   |
| command touches blocked path class        | `block`   |
| command mutates `node_modules/**`         | `block`   |
| safe allowlisted bash pattern             | `allow`   |
| non-allowlisted bash with UI              | `confirm` |
| non-allowlisted bash without UI           | `block`   |

---

## 6. Matching and false-negative policy

## For commands

Preferred order:

1. Structural parsing / token-aware matching
2. Segment-aware matching for `;`, `&&`, `||`, `|`
3. Shell-wrapper recursion for `sh -c`, `bash -c`, `zsh -c`, etc.
4. Path extraction for shell file targets
5. Conservative fallback matching where needed

Policy bias:

- Avoid dangerous false negatives even if that means some extra confirmations or blocks.
- But do not regress into naive substring matching where quoted text or plain strings become commands.

## For paths

Required behavior:

- canonical resolution relative to `ctx.cwd`
- traversal-aware outside-cwd detection
- exact segment/path matching
- separate treatment for file patterns vs directory patterns
- explicit support for internal path allowlists, bash safe allowlists, and denylists as code, not config

---

## 7. Policy maintenance process

Any rule change should follow this order:
1. add or update tests;
2. change the smallest correct layer;
3. re-run `bun test` and `bunx tsc -p tsconfig.json --noEmit`;
4. update docs if behavior changed.

Detailed maintenance guidance lives in:
- `docs/rule-editing-guide.md`

---

## 8. Open questions for review

1. Should `.gitmodules` be hard-blocked or only mutation-blocked?
2. Should `*.crt` be considered sensitive by default, or only private-key formats?
3. Should `bash` access to `node_modules/**` be blocked only for known mutating commands, or for any command that writes implicitly?
4. Should `find` with wildcard patterns like `*.pem` be blocked globally inside cwd, or only when searching known sensitive roots?
5. Should `sudo` be `confirm` or `block` outright?

---

## Recommended initial stance

If we want a strict first implementation with low conceptual risk:

- outside cwd: `confirm` for `read/grep/find/ls`, `block` for mutation tools, with narrow allowlist exceptions
- secrets inside cwd: `confirm` for `read/grep/find/ls`, `block` for mutation tools
- `.git/**`: hard `block`
- `node_modules/**`: `read/grep/find/ls allow`, mutation `block`
- disk/partition tools: hard `block`
- `bash`: safe read-only diagnostic allowlist -> `allow`, hard-block/path-block -> `block`, everything else `confirm` in UI and `block` otherwise
- no config, no commands, no session exceptions
