import type { DangerousCommandMatcher } from "./shared.ts";
import { hasLongOption, hasShortFlag } from "./shared.ts";

export const destructionMatchers: DangerousCommandMatcher[] = [
  (segments) => {
    for (const words of segments) {
      if (words[0] !== "rm") continue;

      const hasRecursive = hasShortFlag(words, "r") || hasShortFlag(words, "R") || hasLongOption(words, "recursive");
      const hasForce = hasShortFlag(words, "f") || hasLongOption(words, "force");

      if (hasRecursive && hasForce) {
        return "recursive force delete";
      }
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      if (words[0] === "shred") return "secure file overwrite";
    }

    return undefined;
  },
];
