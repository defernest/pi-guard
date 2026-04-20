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
    id: "known-dangerous",
    decision: "confirm",
    reason: "risky shell command",
    test: (command) => isKnownRiskCommand(command),
  },
];

export function describeKnownRisk(command: string): string | undefined {
  return describeKnownRiskCommand(command);
}

export { dangerousCommandMatchers };
