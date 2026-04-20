import type { PolicyDecision } from "../policy/types.ts";

export async function confirmDecision(
  decision: Extract<PolicyDecision, { kind: "confirm" }>,
  ui: { select(message: string, options: string[]): Promise<string | undefined> },
  notify?: (title: string, body: string) => void,
): Promise<boolean> {
  if (notify) {
    try {
      notify("Pi", "Confirmation required for a guarded action");
    } catch {
      // Notification delivery is best-effort and must not break the confirmation flow.
    }
  }

  const preview = decision.details ? `\n\n${decision.details}` : "";
  const choice = await ui.select(
    `[!] Confirmation required\n\nReason: ${decision.reason}${preview}\n\nAllow?`,
    ["Yes", "No"],
  );
  return choice === "Yes";
}
