import type { DangerousCommandMatcher } from "./shared.ts";

export const privilegeMatchers: DangerousCommandMatcher[] = [
  (segments) => {
    for (const words of segments) {
      if (words[0] === "sudo") return "superuser command";
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      if (words[0] === "doas") return "privileged command execution";
    }

    return undefined;
  },
  (segments) => {
    for (const words of segments) {
      if (words[0] === "pkexec") return "privileged command execution";
    }

    return undefined;
  },
];
