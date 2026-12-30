import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

type WorkbenchStartup = {
  pid?: number;
  url?: string;
};

function workbenchStartupCandidates(): string[] {
  const home = os.homedir();
  if (process.platform === "darwin") {
    return [
      path.join(home, "Library/Application Support/XXAI/startup.json"),
      path.join(home, "Library/Application Support/AI 工作台/startup.json"),
    ];
  }
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || home;
    return [
      path.join(appData, "XXAI/startup.json"),
      path.join(appData, "AI 工作台/startup.json"),
    ];
  }
  return [
    path.join(home, ".config/XXAI/startup.json"),
    path.join(home, ".config/AI 工作台/startup.json"),
  ];
}

function readWorkbenchStartup(): WorkbenchStartup | null {
  for (const file of workbenchStartupCandidates()) {
    try {
      const raw = JSON.parse(fs.readFileSync(file, "utf8")) as WorkbenchStartup;
      if (typeof raw.url === "string" && raw.url.startsWith("http://127.0.0.1:")) return raw;
    } catch {
      /* try the next profile path */
    }
  }
  return null;
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export async function restoreWorkbenchIfOpenedFromIt(openedFromWorkbench: boolean): Promise<boolean> {
  if (!openedFromWorkbench) return false;
  const startup = readWorkbenchStartup();
  if (!startup?.url) return false;
  if (typeof startup.pid === "number" && startup.pid > 0 && !processAlive(startup.pid)) {
    return false;
  }
  try {
    const res = await fetch(`${startup.url.replace(/\/$/, "")}/api/desktop/restore`, {
      method: "POST",
    });
    return res.ok;
  } catch {
    return false;
  }
}
