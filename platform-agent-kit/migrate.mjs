import fs from "node:fs";
import path from "node:path";
import { connectionsFile, legacyXxaiConnectionsFile, platformAgentsRoot } from "./paths.mjs";

export function migrateSharedConnections() {
  const dest = connectionsFile();
  if (process.env.PLATFORM_AGENT_CONNECTIONS_FILE || process.env.LINKREADER_CONNECTION_SETTINGS_FILE) {
    return { migrated: false, dest };
  }
  fs.mkdirSync(platformAgentsRoot(), { recursive: true, mode: 0o700 });
  if (fs.existsSync(dest)) return { migrated: false, dest };
  const legacy = legacyXxaiConnectionsFile();
  if (!fs.existsSync(legacy)) return { migrated: false, dest };
  fs.copyFileSync(legacy, dest);
  fs.chmodSync(dest, 0o600);
  const backup = `${legacy}.migrated-to-platform-agents`;
  if (!fs.existsSync(backup)) fs.copyFileSync(legacy, backup);
  return { migrated: true, dest, legacy, backup };
}

export function ensureAgentsRoot() {
  fs.mkdirSync(platformAgentsRoot(), { recursive: true, mode: 0o700 });
  migrateSharedConnections();
  const dir = path.dirname(connectionsFile());
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
}
