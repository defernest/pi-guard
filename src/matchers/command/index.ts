import type { DangerousCommandMatch, DangerousCommandMatcher } from "./shared.ts";
import { splitIntoSegments, tokenizeCommand } from "./shared.ts";
import { containerMatchers } from "./container.ts";
import { destructionMatchers } from "./destruction.ts";
import { diskMatchers } from "./disk.ts";
import { permissionMatchers } from "./permissions.ts";
import { privilegeMatchers } from "./privilege.ts";
import { createShellWrapperMatcher, hasDangerousPipeline } from "./shell.ts";

export const dangerousCommandPatterns = [
  "rm -rf",
  "sudo",
  "dd of=",
  "mkfs.",
  "chmod -R 777",
  "chown -R",
  "doas",
  "pkexec",
  "shred",
  "wipefs",
  "blkdiscard",
  "fdisk",
  "sfdisk",
  "cfdisk",
  "parted",
  "sgdisk",
  "docker run --privileged",
  "docker run -v /:/host",
  "curl | sh",
  "wget | bash",
] as const;

export const dangerousCommandMatchers: DangerousCommandMatcher[] = [
  ...destructionMatchers,
  ...privilegeMatchers,
  ...diskMatchers,
  ...permissionMatchers,
  ...containerMatchers,
];

export function matchDangerousCommand(command: string): DangerousCommandMatch | undefined {
  const tokens = tokenizeCommand(command);
  const pipelineMatch = hasDangerousPipeline(tokens);
  const segments = splitIntoSegments(tokens);

  if (pipelineMatch) {
    return {
      kind: "dangerous",
      description: pipelineMatch,
      pattern: segments[0]?.[0] ?? (command.trim() || "unknown"),
    };
  }

  const shellWrapperMatcher = createShellWrapperMatcher(matchDangerousCommand);
  const matchers = [...dangerousCommandMatchers, shellWrapperMatcher];

  for (const matcher of matchers) {
    const description = matcher(segments);
    if (description) {
      return {
        kind: "dangerous",
        description,
        pattern: segments[0]?.[0] ?? (command.trim() || "unknown"),
      };
    }
  }

  return undefined;
}

export function isDangerousCommand(command: string): boolean {
  return matchDangerousCommand(command) !== undefined;
}

export type { DangerousCommandMatch, DangerousCommandMatcher } from "./shared.ts";
