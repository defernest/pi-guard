import type { AccessIntent } from "./types.ts";

const PI_DOCS_ROOT = "node_modules/@mariozechner/pi-coding-agent";

function normalizeRelativePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
}

function isUnder(path: string, dir: string): boolean {
  return path === dir || path.startsWith(`${dir}/`);
}

export function isInternalPathAllowlisted(relativePath: string, intent: AccessIntent): boolean {
  const normalized = normalizeRelativePath(relativePath);

  if (intent === "read") {
    if (normalized === `${PI_DOCS_ROOT}/README.md`) return true;
    if (isUnder(normalized, `${PI_DOCS_ROOT}/docs`)) return true;
    if (isUnder(normalized, `${PI_DOCS_ROOT}/examples`)) return true;
  }

  if (intent === "read" || intent === "enumerate") {
    if (isUnder(normalized, "node_modules")) return true;
  }

  return false;
}

// Precedence note:
// 1. Path-derived block and hard-block bash rules win.
// 2. Safe bash allowlist only bypasses default-confirm.
// 3. Keep this list intentionally tiny and explicit.
const SAFE_BASH_EXACT = new Set([
  "pwd",
  "git status",
  "git diff --stat",
  "git diff --name-only",
  "git branch",
  "git rev-parse --show-toplevel",
]);

const SAFE_BASH_PREFIXES = ["which ", "command -v ", "bun test", "npm test", "pnpm test"];

function isSafeBunCommand(command: string): boolean {
  if (command === "bun --version" || command === "bun -v" || command === "bun --help") return true;
  if (command === "bun pm ls") return true;
  if (command.startsWith("bun pm why ")) return true;

  if (command.startsWith("bunx tsc ")) {
    return command.includes(" --noEmit") || command.endsWith(" --noEmit");
  }

  return false;
}

function isSafeStandaloneCommand(command: string): boolean {
  if (SAFE_BASH_EXACT.has(command)) return true;
  if (isSafeBunCommand(command)) return true;
  return SAFE_BASH_PREFIXES.some((prefix) => command.startsWith(prefix));
}

function isSafeCdThenCommand(command: string): boolean {
  const match = command.match(/^cd\s+(.+?)\s+&&\s+(.+)$/);
  const target = match?.[1];
  const nextCommand = match?.[2];
  if (!target || !nextCommand) return false;

  const normalizedTarget = target.trim();
  if (!normalizedTarget) return false;
  if (![".", "./"].includes(normalizedTarget)) return false;

  return isSafeStandaloneCommand(nextCommand.trim());
}

export function isSafeBashAllowlisted(command: string): boolean {
  const trimmed = command.trim();
  if (!trimmed) return false;
  if (/[;|><`$()]/.test(trimmed)) return false;
  if (trimmed.includes("&&")) return isSafeCdThenCommand(trimmed);
  return isSafeStandaloneCommand(trimmed);
}
