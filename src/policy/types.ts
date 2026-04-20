export type PolicyDecision =
  | { kind: "allow" }
  | { kind: "confirm"; reason: string; details?: string }
  | { kind: "block"; reason: string; details?: string };

export type AccessIntent = "read" | "enumerate" | "mutate" | "execute";

export type PathClass =
  | "internalAllowlist"
  | "outsideCwd"
  | "secretFile"
  | "gitInternal"
  | "dependencyTree"
  | "normal";

export type BashDecisionClass = "block" | "allowlistedSafe" | "defaultConfirm";

export interface PathRule {
  id: string;
  kind: Exclude<PathClass, "internalAllowlist" | "outsideCwd" | "normal">;
  patterns: string[];
  policy: Record<AccessIntent, "allow" | "confirm" | "block">;
}

export interface BashRule {
  id: string;
  decision: "block" | "confirm";
  reason: string;
  test(command: string): boolean;
}
