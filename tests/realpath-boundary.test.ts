import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { evaluateBashPolicy, evaluatePathAccess } from "../index.ts";

const cleanupPaths: string[] = [];

afterEach(() => {
  for (const path of cleanupPaths.splice(0)) {
    rmSync(path, { recursive: true, force: true });
  }
});

function createSandbox() {
  const root = mkdtempSync(join(tmpdir(), "pi-guard-realpath-"));
  cleanupPaths.push(root);

  const repo = join(root, "repo");
  const outside = join(root, "outside");

  mkdirSync(repo, { recursive: true });
  mkdirSync(outside, { recursive: true });

  return { root, repo, outside };
}

describe("evaluatePathAccess realpath-aware boundary checks", () => {
  test("confirms read through symlinked file that resolves outside cwd", () => {
    const { repo, outside } = createSandbox();
    const outsideFile = join(outside, "secret.txt");
    const linkPath = join(repo, "linked-secret.txt");

    writeFileSync(outsideFile, "top secret");
    symlinkSync(outsideFile, linkPath);

    expect(evaluatePathAccess("read", linkPath, repo)).toEqual({
      kind: "confirm",
      reason: `Path "../outside/secret.txt" is outside working directory for read`,
      details: "../outside/secret.txt",
    });
  });

  test("blocks write through symlinked directory that resolves outside cwd", () => {
    const { repo, outside } = createSandbox();
    const outsideDir = join(outside, "external-dir");
    const linkDir = join(repo, "external-link");

    mkdirSync(outsideDir, { recursive: true });
    symlinkSync(outsideDir, linkDir);

    expect(evaluatePathAccess("write", join(linkDir, "new.txt"), repo)).toEqual({
      kind: "block",
      reason: `Path "../outside/external-dir/new.txt" is outside working directory for write`,
      details: "../outside/external-dir/new.txt",
    });
  });

  test("blocks bash access through symlinked file that resolves outside cwd", () => {
    const { repo, outside } = createSandbox();
    const outsideFile = join(outside, ".env");
    const linkPath = join(repo, "linked-env");

    writeFileSync(outsideFile, "SECRET=1\n");
    symlinkSync(outsideFile, linkPath);

    expect(evaluateBashPolicy(`cat ${linkPath}`, true, repo)).toEqual({
      kind: "block",
      reason: `Path "../outside/.env" is outside working directory for bash`,
      details: "../outside/.env",
    });
  });

  test("allows normal in-repo access when no symlink escape is involved", () => {
    const { repo } = createSandbox();
    const safeFile = join(repo, "src", "index.ts");

    mkdirSync(join(repo, "src"), { recursive: true });
    writeFileSync(safeFile, "export {};\n");

    expect(evaluatePathAccess("read", safeFile, repo)).toEqual({ kind: "allow" });
  });
});
