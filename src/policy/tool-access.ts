import type { AccessIntent } from "./types.ts";

export function getAccessIntent(toolName: string): AccessIntent | undefined {
  switch (toolName) {
    case "read":
      return "read";
    case "write":
    case "edit":
      return "mutate";
    case "grep":
    case "find":
    case "ls":
      return "enumerate";
    case "bash":
      return "execute";
    default:
      return undefined;
  }
}

export function isDirectPathTool(toolName: string): boolean {
  return ["read", "write", "edit", "grep", "find", "ls"].includes(toolName);
}
