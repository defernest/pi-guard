import { isInternalPathAllowlisted } from "../../policy/allowlists.ts";
import { pathRules } from "../../policy/path-rules.ts";
import type { AccessIntent, PathClass } from "../../policy/types.ts";
import { isOutsideCwd } from "./boundary.ts";
import { matchesPathPattern } from "./patterns.ts";

export function classifyPath(
  relativePath: string,
  absolutePath: string,
  cwd: string,
  intent: AccessIntent,
): PathClass {
  if (isInternalPathAllowlisted(relativePath, intent)) return "internalAllowlist";
  if (isOutsideCwd(absolutePath, cwd)) return "outsideCwd";

  for (const rule of pathRules) {
    if (rule.patterns.some((pattern) => matchesPathPattern(relativePath, pattern))) {
      return rule.kind;
    }
  }

  return "normal";
}
