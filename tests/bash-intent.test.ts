import { describe, expect, test } from "bun:test";
import { extractNestedShellCommand, getBashPathIntent, isBashMutationCommand } from "../src/matchers/command/intent.ts";

describe("bash intent detection", () => {
  test("treats read-only commands as read intent", () => {
    expect(getBashPathIntent("cat .env")).toBe("read");
    expect(isBashMutationCommand("cat .env")).toBe(false);
  });

  test("treats shell redirection writes as mutate intent", () => {
    expect(getBashPathIntent("echo SECRET=1 > .env")).toBe("mutate");
    expect(getBashPathIntent("echo oops &>> .env")).toBe("mutate");
  });

  test("treats in-place sed as mutate intent", () => {
    expect(getBashPathIntent("sed -i 's/x/y/' .env")).toBe("mutate");
  });

  test("treats tee append and install as mutate intent", () => {
    expect(getBashPathIntent("tee -a .env")).toBe("mutate");
    expect(getBashPathIntent("install ./source .env")).toBe("mutate");
  });

  test("detects nested shell command for mutation intent", () => {
    expect(extractNestedShellCommand("bash -c \"echo SECRET=1 > .env\"")).toBe("echo SECRET=1 > .env");
    expect(getBashPathIntent("bash -c \"echo SECRET=1 > .env\"")).toBe("mutate");
  });

  test("does not treat heredoc as mutate intent by itself", () => {
    expect(getBashPathIntent("cat << EOF")).toBe("read");
    expect(isBashMutationCommand("cat << EOF")).toBe(false);
  });
});
