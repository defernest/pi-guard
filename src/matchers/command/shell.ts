import type { DangerousCommandMatcher } from "./shared.ts";
import { splitIntoSegments } from "./shared.ts";

export function createShellWrapperMatcher(
  matchDangerousCommand: (command: string) => { description: string } | undefined,
): DangerousCommandMatcher {
  return (segments) => {
    for (const words of segments) {
      const cmd = words[0];
      if (!cmd) continue;

      if (!["sh", "bash", "zsh", "fish"].includes(cmd)) continue;

      const shellIndex = words.findIndex((word) => word === "-c" || word === "--command");
      if (shellIndex === -1) continue;

      const nestedCommand = words[shellIndex + 1];
      if (typeof nestedCommand !== "string") continue;

      const nestedMatch = matchDangerousCommand(nestedCommand);
      if (nestedMatch) {
        return `shell wrapper executing ${nestedMatch.description}`;
      }
    }

    return undefined;
  };
}

export function hasDangerousPipeline(tokens: string[]): string | undefined {
  const segments = splitIntoSegments(tokens);

  for (let i = 0; i < segments.length - 1; i += 1) {
    const left = segments[i];
    const right = segments[i + 1];
    if (!left || !right) continue;

    const leftCommand = left[0];
    const rightCommand = right[0];

    if (!leftCommand || !rightCommand) continue;

    const leftLooksRemoteExec =
      (leftCommand === "curl" || leftCommand === "wget" || leftCommand === "fetch") &&
      (rightCommand === "sh" || rightCommand === "bash");

    if (leftLooksRemoteExec) {
      return `pipeline into ${rightCommand}`;
    }
  }

  return undefined;
}
