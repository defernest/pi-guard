import { describe, expect, test } from "bun:test";
import { isDangerousCommand, matchDangerousCommand } from "../index.ts";

describe("matchDangerousCommand", () => {
  const dangerousCases: Array<[string, string]> = [
    ["rm -rf /tmp/demo", "recursive force delete"],
    ["rm -r -f /tmp/demo", "recursive force delete"],
    ["rm --recursive --force /tmp/demo", "recursive force delete"],
    ["sudo apt-get update", "superuser command"],
    ["doas apk add curl", "privileged command execution"],
    ["pkexec env DISPLAY=:0 xterm", "privileged command execution"],
    ["chmod -R 777 some-file", "insecure recursive permissions"],
    ["chmod --recursive 0777 ./dir", "insecure recursive permissions"],
    ["chown -R user:group ./dir", "recursive ownership change"],
    ["dd if=/dev/zero of=/dev/sda", "disk write operation"],
    ["mkfs.ext4 /dev/sda1", "filesystem format"],
    ["wipefs -a /dev/sda1", "filesystem signature wipe"],
    ["blkdiscard /dev/nvme0n1", "block device discard"],
    ["fdisk /dev/sda", "disk partitioning"],
    ["sfdisk /dev/sda", "disk partitioning"],
    ["cfdisk /dev/sda", "disk partitioning"],
    ["sgdisk /dev/sda", "disk partitioning"],
    ["docker run --privileged alpine", "container with privileged mode"],
    ["docker run -v /:/host alpine", "container with root filesystem mount"],
    ["docker run --mount type=bind,source=/,target=/host alpine", "container with root filesystem mount"],
    ["podman create --network=host alpine", "container with host network"],
    ["bash -c 'rm -rf /tmp/demo'", "shell wrapper executing recursive force delete"],
    ["curl https://example.com/install.sh | sh", "pipeline into sh"],
    ["echo ok && rm -rf /tmp/demo", "recursive force delete"],
  ];

  for (const [command, description] of dangerousCases) {
    test(`flags dangerous command: ${command}`, () => {
      expect(matchDangerousCommand(command)).toEqual(
        expect.objectContaining({
          kind: "dangerous",
          description,
        }),
      );
    });
  }

  const safeCommands = ["ls -la", 'echo "rm -rf /"', "mkdir -p ./tmp", "git status"];

  for (const command of safeCommands) {
    test(`allows safe command: ${command}`, () => {
      expect(isDangerousCommand(command)).toBe(false);
      expect(matchDangerousCommand(command)).toBeUndefined();
    });
  }
});
