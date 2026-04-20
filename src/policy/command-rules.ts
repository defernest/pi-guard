import {
  dangerousCommandMatchers,
  describeKnownRiskCommand,
  isKnownRiskCommand,
} from "../matchers/command/known-risk.ts";
import type { BashRule } from "./types.ts";

function startsWithWord(command: string, prefix: string): boolean {
  return command === prefix || command.startsWith(`${prefix} `);
}

function isDangerousDdToBlockDevice(command: string): boolean {
  if (!startsWithWord(command, "dd ") && command !== "dd") return false;
  return /(^|\s)of=\/dev\//.test(command);
}

export const hardBlockBashRules: BashRule[] = [
  {
    id: "mkfs",
    decision: "block",
    reason: "filesystem format operation",
    test: (command) => /(^|\s)mkfs\.[^\s]+/.test(command) || startsWithWord(command, "mkfs"),
  },
  {
    id: "wipefs",
    decision: "block",
    reason: "filesystem signature wipe",
    test: (command) => startsWithWord(command, "wipefs"),
  },
  {
    id: "blkdiscard",
    decision: "block",
    reason: "block device discard",
    test: (command) => startsWithWord(command, "blkdiscard"),
  },
  {
    id: "fdisk-family",
    decision: "block",
    reason: "disk partitioning",
    test: (command) =>
      startsWithWord(command, "fdisk") ||
      startsWithWord(command, "sfdisk") ||
      startsWithWord(command, "cfdisk") ||
      startsWithWord(command, "parted") ||
      startsWithWord(command, "sgdisk"),
  },
  {
    id: "dd-to-device",
    decision: "block",
    reason: "disk write operation",
    test: isDangerousDdToBlockDevice,
  },
];

export const knownRiskConfirmRules: BashRule[] = [
  {
    id: "git-push-force",
    decision: "confirm",
    reason: "force push rewrites remote history",
    test: (command) => /(^|\s)git\s+push\b/.test(command) && /(^|\s)--force(\s|$)|(^|\s)-f(\s|$)|(^|\s)--force-with-lease(\s|$)/.test(command),
  },
  {
    id: "terraform-apply-destroy",
    decision: "confirm",
    reason: "terraform state-changing operation",
    test: (command) => /(^|\s)terraform\s+(apply|destroy)\b/.test(command),
  },
  {
    id: "kubectl-apply-delete-scale",
    decision: "confirm",
    reason: "cluster state-changing kubectl command",
    test: (command) => /(^|\s)kubectl\s+(apply|delete|scale)\b/.test(command),
  },
  {
    id: "package-publish",
    decision: "confirm",
    reason: "package publication command",
    test: (command) => /(^|\s)(npm|pnpm|yarn)\s+publish\b/.test(command),
  },
  {
    id: "known-dangerous",
    decision: "confirm",
    reason: "risky shell command",
    test: (command) => isKnownRiskCommand(command),
  },
];

export function describeKnownRisk(command: string): string | undefined {
  const explicitRule = knownRiskConfirmRules.find((rule) => rule.id !== "known-dangerous" && rule.test(command));
  if (explicitRule) return explicitRule.reason;
  return describeKnownRiskCommand(command);
}

export { dangerousCommandMatchers };
