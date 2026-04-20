import { isSafeBashAllowlisted } from "../policy/allowlists.ts";
import {
  describeKnownRisk,
  hardBlockBashRules,
  knownRiskConfirmRules,
} from "../policy/command-rules.ts";
import type { PolicyDecision } from "../policy/types.ts";
import { evaluatePathAccess } from "./path-guard.ts";
import { extractBashPathCandidates } from "../matchers/path/bash-paths.ts";

export function evaluateBashPolicy(command: string, hasUI: boolean, cwd: string): PolicyDecision {
  // Decision order is intentional:
  // 1. path-derived block
  // 2. hard-block command rules
  // 3. safe bash allowlist
  // 4. default-confirm fallback
  const pathCandidates = extractBashPathCandidates(command, cwd);

  for (const candidate of pathCandidates) {
    const pathDecision = evaluatePathAccess("bash", candidate, cwd);
    if (pathDecision.kind === "block") return pathDecision;
  }

  for (const rule of hardBlockBashRules) {
    if (rule.test(command)) {
      return { kind: "block", reason: rule.reason, details: command };
    }
  }

  if (isSafeBashAllowlisted(command)) {
    return { kind: "allow" };
  }

  const knownRisk = knownRiskConfirmRules.find((rule) => rule.test(command));
  const reason = describeKnownRisk(command) ?? knownRisk?.reason ?? "Non-allowlisted bash command";

  if (!hasUI) {
    return { kind: "block", reason: `Blocked without UI: ${reason}`, details: command };
  }

  return { kind: "confirm", reason, details: command };
}
