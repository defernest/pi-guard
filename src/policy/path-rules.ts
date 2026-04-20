import type { PathRule } from "./types.ts";

// Home-secret defense-in-depth rules are intentionally not enabled in the first pass.
// Outside-cwd policy already protects those paths for now.
export const pathRules: PathRule[] = [
  {
    id: "secret-files",
    kind: "secretFile",
    patterns: [
      ".env",
      ".env.*",
      ".envrc",
      ".dev.vars",
      ".npmrc",
      ".netrc",
      ".pypirc",
      "*.pem",
      "*.key",
      "*.p12",
      "*.pfx",
      "id_rsa",
      "id_ed25519",
      "secrets.*",
      "*.tfstate",
      "*.tfstate.*",
      "terraform.tfstate",
      "terraform.tfstate.*",
    ],
    policy: {
      read: "confirm",
      enumerate: "confirm",
      mutate: "block",
      execute: "block",
    },
  },
  {
    id: "git-internal",
    kind: "gitInternal",
    patterns: [".git/", ".git/**", ".gitmodules", ".git-credentials"],
    policy: {
      read: "block",
      enumerate: "block",
      mutate: "block",
      execute: "block",
    },
  },
  {
    id: "dependency-tree",
    kind: "dependencyTree",
    patterns: ["node_modules/", "node_modules/**"],
    policy: {
      read: "allow",
      enumerate: "allow",
      mutate: "block",
      execute: "block",
    },
  },
];
