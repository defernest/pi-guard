import { describe, expect, test } from "bun:test";
import { evaluateBashPolicy } from "../index.ts";

describe("evaluateBashPolicy path-bearing flags and shell edge cases", () => {
  test("blocks cat with quoted secret path", () => {
    expect(evaluateBashPolicy("cat './.env'", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("blocks tar with explicit file flag targeting secret file", () => {
    expect(evaluateBashPolicy("tar -xf archive.tar -f .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("blocks bash command with --file targeting git internals", () => {
    expect(evaluateBashPolicy("tool --file .git/config", true, "/repo")).toEqual({
      kind: "block",
      reason: "Git internal path is blocked: .git/config",
      details: ".git/config",
    });
  });

  test("blocks bash command with --config targeting outside cwd", () => {
    expect(evaluateBashPolicy("tool --config ../secret.yml", true, "/repo")).toEqual({
      kind: "block",
      reason: 'Path "../secret.yml" is outside working directory for bash',
      details: "../secret.yml",
    });
  });

  test("blocks bash command with -C targeting outside cwd", () => {
    expect(evaluateBashPolicy("make -C ../other", true, "/repo")).toEqual({
      kind: "block",
      reason: 'Path "../other" is outside working directory for bash',
      details: "../other",
    });
  });

  test("blocks shell wrapper reading a secret file", () => {
    expect(evaluateBashPolicy('bash -c "cat .env"', true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("blocks shell wrapper mutating a secret file", () => {
    expect(evaluateBashPolicy("sh -c \"sed -i 's/x/y/' .env\"", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("does not treat printf of a secret path as actual file access", () => {
    expect(evaluateBashPolicy("printf .env", true, "/repo")).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "printf .env",
    });
  });

  test("blocks docker root mount even when the mount spec is quoted", () => {
    expect(evaluateBashPolicy("docker run -v '/:/host' alpine", true, "/repo")).toEqual({
      kind: "block",
      reason: 'Path "../:/host" is outside working directory for bash',
      details: "../:/host",
    });
  });

  test("does not treat echoed secret path as actual file access", () => {
    expect(evaluateBashPolicy("echo .env", true, "/repo")).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "echo .env",
    });
  });
});
