import type { PolicyDecision } from "../policy/types.ts";

const NOTIFICATION_FLUSH_DELAY_MS = 25;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function confirmDecision(
  decision: Extract<PolicyDecision, { kind: "confirm" }>,
  ui: { select(message: string, options: string[]): Promise<string | undefined> },
  notify?: () => void | Promise<void>,
): Promise<boolean> {
  if (notify) {
    try {
      await notify();
      // Give the terminal a brief chance to process OSC notifications before the UI prompt takes focus.
      await wait(NOTIFICATION_FLUSH_DELAY_MS);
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
