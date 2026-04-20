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
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks tee append to a secret file", () => {
    expect(evaluateBashPolicy("tee -a .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks install targeting a secret file", () => {
    expect(evaluateBashPolicy("install ./source .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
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

  test("blocks output redirection to a secret file", () => {
    expect(evaluateBashPolicy("echo SECRET=1 > .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks append redirection to a secret file", () => {
    expect(evaluateBashPolicy("echo SECRET=1 >> .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks numbered stdout redirection to a secret file", () => {
    expect(evaluateBashPolicy("echo SECRET=1 1> .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks stderr redirection to a secret file", () => {
    expect(evaluateBashPolicy("echo oops 2> .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks combined stdout/stderr redirection to a secret file", () => {
    expect(evaluateBashPolicy("echo oops &> .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for mutation: .env",
      details: ".env",
    });
  });

  test("blocks input redirection from a secret file", () => {
    expect(evaluateBashPolicy("cat < .env", true, "/repo")).toEqual({
      kind: "block",
      reason: "Sensitive path is blocked for bash access: .env",
      details: ".env",
    });
  });

  test("does not treat heredoc delimiter as a path target", () => {
    expect(evaluateBashPolicy("cat << EOF", true, "/repo")).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "cat << EOF",
    });
  });

  test("blocks docker root mount even when the mount spec is quoted", () => {
    expect(evaluateBashPolicy("docker run -v '/:/host' alpine", true, "/repo")).toEqual({
      kind: "block",
      reason: "container with root filesystem mount",
      details: "docker run -v '/:/host' alpine",
    });
  });

  test("uses semantic reason for podman root mount risk", () => {
    expect(evaluateBashPolicy("podman create --mount type=bind,source=/,target=/host alpine", true, "/repo")).toEqual({
      kind: "confirm",
      reason: "container with root filesystem mount",
      details: "podman create --mount type=bind,source=/,target=/host alpine",
    });
  });

  test("does not treat echoed secret path as actual file access", () => {
    expect(evaluateBashPolicy("echo .env", true, "/repo")).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "echo .env",
    });
  });

  test("allows node_modules read path extraction to fall back to normal confirm", () => {
    expect(evaluateBashPolicy("cat node_modules/pkg/index.js", true, "/repo")).toEqual({
      kind: "confirm",
      reason: "Non-allowlisted bash command",
      details: "cat node_modules/pkg/index.js",
    });
  });
});
