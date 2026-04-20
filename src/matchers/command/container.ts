import type { DangerousCommandMatcher } from "./shared.ts";

function hasRootVolumeMount(words: string[]): boolean {
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const next = words[i + 1];

    if (!word) continue;

    if (word === "-v" || word === "--volume") {
      if (typeof next === "string" && (next === "/:/" || next.startsWith("/:") || next.startsWith("/=:") || next.startsWith("/="))) {
        return true;
      }
      continue;
    }

    if (word.startsWith("-v") && word.length > 2) {
      const spec = word.slice(2);
      if (spec === "/:/" || spec.startsWith("/:")) return true;
    }

    if (word.startsWith("--volume=")) {
      const spec = word.slice("--volume=".length);
      if (spec === "/:/" || spec.startsWith("/:")) return true;
    }

    if (word === "--mount") {
      if (typeof next === "string" && /(^|,)type=bind(,|$)/.test(next) && /(^|,)(source|src)=\/(,|$)/.test(next)) {
        return true;
      }
      continue;
    }

    if (word.startsWith("--mount=") && /(^|,)type=bind(,|$)/.test(word) && /(^|,)(source|src)=\/(,|$)/.test(word)) {
      return true;
    }

    if (
      word.includes("/var/run/docker.sock") ||
      word.includes("/run/docker.sock") ||
      word.includes("/var/run/podman.sock") ||
      word.includes("/run/podman.sock")
    ) {
      return true;
    }
  }

  return false;
}

export const containerMatchers: DangerousCommandMatcher[] = [
  (segments) => {
    for (const words of segments) {
      const cmd = words[0];
      if (cmd !== "docker" && cmd !== "podman") continue;

      const subcommand = words[1];
      if (subcommand !== "run" && subcommand !== "create") continue;

      const hasPrivileged = words.some((word) => word === "--privileged" || word.startsWith("--privileged="));
      const hasHostPid = words.some((word) => word === "--pid=host" || word.startsWith("--pid=host="));
      const hasHostNetwork = words.some((word) => word === "--network=host" || word.startsWith("--network=host="));
      const hasHostUsers = words.some((word) => word === "--userns=host" || word.startsWith("--userns=host="));
      const hasHostUts = words.some((word) => word === "--uts=host" || word.startsWith("--uts=host="));
      const hasHostIpc = words.some((word) => word === "--ipc=host" || word.startsWith("--ipc=host="));
      const hasRootMount = hasRootVolumeMount(words);

      if (hasPrivileged) return "container with privileged mode";
      if (hasHostPid) return "container with host PID namespace";
      if (hasHostNetwork) return "container with host network";
      if (hasHostUsers) return "container with host user namespace";
      if (hasHostUts) return "container with host UTS namespace";
      if (hasHostIpc) return "container with host IPC";
      if (hasRootMount) return "container with root filesystem mount";
    }

    return undefined;
  },
];
