import { describe, expect, test } from "bun:test";
import { confirmDecision } from "../src/ui/confirm.ts";

describe("confirmDecision", () => {
  test("sends a notification before prompting the user", async () => {
    const calls: string[] = [];

    const allowed = await confirmDecision(
      {
        kind: "confirm",
        reason: "Sensitive path requires confirmation: .env",
        details: ".env",
      },
      {
        select: async (message, options) => {
          calls.push(`select:${message}:${options.join(",")}`);
          return "Yes";
        },
      },
      (title, body) => {
        calls.push(`notify:${title}:${body}`);
      },
    );

    expect(allowed).toBe(true);
    expect(calls[0]).toBe("notify:Pi:Confirmation required for a guarded action");
    expect(calls[1]).toContain("select:[!] Confirmation required");
  });

  test("still prompts when notification delivery is unavailable", async () => {
    const calls: string[] = [];

    const allowed = await confirmDecision(
      {
        kind: "confirm",
        reason: "Non-allowlisted bash command",
        details: "echo hello",
      },
      {
        select: async () => {
          calls.push("select");
          return "No";
        },
      },
      () => {
        calls.push("notify");
        throw new Error("notification failed");
      },
    );

    expect(allowed).toBe(false);
    expect(calls).toEqual(["notify", "select"]);
  });
});
