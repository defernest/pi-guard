import { isSafeBashAllowlisted } from "../policy/allowlists.ts";
import {
  describeKnownRisk,
  hardBlockBashRules,
  knownRiskConfirmRules,
} from "../policy/command-rules.ts";
import type { PolicyDecision } from "../policy/types.ts";
import { evaluatePathIntent } from "./path-guard.ts";
import { extractBashPathCandidates } from "../matchers/path/bash-paths.ts";
import { getBashPathIntent } from "../matchers/command/intent.ts";

function toBlockedBashPathDecision(
  pathDecision: Extract<PolicyDecision, { kind: "confirm" }>,
  pathIntent: "read" | "mutate",
  command: string,
): Extract<PolicyDecision, { kind: "block" }> {
  const details = pathDecision.details;
  if (details && pathDecision.reason.startsWith("Sensitive path requires confirmation:")) {
    const reason = pathIntent === "mutate"
      ? `Sensitive path is blocked for mutation: ${details}`
      : `Sensitive path is blocked for bash access: ${details}`;
    return { kind: "block", reason, details };
  }

  const commandRisk = describeKnownRisk(command);
  if (commandRisk?.startsWith("container with ") && pathDecision.reason.includes("outside working directory for bash")) {
    return { kind: "block", reason: commandRisk, details: command };
  }

  return { kind: "block", reason: pathDecision.reason, details };
}

export function evaluateBashPolicy(command: string, hasUI: boolean, cwd: string): PolicyDecision {
  // Decision order is intentional:
  // 1. path-derived block
  // 2. hard-block command rules
  // 3. safe bash allowlist
  // 4. default-confirm fallback
  const pathCandidates = extractBashPathCandidates(command, cwd);
  const pathIntent = getBashPathIntent(command);

  for (const candidate of pathCandidates) {
    const pathDecision = evaluatePathIntent("bash", candidate, cwd, pathIntent);
    if (pathDecision.kind === "block") return pathDecision;
    if (pathDecision.kind === "confirm") {
      return toBlockedBashPathDecision(pathDecision, pathIntent, command);
    }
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
