import { describe, expect, test } from "bun:test";
import { evaluateBashPolicy, evaluatePathAccess } from "../index.ts";

describe("evaluateBashPolicy", () => {
  test("blocks bash commands that target outside-cwd paths even without UI", () => {
    expect(evaluateBashPolicy("rm -rf /tmp/demo", false, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path "../../../../../../private/tmp/demo" is outside working directory for bash',
      details: "../../../../../../private/tmp/demo",
    });
  });

  test("blocks non-allowlisted bash when it directly targets an outside-cwd path", () => {
    expect(evaluateBashPolicy("sudo rm -rf /", true, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path "../../../../../.." is outside working directory for bash',
      details: "../../../../../..",
    });
  });

  test("confirms unknown bash by default when UI is available", () => {
    expect(evaluateBashPolicy("echo hello", true, process.cwd())).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "echo hello",
    });
  });

  test("blocks unknown bash by default without UI", () => {
    expect(evaluateBashPolicy("echo hello", false, process.cwd())).toEqual({
      kind: "block",
      reason: "Blocked without UI: Non-allowlisted bash command",
      details: "echo hello",
    });
  });

  test("allows safe allowlisted bash commands", () => {
    expect(evaluateBashPolicy("git status", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("allows safe bun version command", () => {
    expect(evaluateBashPolicy("bun --version", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("allows safe bun typecheck command", () => {
    expect(evaluateBashPolicy("bunx tsc -p tsconfig.json --noEmit", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("allows safe bun help command", () => {
    expect(evaluateBashPolicy("bun --help", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("allows safe bun pm ls command", () => {
    expect(evaluateBashPolicy("bun pm ls", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("allows safe bun pm why command", () => {
    expect(evaluateBashPolicy("bun pm why typescript", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("allows safe command after cd into current directory", () => {
    expect(evaluateBashPolicy("cd ./ && bun test", true, process.cwd())).toEqual({ kind: "allow" });
  });

  test("confirms when cd targets outside cwd even if following command is safe", () => {
    expect(evaluateBashPolicy("cd ../ && bun test", true, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path ".." is outside working directory for bash',
      details: "..",
    });
  });

  test("does not allow arbitrary bun run scripts by default", () => {
    expect(evaluateBashPolicy("bun run build", true, process.cwd())).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "bun run build",
    });
  });

  test("blocks disk formatting commands when they target outside-cwd device paths", () => {
    expect(evaluateBashPolicy("mkfs.ext4 /dev/sda1", true, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path "../../../../../../dev/sda1" is outside working directory for bash',
      details: "../../../../../../dev/sda1",
    });
  });

  test("blocks sfdisk commands when they target outside-cwd device paths", () => {
    expect(evaluateBashPolicy("sfdisk /dev/sda", true, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path "../../../../../../dev/sda" is outside working directory for bash',
      details: "../../../../../../dev/sda",
    });
  });

  test("blocks cfdisk commands when they target outside-cwd device paths", () => {
    expect(evaluateBashPolicy("cfdisk /dev/sda", true, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path "../../../../../../dev/sda" is outside working directory for bash',
      details: "../../../../../../dev/sda",
    });
  });

  test("blocks sgdisk commands when they target outside-cwd device paths", () => {
    expect(evaluateBashPolicy("sgdisk /dev/sda", true, process.cwd())).toEqual({
      kind: "block",
      reason: 'Path "../../../../../../dev/sda" is outside working directory for bash',
      details: "../../../../../../dev/sda",
    });
  });

  test("blocks bash reads of secret files", () => {
    expect(evaluateBashPolicy("cat .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("blocks bash grep of secret files", () => {
    expect(evaluateBashPolicy("grep SECRET .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("blocks bash mutation of secret files", () => {
    expect(evaluateBashPolicy("sed -i 's/x/y/' .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("blocks bash access to git internals", () => {
    expect(evaluateBashPolicy("chmod -R 777 .git", true, "/repo")).toEqual({
      kind: "block",
      reason: "Git internal path is blocked: .git",
      details: ".git",
    });
  });

  test("blocks bash mutation of node_modules", () => {
    expect(evaluateBashPolicy("rm -rf node_modules/pkg", true, "/repo")).toEqual({
      kind: "block",
      reason: "Dependency tree mutation is blocked: node_modules/pkg",
      details: "node_modules/pkg",
    });
  });
});

describe("evaluatePathAccess", () => {
  const cwd = "/repo";

  test("confirms outside-cwd reads", () => {
    expect(evaluatePathAccess("read", "../secret.txt", cwd)).toEqual({
      kind: "confirm",
      reason: 'Path "../secret.txt" is outside working directory for read',
      details: "../secret.txt",
    });
  });

  test("confirms outside-cwd grep", () => {
    expect(evaluatePathAccess("grep", "../secret.txt", cwd)).toEqual({
      kind: "confirm",
      reason: 'Path "../secret.txt" is outside working directory for grep',
      details: "../secret.txt",
    });
  });

  test("confirms outside-cwd find", () => {
    expect(evaluatePathAccess("find", "../secret-dir", cwd)).toEqual({
      kind: "confirm",
      reason: 'Path "../secret-dir" is outside working directory for find',
      details: "../secret-dir",
    });
  });

  test("confirms outside-cwd ls", () => {
    expect(evaluatePathAccess("ls", "../secret-dir", cwd)).toEqual({
      kind: "confirm",
      reason: 'Path "../secret-dir" is outside working directory for ls',
      details: "../secret-dir",
    });
  });

  test("blocks outside-cwd writes", () => {
    expect(evaluatePathAccess("write", "../secret.txt", cwd)).toEqual({
      kind: "block",
      reason: 'Path "../secret.txt" is outside working directory for write',
      details: "../secret.txt",
    });
  });

  test("blocks outside-cwd edits", () => {
    expect(evaluatePathAccess("edit", "../secret.txt", cwd)).toEqual({
      kind: "block",
      reason: 'Path "../secret.txt" is outside working directory for edit',
      details: "../secret.txt",
    });
  });

  test("confirms secret file reads", () => {
    expect(evaluatePathAccess("read", ".env", cwd)).toEqual({
      kind: "confirm",
      reason: "Sensitive path requires confirmation: .env",
      details: ".env",
    });
  });

  test("confirms grep of secret files", () => {
    expect(evaluatePathAccess("grep", ".env", cwd)).toEqual({
      kind: "confirm",
      reason: "Sensitive path requires confirmation: .env",
      details: ".env",
    });
  });

  test("confirms direct sensitive find", () => {
    expect(evaluatePathAccess("find", ".env", cwd)).toEqual({
      kind: "confirm",
      reason: "Sensitive path requires confirmation: .env",
      details: ".env",
    });
  });

  test("confirms direct sensitive ls", () => {
    expect(evaluatePathAccess("ls", ".env", cwd)).toEqual({
      kind: "confirm",
      reason: "Sensitive path requires confirmation: .env",
      details: ".env",
    });
  });

  test("blocks secret file writes", () => {
    expect(evaluatePathAccess("write", ".env", cwd)).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks secret file edits", () => {
    expect(evaluatePathAccess("edit", ".env", cwd)).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks git internals", () => {
    expect(evaluatePathAccess("read", ".git/config", cwd)).toEqual({
      kind: "block",
      reason: "Git internal path is blocked: .git/config",
      details: ".git/config",
    });
  });

  test("blocks gitmodules", () => {
    expect(evaluatePathAccess("read", ".gitmodules", cwd)).toEqual({
      kind: "block",
      reason: "Git internal path is blocked: .gitmodules",
      details: ".gitmodules",
    });
  });

  test("allows reads in node_modules", () => {
    expect(evaluatePathAccess("read", "node_modules/pkg/index.js", cwd)).toEqual({ kind: "allow" });
  });

  test("allows grep in node_modules", () => {
    expect(evaluatePathAccess("grep", "node_modules/pkg/index.js", cwd)).toEqual({ kind: "allow" });
  });

  test("allows find in node_modules", () => {
    expect(evaluatePathAccess("find", "node_modules/pkg", cwd)).toEqual({ kind: "allow" });
  });

  test("allows ls in node_modules", () => {
    expect(evaluatePathAccess("ls", "node_modules/pkg", cwd)).toEqual({ kind: "allow" });
  });

  test("blocks writes in node_modules", () => {
    expect(evaluatePathAccess("write", "node_modules/pkg/index.js", cwd)).toEqual({
      kind: "block",
      reason: "Dependency tree mutation is blocked: node_modules/pkg/index.js",
      details: "node_modules/pkg/index.js",
    });
  });

  test("blocks edits in node_modules", () => {
    expect(evaluatePathAccess("edit", "node_modules/pkg/index.js", cwd)).toEqual({
      kind: "block",
      reason: "Dependency tree mutation is blocked: node_modules/pkg/index.js",
      details: "node_modules/pkg/index.js",
    });
  });
});
