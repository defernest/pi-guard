import { pathRules } from "../policy/path-rules.ts";
import type { PolicyDecision } from "../policy/types.ts";
import { getAccessIntent } from "../policy/tool-access.ts";
import { classifyPath } from "../matchers/path/classify.ts";
import { resolveForPolicy, toRelativePath } from "../matchers/path/normalize.ts";

function buildReason(
  toolName: string,
  relativePath: string,
  kind: string,
  intent: "read" | "enumerate" | "mutate" | "execute",
): string {
  switch (kind) {
    case "outsideCwd":
      return `Path \"${relativePath}\" is outside working directory for ${toolName}`;
    case "secretFile":
      if (intent === "mutate") return `Sensitive path is blocked for mutation: ${relativePath}`;
      if (intent === "execute") return `Sensitive path is blocked for bash access: ${relativePath}`;
      return `Sensitive path requires confirmation: ${relativePath}`;
    case "gitInternal":
      return `Git internal path is blocked: ${relativePath}`;
    case "dependencyTree":
      if (intent === "mutate" || intent === "execute") {
        return `Dependency tree mutation is blocked: ${relativePath}`;
      }
      return `Dependency tree access is allowed: ${relativePath}`;
    default:
      return `Access requires confirmation: ${relativePath}`;
  }
}

export function evaluatePathIntent(
  toolName: string,
  rawPath: string,
  cwd: string,
  intent: "read" | "enumerate" | "mutate" | "execute",
): PolicyDecision {
  const { absolutePath, cwdPath } = resolveForPolicy(rawPath, cwd);
  const relativePath = toRelativePath(absolutePath, cwdPath);
  const pathClass = classifyPath(relativePath, absolutePath, cwdPath, intent);

  if (pathClass === "internalAllowlist" || pathClass === "normal") {
    return { kind: "allow" };
  }

  if (pathClass === "outsideCwd") {
    if (intent === "mutate" || intent === "execute") {
      return {
        kind: "block",
        reason: buildReason(toolName, relativePath, pathClass, intent),
        details: relativePath,
      };
    }
    return { kind: "confirm", reason: buildReason(toolName, relativePath, pathClass, intent), details: relativePath };
  }

  const rule = pathRules.find((candidate) => candidate.kind === pathClass);
  const decision = rule?.policy[intent] ?? "allow";
  if (decision === "allow") return { kind: "allow" };
  if (decision === "confirm") {
    return { kind: "confirm", reason: buildReason(toolName, relativePath, pathClass, intent), details: relativePath };
  }
  return { kind: "block", reason: buildReason(toolName, relativePath, pathClass, intent), details: relativePath };
}

export function evaluatePathAccess(
  toolName: string,
  rawPath: string,
  cwd: string,
): PolicyDecision {
  const intent = getAccessIntent(toolName);
  if (!intent) return { kind: "allow" };
  return evaluatePathIntent(toolName, rawPath, cwd, intent);
}
