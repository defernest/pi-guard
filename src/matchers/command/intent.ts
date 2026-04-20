function startsWithWord(command: string, word: string): boolean {
  return command === word || command.startsWith(`${word} `);
}

function hasInPlaceSed(command: string): boolean {
  return startsWithWord(command, "sed") && /(^|\s)-i(\s|$)|(^|\s)--in-place(=|\s|$)/.test(command);
}

export function extractNestedShellCommand(command: string): string | undefined {
  const match = command.match(/^(?:sh|bash|zsh|fish)\s+(?:[^\n]*?\s)?(?:-c|--command)\s+("[^"]*"|'[^']*'|\S.*)$/);
  const nested = match?.[1]?.trim();
  if (!nested) return undefined;
  return nested.replace(/^['"]|['"]$/g, "");
}

export function isBashMutationCommand(command: string): boolean {
  const nestedCommand = extractNestedShellCommand(command.trim());
  if (nestedCommand) return isBashMutationCommand(nestedCommand);

  const trimmed = command.trim();
  if (!trimmed) return false;
  if (/(^|\s)(?:>|>>|1>|1>>|2>|2>>|&>|&>>)(\s|$)/.test(trimmed)) return true;

  return (
    startsWithWord(trimmed, "rm") ||
    startsWithWord(trimmed, "mv") ||
    startsWithWord(trimmed, "cp") ||
    startsWithWord(trimmed, "install") ||
    startsWithWord(trimmed, "chmod") ||
    startsWithWord(trimmed, "chown") ||
    startsWithWord(trimmed, "touch") ||
    startsWithWord(trimmed, "mkdir") ||
    startsWithWord(trimmed, "rmdir") ||
    startsWithWord(trimmed, "tee") ||
    startsWithWord(trimmed, "dd") ||
    startsWithWord(trimmed, "mkfs") ||
    startsWithWord(trimmed, "wipefs") ||
    startsWithWord(trimmed, "blkdiscard") ||
    startsWithWord(trimmed, "fdisk") ||
    startsWithWord(trimmed, "sfdisk") ||
    startsWithWord(trimmed, "cfdisk") ||
    startsWithWord(trimmed, "parted") ||
    startsWithWord(trimmed, "sgdisk") ||
    hasInPlaceSed(trimmed)
  );
}

export function getBashPathIntent(command: string): "read" | "mutate" {
  return isBashMutationCommand(command) ? "mutate" : "read";
}
