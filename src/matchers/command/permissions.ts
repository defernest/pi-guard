import type { DangerousCommandMatcher } from "./shared.ts";
import { hasExactWord, hasLongOption, hasShortFlag } from "./shared.ts";

export const permissionMatchers: DangerousCommandMatcher[] = [
  (segments) => {
    for (const words of segments) {
      if (words[0] !== "chmod") continue;

      const hasRecursive = hasShortFlag(words, "R") || hasLongOption(words, "recursive");
      const hasWorldWritable = hasExactWord(words, [
        "777",
        "0777",
        "a+rwx",
        "ugo+rwx",
        "7777",
        "1777",
      ]);

      if (hasRecursive && hasWorldWritable) {
        return "insecure recursive permissions";
      }
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      if (words[0] !== "chown") continue;

      const hasRecursive = hasShortFlag(words, "R") || hasLongOption(words, "recursive");

      if (hasRecursive) {
        return "recursive ownership change";
      }
    }

    return undefined;
  },
];
