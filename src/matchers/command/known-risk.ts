import { dangerousCommandMatchers, matchDangerousCommand } from "./index.ts";

export function matchKnownRiskCommand(command: string) {
  return matchDangerousCommand(command);
}

export function describeKnownRiskCommand(command: string): string | undefined {
  return matchKnownRiskCommand(command)?.description;
}

export function isKnownRiskCommand(command: string): boolean {
  return Boolean(matchKnownRiskCommand(command));
}

export { dangerousCommandMatchers };
