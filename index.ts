import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { notifyConfirmationRequired } from "../notify.ts";
import { evaluateBashPolicy } from "./src/guards/command-guard.ts";
import { evaluatePathAccess } from "./src/guards/path-guard.ts";
import { isDirectPathTool } from "./src/policy/tool-access.ts";
import { confirmDecision } from "./src/ui/confirm.ts";

export {
  dangerousCommandMatchers,
  dangerousCommandPatterns,
  isDangerousCommand,
  matchDangerousCommand,
} from "./src/matchers/command/index.ts";
export { evaluatePermissionGate } from "./src/permission-gate.ts";
export { evaluateBashPolicy } from "./src/guards/command-guard.ts";
export { evaluatePathAccess } from "./src/guards/path-guard.ts";

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName === "bash") {
      const command = event.input.command;
      if (typeof command !== "string") return undefined;

      const decision = evaluateBashPolicy(command, ctx.hasUI, ctx.cwd);
      if (decision.kind === "allow") return undefined;
      if (decision.kind === "block") {
        return { block: true, reason: decision.reason };
      }

      const allowed = await confirmDecision(decision, ctx.ui, notifyConfirmationRequired);
      if (!allowed) return { block: true, reason: "Blocked by user" };
      return undefined;
    }

    if (!isDirectPathTool(event.toolName)) return undefined;

    const input = event.input as Record<string, unknown>;
    const path = input.path;
    if (typeof path !== "string") return undefined;

    const decision = evaluatePathAccess(event.toolName, path, ctx.cwd);
    if (decision.kind === "allow") return undefined;
    if (decision.kind === "block") {
      return { block: true, reason: decision.reason };
    }

    if (!ctx.hasUI) {
      return { block: true, reason: `Blocked without UI: ${decision.reason}` };
    }

    const allowed = await confirmDecision(decision, ctx.ui, notifyConfirmationRequired);
    if (!allowed) return { block: true, reason: "Blocked by user" };
    return undefined;
  });
}
