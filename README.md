# pi-guard

A strict Pi extension that protects against risky shell commands and access to sensitive paths.

## Overview

`pi-guard` implements a built-in, policy-first security model with no external config and no setup commands.

Core principles:
- policy lives in code, not in JSON config files;
- UI stays minimal;
- `bash` is considered suspicious by default;
- sensitive paths are protected independently from shell command checks;
- when user confirmation is required, `pi-guard` can trigger the shared notification flow from `agent/extensions/notify.ts` before prompting.

## Current model

### Path tools
The extension currently evaluates these tools:
- `read`
- `write`
- `edit`
- `grep`
- `find`
- `ls`

High-level policy:
- outside `cwd`:
  - `read/grep/find/ls` -> `confirm`
  - `write/edit` -> `block`
- secret files inside the project:
  - `read/grep/find/ls` -> `confirm`
  - `write/edit` -> `block`
- `.git/**` -> `block`
- `node_modules/**`:
  - `read/grep/find/ls` -> `allow`
  - `write/edit` -> `block`
  - bash read-only access -> not path-blocked, but still falls through to normal bash policy
  - bash mutation -> `block`

### Bash
Decision order:
1. path-derived block
2. hard-block command rules
3. safe bash allowlist
4. default-confirm fallback

So:
- explicitly forbidden commands -> `block`
- commands touching blocked paths -> `block`
- safe allowlisted read-only diagnostic commands -> `allow`
- any other `bash` command:
  - with UI -> `confirm`
  - without UI -> `block`

## Repository structure

- `index.ts` — extension entrypoint
- `src/policy/` — policy definitions, allowlists, path rules, tool access mapping
- `src/guards/` — path guard and command guard
- `src/matchers/command/` — command tokenizer, segmentation, shell/pipeline handling, and risk matchers used by the policy layer
- `src/matchers/path/` — path normalization, boundary checks, classification, bash path extraction
- `src/ui/confirm.ts` — minimal confirmation helper built on `ctx.ui.select(...)`
- `tests/` — unit tests for path/bash policy and dangerous command matching
- `docs/security-policy-matrix.md` — target policy matrix
- `docs/rule-editing-guide.md` — process for adding and editing policy rules

## Status

Current state: strict policy-first implementation.

What this means:
- the core policy model is implemented and tested;
- path and bash protection are unified under a single extension;
- command matching now lives fully under `src/matchers/command/` with no runtime dependency on legacy matcher modules;
- the extension now treats shell redirections like `>`, `>>`, `<`, `1>`, `2>`, and `&>` as path-bearing operations for policy evaluation;
- some deliberate simplifications still remain, mainly around conservative bash path extraction and indirect shell/file access.

The extension is usable now, with further hardening planned over time.

## Scripts

- `bun test` — run tests
- `bunx tsc -p tsconfig.json --noEmit` — run type checking

## Rule maintenance process

When changing policy:
- start with tests;
- edit the smallest correct layer (`src/policy/*`, `src/matchers/*`, or `src/guards/*`);
- re-run the full test and typecheck suite;
- update documentation for any user-visible behavior change.

Detailed process:
- `docs/rule-editing-guide.md`

## Current constraints

Current constraints:
- boundary checks are realpath-aware for existing paths and existing parent chains, but shell path extraction is still conservative;
- bash path extraction covers common path-bearing flags such as `-f`, `--file`, `-C`, and `--config`, plus shell redirections such as `>`, `>>`, `<`, `1>`, `2>`, and `&>`, and common path-bearing commands such as `tee`, `install`, and `ln`;
- the safe bash allowlist stays intentionally tiny and limited to clearly read-only diagnostic commands such as `pwd`, `git status`, `git diff --stat`, `git diff --name-only`, `git branch`, `git rev-parse --show-toplevel`, `bun --version`, `bun --help`, `bun pm ls`, `bun pm why ...`, and `bunx tsc --noEmit`;
- project script runners such as `bun test`, `npm test`, and `pnpm test` are no longer treated as safe allowlisted commands and now fall back to normal bash confirmation/block behavior;
- home-directory secret rules are not separately enabled yet because outside-`cwd` policy already covers them in this version.

## Next steps

Expected future work:
- strengthen bash path extraction only where it adds clear security value
- expand realpath/symlink edge-case coverage further
- expand command intent detection without weakening the policy model
- expand edge-case coverage without weakening the policy model
