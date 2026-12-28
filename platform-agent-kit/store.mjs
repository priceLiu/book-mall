import fs from "node:fs";
import { CONNECTION_IDS, defaultConnection } from "./connections.mjs";
import { connectionsFile } from "./paths.mjs";
import { ensureAgentsRoot } from "./migrate.mjs";
import { withConnectionsLock } from "./lock.mjs";

function readRaw() {
  ensureAgentsRoot();
  const file = connectionsFile();
  if (!fs.existsSync(file)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw new Error("接入设置文件损坏，未覆盖原文件，请恢复备份");
  }
}

export function readConnections() {
  const raw = readRaw();
  const out = {};
  for (const id of CONNECTION_IDS) {
    out[id] = { ...defaultConnection(id), ...(raw[id] || {}) };
  }
  return out;
}

export function getConnectionConfig(id) {
  if (!CONNECTION_IDS.includes(id)) throw new Error("未知接入项");
  return readConnections()[id];
}

export async function saveConnectionConfig(id, patch) {
  return withConnectionsLock(async () => {
    const raw = readRaw();
    const current = { ...defaultConnection(id), ...(raw[id] || {}) };
    const next = {
      ...current,
      ...patch,
      revision: (current.revision || 0) + 1,
    };
    raw[id] = next;
    const file = connectionsFile();
    fs.writeFileSync(file, `${JSON.stringify(raw, null, 2)}\n`, { mode: 0o600 });
    return next;
  });
}
