import { relative, sep } from "node:path";

// Boundary checks operate on normalized policy paths.
// Those paths are now resolved through realpath-aware normalization before this check runs.
export function isOutsideCwd(absolutePath: string, cwd: string): boolean {
  const relativePath = relative(cwd, absolutePath);
  return (
    relativePath !== "" &&
    (relativePath === ".." ||
      relativePath.startsWith(`..${sep}`) ||
      relativePath.split(sep).includes(".."))
  );
}
