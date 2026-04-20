# pi-guard — Rule Editing Guide

Purpose: document the expected process for adding, editing, and reviewing policy rules.

## Principles

1. Policy changes must be code-reviewed as security changes.
2. Every new rule starts with tests.
3. Rules should stay small, explicit, and auditable.
4. Allowlists must stay narrower than denylists.
5. Documentation must match enforcement.

---

## 1. Where rules live

### Bash safe allowlist
File:
- `src/policy/allowlists.ts`

Use this file for:
- exact safe commands
- narrowly scoped safe command families
- small wrappers like `cd ./ && <safe-command>`

Do not use it for:
- broad executable-name allowlists
- commands whose safety depends on project-specific context
- commands that can mutate the filesystem, network, or deployment state

### Bash hard-block and known-risk families
File:
- `src/policy/command-rules.ts`

Use this file for:
- hard-block command families
- known-risk confirm families
- reason strings shown to users

### Path classes and path policies
File:
- `src/policy/path-rules.ts`

Use this file for:
- protected path classes
- read/enumerate/mutate/execute policy per class

### Path extraction and command parsing
Files:
- `src/matchers/path/bash-paths.ts`
- `src/matchers/command/*`

Use these files when the policy is correct but detection is incomplete.

---

## 2. Process for adding a new rule

### Step 1 — Decide which layer should change

Ask first:
- Is this a path policy problem?
- Is this a command family problem?
- Is this only a parsing / extraction problem?
- Is this actually an allowlist exception?

Examples:
- new secret file pattern -> `path-rules.ts`
- new destructive disk command -> `command-rules.ts`
- shell wrapper not being understood -> `matchers/*`
- safe read-only Bun command -> `allowlists.ts`

### Step 2 — Add tests first

At minimum add:
- one happy-path test
- one denial / block test if relevant
- one regression or edge-case test

Preferred locations:
- `tests/permission-gate.test.ts` for policy outcomes
- `tests/bash-path-extraction.test.ts` for extraction/path-aware bash behavior
- `tests/dangerous-command.test.ts` for command risk matching
- `tests/extension-integration.test.ts` for end-to-end extension wiring

### Step 3 — Implement the rule narrowly

Guidelines:
- prefer exact matches or narrow prefixes
- avoid broad substring checks
- avoid adding special cases in multiple layers unless necessary
- keep reason strings stable unless there is a good reason to change them

### Step 4 — Re-run the full suite

Required checks:
- `bun test`
- `bunx tsc -p tsconfig.json --noEmit`

### Step 5 — Update docs

Update whichever docs are affected:
- `README.md`
- `README.ru.md`
- `docs/security-policy-matrix.md`
- this file, if the maintenance process itself changed

---

## 3. Process for editing an existing rule

When changing an existing rule, keep the change isolated:

1. add or update regression tests that demonstrate the current bug or gap
2. change the smallest possible policy or matcher surface
3. verify there is no silent widening of the allowlist
4. verify that unrelated commands still behave the same
5. update docs if user-visible behavior changed

---

## 4. Checklist for allowlist changes

Before adding anything to the safe bash allowlist, confirm all of the following:

- the command is read-only or diagnostic
- the command does not implicitly execute project scripts
- the command does not mutate files, dependencies, services, or infrastructure
- the command can be described by a small exact/prefix rule
- there is at least one negative test showing a nearby unsafe command is still not allowlisted

Examples of acceptable cases:
- `bun --version`
- `bun --help`
- `bun pm ls`
- `bun pm why <pkg>`
- `bunx tsc --noEmit`

Examples that should usually stay outside the allowlist even if they are common:
- `bun test`
- `npm test`
- `pnpm test`

Examples that should remain outside the allowlist by default:
- `bun run build`
- `bun run <script>`
- arbitrary `bunx <tool>`
- deployment, publish, or mutation commands

---

## 5. Checklist for matcher changes

When editing parsing or extraction logic:

- add at least one false-negative regression test
- add at least one false-positive control test
- prefer command-aware handling over generic guessing
- do not weaken path-derived blocking for existing protected classes

Examples:
- `echo .env` should not become blocked just because `.env` looks like a path
- `bash -c "cat .env"` should still be caught
- quoted path-bearing flags should still work

---

## 6. Commit hygiene

Recommended commit shape for security changes:

1. tests first
2. implementation
3. docs

If the change is large, split commits by concern where practical:
- tests
- policy/matcher implementation
- docs

This makes review and rollback easier.
