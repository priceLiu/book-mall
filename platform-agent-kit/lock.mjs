import fs from "node:fs";
import { connectionsLockFile } from "./paths.mjs";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withConnectionsLock(fn, { timeoutMs = 8000 } = {}) {
  const lock = connectionsLockFile();
  const started = Date.now();
  while (true) {
    try {
      fs.mkdirSync(lock, { recursive: false });
      break;
    } catch (error) {
      if (error && error.code !== "EEXIST") throw error;
      if (Date.now() - started > timeoutMs) throw new Error("接入配置正被另一应用写入，请稍后重试");
      await sleep(40);
    }
  }
  try {
    return await fn();
  } finally {
    try {
      fs.rmdirSync(lock);
    } catch {
      /* ignore */
    }
  }
}
