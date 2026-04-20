import { basename } from "node:path";
import { normalizeRelativePath } from "./normalize.ts";

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function globToRegex(glob: string): RegExp {
  const normalized = normalizeRelativePath(glob);
  let pattern = escapeRegex(normalized)
    .replace(/\\\*\\\*/g, ".*")
    .replace(/\\\*/g, "[^/]*");

  if (normalized.endsWith("/")) {
    pattern = `${pattern}.*`;
  }

  return new RegExp(`^${pattern}$`);
}

export function matchesPathPattern(relativePath: string, pattern: string): boolean {
  const normalizedPath = normalizeRelativePath(relativePath);
  const normalizedPattern = normalizeRelativePath(pattern);

  if (normalizedPattern.endsWith("/")) {
    const prefix = normalizedPattern.slice(0, -1);
    return normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`);
  }

  if (normalizedPattern.includes("/") || normalizedPattern.includes("*")) {
    return globToRegex(normalizedPattern).test(normalizedPath);
  }

  return basename(normalizedPath) === normalizedPattern;
}
