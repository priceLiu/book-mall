import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function appDataRoot(platform = process.platform, env = process.env, home = os.homedir()) {
  if (platform === "win32") return env.APPDATA || path.join(home, "AppData", "Roaming");
  if (platform === "darwin") return path.join(home, "Library", "Application Support");
  return env.XDG_CONFIG_HOME || path.join(home, ".config");
}

export function platformAgentsRoot() {
  if (process.env.PLATFORM_AGENTS_HOME) return process.env.PLATFORM_AGENTS_HOME;
  return path.join(appDataRoot(), "PlatformAgents");
}

export function connectionsFile() {
  if (process.env.PLATFORM_AGENT_CONNECTIONS_FILE) return process.env.PLATFORM_AGENT_CONNECTIONS_FILE;
  if (process.env.LINKREADER_CONNECTION_SETTINGS_FILE) return process.env.LINKREADER_CONNECTION_SETTINGS_FILE;
  return path.join(platformAgentsRoot(), "agent-connections.json");
}

export function repairPolicyFile() {
  return path.join(platformAgentsRoot(), "ops-repair-policy.json");
}

export function opsConsoleSettingsFile() {
  return path.join(platformAgentsRoot(), "ops-console-settings.json");
}

export function legacyXxaiConnectionsFile() {
  const root = appDataRoot();
  const xxai = path.join(root, "XXAI", "agent-connections.json");
  const previous = path.join(root, "AI 工作台", "agent-connections.json");
  if (fs.existsSync(xxai)) return xxai;
  if (fs.existsSync(previous)) return previous;
  return xxai;
}

export function connectionsLockFile() {
  return `${connectionsFile()}.lock`;
}
