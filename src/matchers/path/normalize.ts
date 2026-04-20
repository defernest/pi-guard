import { existsSync, realpathSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

function realpathIfExists(path: string): string | undefined {
  if (!existsSync(path)) return undefined;

  try {
    return realpathSync.native(path);
  } catch {
    return undefined;
  }
}

function resolveWithExistingAncestor(path: string): string {
  const resolved = resolve(path);
  const suffix: string[] = [];
  let current = resolved;

  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) {
      return resolved;
    }

    suffix.unshift(current.slice(parent.length + (parent.endsWith("/") ? 0 : 1)));
    current = parent;
  }

  const realAncestor = realpathIfExists(current);
  if (!realAncestor) return resolved;
  return resolve(realAncestor, ...suffix);
}

export function resolveFromCwd(inputPath: string, cwd: string): string {
  return resolve(cwd, inputPath);
}

export function resolveForPolicy(inputPath: string, cwd: string): { absolutePath: string; cwdPath: string } {
  const cwdPath = realpathIfExists(cwd) ?? resolve(cwd);
  const lexicalPath = resolveFromCwd(inputPath, cwdPath);
  const absolutePath = realpathIfExists(lexicalPath) ?? resolveWithExistingAncestor(lexicalPath);

  return { absolutePath, cwdPath };
}

export function toRelativePath(absolutePath: string, cwd: string): string {
  return relative(cwd, absolutePath).replace(/\\/g, "/") || ".";
}

export function normalizeRelativePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
}
