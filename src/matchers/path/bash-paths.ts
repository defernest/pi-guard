import { resolveFromCwd } from "./normalize.ts";

const PATH_VALUE_FLAGS = new Set(["-C", "-f", "--file", "--config"]);
const REDIRECTION_OPERATORS = [">>", ">", "<", "<<", "<<<", "1>", "1>>", "2>", "2>>", "&>", "&>>"] as const;
const PATH_TARGET_REDIRECTION_OPERATORS = [">>", ">", "<", "1>", "1>>", "2>", "2>>", "&>", "&>>"] as const;
const NON_PATH_BEARING_COMMANDS = new Set(["echo", "printf", "pwd", "true", "false"]);
const POSITIONAL_PATH_COMMANDS = new Set([
  "cat",
  "grep",
  "sed",
  "awk",
  "cp",
  "mv",
  "rm",
  "chmod",
  "chown",
  "touch",
  "tee",
  "install",
  "ln",
  "tar",
  "make",
  "find",
  "ls",
  "docker",
  "podman",
]);
const SHELL_WRAPPER_COMMANDS = new Set(["sh", "bash", "zsh", "fish"]);

function looksLikePathToken(token: string): boolean {
  if (!token) return false;
  if (token === "-") return false;
  if ([".", ".."].includes(token)) return true;
  if (token.startsWith("/") || token.startsWith("./") || token.startsWith("../")) return true;
  if (token.includes("/")) return true;
  if (/^\.(env|git|npmrc|netrc|pypirc|dev\.vars|envrc)(\..+)?$/.test(token)) return true;
  if (/\.(pem|key|p12|pfx|tfstate)(\..+)?$/.test(token)) return true;
  if (["id_rsa", "id_ed25519", ".gitmodules", ".git-credentials", "terraform.tfstate"].includes(token)) {
    return true;
  }
  return false;
}

function tokenizeShellLike(command: string): string[] {
  const matches = command.match(/&>>|&>|1>>|1>|2>>|2>|<<<|>>|<<|<|>|(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
  return matches.map((token) => token.replace(/^['"]|['"]$/g, ""));
}

function addPath(paths: Set<string>, token: string, cwd: string): void {
  if (token.startsWith("of=/dev/")) {
    paths.add(token.slice(3));
    return;
  }

  if (!looksLikePathToken(token)) return;
  paths.add(resolveFromCwd(token, cwd));
}

function addRedirectionPaths(tokens: string[], paths: Set<string>, cwd: string): void {
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || !PATH_TARGET_REDIRECTION_OPERATORS.includes(token as typeof PATH_TARGET_REDIRECTION_OPERATORS[number])) continue;

    const target = tokens[i + 1];
    if (typeof target !== "string") continue;
    addPath(paths, target, cwd);
  }
}

function addRecursiveShellPaths(tokens: string[], paths: Set<string>, cwd: string): void {
  const commandName = tokens[0];
  if (!commandName || !SHELL_WRAPPER_COMMANDS.has(commandName)) return;

  const commandIndex = tokens.findIndex((token) => token === "-c" || token === "--command");
  if (commandIndex === -1) return;

  const nestedCommand = tokens[commandIndex + 1];
  if (typeof nestedCommand !== "string") return;

  for (const candidate of extractBashPathCandidates(nestedCommand, cwd)) {
    paths.add(candidate);
  }
}

// Conservative extraction with lightweight command/flag awareness.
// This strengthens common path-bearing patterns while avoiding obvious false positives like `echo .env`.
export function extractBashPathCandidates(command: string, cwd: string): string[] {
  const tokens = tokenizeShellLike(command);
  const paths = new Set<string>();
  const commandName = tokens[0];

  if (!commandName) return [];

  addRecursiveShellPaths(tokens, paths, cwd);
  addRedirectionPaths(tokens, paths, cwd);

  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;

    if (PATH_VALUE_FLAGS.has(token)) {
      const value = tokens[i + 1];
      if (typeof value === "string") {
        addPath(paths, value, cwd);
        i += 1;
      }
      continue;
    }

    let matchedFlagAssignment = false;
    for (const flag of PATH_VALUE_FLAGS) {
      if (token.startsWith(`${flag}=`)) {
        addPath(paths, token.slice(flag.length + 1), cwd);
        matchedFlagAssignment = true;
        break;
      }
    }
    if (matchedFlagAssignment) {
      continue;
    }

    if (REDIRECTION_OPERATORS.includes(token as typeof REDIRECTION_OPERATORS[number])) {
      i += 1;
      continue;
    }

    if (token.startsWith("of=/dev/")) {
      addPath(paths, token, cwd);
      continue;
    }

    if (NON_PATH_BEARING_COMMANDS.has(commandName)) {
      continue;
    }

    if (token.startsWith("-")) {
      continue;
    }

    if (!POSITIONAL_PATH_COMMANDS.has(commandName) && !looksLikePathToken(token)) {
      continue;
    }

    addPath(paths, token, cwd);
  }

  return [...paths];
}
