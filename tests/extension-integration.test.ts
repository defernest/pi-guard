import { afterEach, describe, expect, mock, test } from "bun:test";
import piGuard from "../index.ts";

type ToolCallHandler = (
  event: { toolName: string; input: Record<string, unknown> },
  ctx: {
    hasUI: boolean;
    cwd: string;
    ui: { select(message: string, options: string[]): Promise<string | undefined> };
  },
) => Promise<{ block: true; reason: string } | undefined>;

const stdoutWrite = process.stdout.write.bind(process.stdout);

afterEach(() => {
  process.stdout.write = stdoutWrite;
});

function setupExtension(): ToolCallHandler {
  let handler: ToolCallHandler | undefined;

  piGuard({
    on(eventName: string, callback: unknown) {
      if (eventName === "tool_call") {
        handler = callback as ToolCallHandler;
      }
    },
  } as never);

  if (!handler) throw new Error("tool_call handler was not registered");
  return handler;
}

describe("pi-guard extension integration", () => {
  test("allows safe allowlisted bash without prompting", async () => {
    const handler = setupExtension();
    const select = mock(async () => "Yes");

    const result = await handler(
      { toolName: "bash", input: { command: "git status" } },
      { hasUI: true, cwd: process.cwd(), ui: { select } },
    );

    expect(result).toBeUndefined();
    expect(select).not.toHaveBeenCalled();
  });

  test("blocks confirm-class path access without UI", async () => {
    const handler = setupExtension();
    const select = mock(async () => "Yes");

    const result = await handler(
      { toolName: "read", input: { path: ".env" } },
      { hasUI: false, cwd: "/repo", ui: { select } },
    );

    expect(result).toEqual({
      block: true,
      reason: "Blocked without UI: Sensitive path requires confirmation: .env",
    });
    expect(select).not.toHaveBeenCalled();
  });

  test("prompts for confirm-class path access with UI and notifies first", async () => {
    const handler = setupExtension();
    const writes: string[] = [];
    process.stdout.write = ((chunk: string | Uint8Array) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stdout.write;

    const select = mock(async () => "Yes");

    const result = await handler(
      { toolName: "read", input: { path: ".env" } },
      { hasUI: true, cwd: "/repo", ui: { select } },
    );

    expect(result).toBeUndefined();
    expect(writes.length).toBeGreaterThan(0);
    expect(writes.join("")).toContain("Confirmation required for a guarded action");
    expect(select).toHaveBeenCalledTimes(1);
  });

  test("blocks when user rejects confirmation", async () => {
    const handler = setupExtension();
    const select = mock(async () => "No");

    const result = await handler(
      { toolName: "bash", input: { command: "echo hello" } },
      { hasUI: true, cwd: process.cwd(), ui: { select } },
    );

    expect(result).toEqual({ block: true, reason: "Blocked by user" });
    expect(select).toHaveBeenCalledTimes(1);
  });

  test("blocks hard-block bash commands immediately without prompting", async () => {
    const handler = setupExtension();
    const select = mock(async () => "Yes");

    const result = await handler(
      { toolName: "bash", input: { command: "cat .env" } },
      { hasUI: true, cwd: "/repo", ui: { select } },
    );

    expect(result).toEqual({
      block: true,
      reason: "Sensitive path is blocked for bash access: .env",
    });
    expect(select).not.toHaveBeenCalled();
  });
});
