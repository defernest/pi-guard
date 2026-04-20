import type { PolicyDecision } from "./policy/types.ts";
import { evaluateBashPolicy } from "./guards/command-guard.ts";

export type PermissionGateDecision = PolicyDecision;

export function evaluatePermissionGate(
  command: string,
  hasUI: boolean,
  cwd = process.cwd(),
): PermissionGateDecision {
  return evaluateBashPolicy(command, hasUI, cwd);
}
