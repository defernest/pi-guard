import type { DangerousCommandMatcher } from "./shared.ts";
import { hasArg } from "./shared.ts";

export const diskMatchers: DangerousCommandMatcher[] = [
  (segments) => {
    for (const words of segments) {
      if (words[0] !== "dd") continue;
      if (hasArg(words, "of=")) return "disk write operation";
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      const cmd = words[0];
      if (cmd === "mkfs" || cmd?.startsWith("mkfs.")) return "filesystem format";
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      if (words[0] === "wipefs") return "filesystem signature wipe";
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      if (words[0] === "blkdiscard") return "block device discard";
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      const cmd = words[0];
      if (cmd === "fdisk" || cmd === "sfdisk" || cmd === "cfdisk" || cmd === "parted" || cmd === "sgdisk") {
        return "disk partitioning";
      }
    }

    return undefined;
  },
];
