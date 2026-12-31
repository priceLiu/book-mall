import { app, BrowserWindow, ipcMain, session, shell, safeStorage } from "electron";
import { handoffFromProtocolUrl, startHandoffBridge } from "./handoff";
import type { PublishHandoff } from "@private/publisher-client";
import * as http from "node:http";
import * as path from "node:path";
import * as fs from "node:fs";
import { buildClientLoginUrl } from "@private/publisher-client";
import { getPlatformMeta } from "@private/publisher-sync-core";
import { publishXiaohongshu } from "./xiaohongshu";
import { restoreWorkbenchIfOpenedFromIt } from "./workbench-return";

const PUBLISHER_WEB =
  process.env.PUBLISHER_WEB_ORIGIN?.trim() || "http://localhost:3011";
const BOOK_ORIGIN = process.env.BOOK_ORIGIN?.trim() || "http://localhost:3000";

type LoginStatus = "unknown" | "logged_in" | "needs_relogin";

type PlatformAccount = {
  id: string;
  platformId: string;
  label: string;
  partition: string;
  group: string;
  loginStatus: LoginStatus;
  createdAt: number;
};

type StoredAuth = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  deviceId: string;
  userId: string;
};

let mainWindow: BrowserWindow | null = null;
let loginWindow: BrowserWindow | null = null;
let accounts: PlatformAccount[] = [];
let pendingHandoff: PublishHandoff | null = null;
let openedFromWorkbench = false;
let returningToWorkbench = false;

function markOpenedFromWorkbench() {
  openedFromWorkbench = true;
}

async function returnToWorkbenchIfNeeded() {
  if (returningToWorkbench || !openedFromWorkbench) return;
  returningToWorkbench = true;
  openedFromWorkbench = false;
  try {
    await restoreWorkbenchIfOpenedFromIt(true);
  } finally {
    returningToWorkbench = false;
  }
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) createMainWindow();
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function deliverHandoff(handoff: PublishHandoff) {
  pendingHandoff = handoff;
  focusMainWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("handoff-received", handoff);
  }
}

function applyDesktopAuth(auth: StoredAuth) {
  saveAuth(auth);
  focusMainWindow();
  mainWindow?.webContents.send("auth-updated", auth);
}

function registerProtocolClient() {
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient("publisher-desktop", process.execPath, [
        path.resolve(process.argv[1]),
      ]);
    }
    return;
  }
  app.setAsDefaultProtocolClient("publisher-desktop");
}

function applyProtocolUrl(raw: string) {
  const handoff = handoffFromProtocolUrl(raw);
  if (handoff && (handoff.content || (handoff.assets && handoff.assets.length > 0))) {
    deliverHandoff(handoff);
    return;
  }
  focusMainWindow();
}

function authFilePath(): string {
  return path.join(app.getPath("userData"), "auth.bin");
}

function accountsFilePath(): string {
  return path.join(app.getPath("userData"), "accounts.json");
}

async function ensureAuth(): Promise<StoredAuth | null> {
  let auth = loadAuth();
  if (!auth) return null;
  if (auth.expiresAt < Date.now() + 60_000) {
    const next = await refreshAccessToken(auth.refreshToken);
    if (next) {
      saveAuth(next);
      mainWindow?.webContents.send("auth-updated", next);
      return next;
    }
  }
  return auth;
}

function loadAuth(): StoredAuth | null {
  try {
    const file = authFilePath();
    if (!fs.existsSync(file)) return null;
    const buf = fs.readFileSync(file);
    if (!safeStorage.isEncryptionAvailable()) {
      return JSON.parse(buf.toString("utf8")) as StoredAuth;
    }
    return JSON.parse(safeStorage.decryptString(buf)) as StoredAuth;
  } catch {
    return null;
  }
}

function saveAuth(auth: StoredAuth | null) {
  const file = authFilePath();
  if (!auth) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return;
  }
  const raw = JSON.stringify(auth);
  const buf = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(raw)
    : Buffer.from(raw, "utf8");
  fs.writeFileSync(file, buf);
}

function loadAccountsFromDisk(): PlatformAccount[] {
  try {
    const file = accountsFilePath();
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as PlatformAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccountsToDisk() {
  fs.writeFileSync(accountsFilePath(), JSON.stringify(accounts, null, 2), "utf8");
}

function platformLoginUrl(platformId: string): string {
  const meta = getPlatformMeta(platformId);
  if (meta) {
    const loginUrls: Record<string, string> = {
      xiaohongshu: "https://creator.xiaohongshu.com/",
      douyin: "https://creator.douyin.com/",
      weibo: "https://weibo.com/",
      bilibili: "https://member.bilibili.com/",
      wechat_mp: "https://mp.weixin.qq.com/",
    };
    return loginUrls[platformId] ?? meta.publishUrl;
  }
  return "about:blank";
}

function platformPublishUrl(platformId: string): string {
  return getPlatformMeta(platformId)?.publishUrl ?? "about:blank";
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#0a0a0a",
    title: "一键发布",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  mainWindow.on("close", () => {
    void returnToWorkbenchIfNeeded();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function refreshAccessToken(refreshToken: string): Promise<StoredAuth | null> {
  const res = await fetch(`${BOOK_ORIGIN}/api/sso/client/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) return null;
  return {
    accessToken: String(data.access_token),
    refreshToken: String(data.refresh_token),
    expiresAt: Date.now() + Number(data.expires_in) * 1000,
    deviceId: String(data.device_id),
    userId: String(data.user_id),
  };
}

function allowedPublisherLoginUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.username || url.password) return false;
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const allowed = new Set(
      [
        PUBLISHER_WEB,
        BOOK_ORIGIN,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3011",
        "http://127.0.0.1:3011",
        "https://book.ai-code8.com",
      ].map((origin) => origin.replace(/\/$/, "")),
    );
    return allowed.has(url.origin);
  } catch {
    return false;
  }
}

function openSystemLogin() {
  if (loginWindow && !loginWindow.isDestroyed()) {
    loginWindow.show();
    loginWindow.focus();
    return;
  }

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url ?? "/", "http://127.0.0.1");
    if (u.pathname !== "/callback") {
      res.writeHead(404);
      res.end();
      return;
    }
    const access = u.searchParams.get("access_token");
    const refresh = u.searchParams.get("refresh_token");
    const userId = u.searchParams.get("user_id");
    const deviceId = u.searchParams.get("device_id");
    const expiresIn = Number(u.searchParams.get("expires_in") ?? "600");
    if (access && refresh && userId && deviceId) {
      const auth: StoredAuth = {
        accessToken: access,
        refreshToken: refresh,
        expiresAt: Date.now() + expiresIn * 1000,
        deviceId,
        userId,
      };
      saveAuth(auth);
      mainWindow?.webContents.send("auth-updated", auth);
    }
    res.writeHead(204);
    res.end();
    server.close();
    if (loginWindow && !loginWindow.isDestroyed()) loginWindow.close();
  });

  server.listen(0, "127.0.0.1", () => {
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const loopback = `http://127.0.0.1:${port}/callback`;
    const loginUrl = buildClientLoginUrl(PUBLISHER_WEB, "desktop", "/auth/client-callback", loopback);
    const win = new BrowserWindow({
      parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
      modal: false,
      width: 480,
      height: 720,
      minWidth: 400,
      minHeight: 560,
      title: "登录一键发布",
      autoHideMenuBar: true,
      webPreferences: {
        partition: "persist:publisher-book-login",
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    loginWindow = win;

    const handleCallback = (event: { preventDefault: () => void }, url: string) => {
      if (!url.startsWith(loopback)) return false;
      event.preventDefault();
      void fetch(url).catch(() => {
        server.close();
        if (!win.isDestroyed()) win.close();
      });
      return true;
    };

    win.webContents.on("will-navigate", (event, url) => {
      if (handleCallback(event, url)) return;
      if (!allowedPublisherLoginUrl(url)) event.preventDefault();
    });
    win.webContents.on("will-redirect", (event, url) => {
      if (handleCallback(event, url)) return;
      if (!allowedPublisherLoginUrl(url)) event.preventDefault();
    });
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (allowedPublisherLoginUrl(url)) void win.loadURL(url);
      return { action: "deny" };
    });
    win.on("closed", () => {
      loginWindow = null;
      server.close();
    });
    void win.loadURL(loginUrl);
  });
}

async function detectAccountLoginStatus(acct: PlatformAccount): Promise<LoginStatus> {
  try {
    const ses = session.fromPartition(acct.partition);
    const cookies = await ses.cookies.get({});
    if (cookies.length === 0) return "needs_relogin";
    return "logged_in";
  } catch {
    return "unknown";
  }
}

registerProtocolClient();

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const protocolArg = argv.find((a) => a.startsWith("publisher-desktop://"));
    if (protocolArg) applyProtocolUrl(protocolArg);
    else focusMainWindow();
  });
}

app.on("open-url", (event, url) => {
  event.preventDefault();
  applyProtocolUrl(url);
});

app.whenReady().then(() => {
  if (!gotLock) return;
  accounts = loadAccountsFromDisk();
  createMainWindow();
  startHandoffBridge(
    app.getPath("userData"),
    deliverHandoff,
    focusMainWindow,
    applyDesktopAuth,
    () => Boolean(loadAuth()),
    markOpenedFromWorkbench,
  );

  const protocolArg = process.argv.find((a) => a.startsWith("publisher-desktop://"));
  if (protocolArg) applyProtocolUrl(protocolArg);

  ipcMain.handle("get-pending-handoff", () => {
    const next = pendingHandoff;
    pendingHandoff = null;
    return next;
  });

  ipcMain.handle("get-auth", async () => {
    let auth = loadAuth();
    if (auth && auth.expiresAt < Date.now() + 60_000) {
      auth = await refreshAccessToken(auth.refreshToken);
      saveAuth(auth);
      mainWindow?.webContents.send("auth-updated", auth);
    }
    return auth;
  });

  ipcMain.handle("open-login", () => {
    openSystemLogin();
  });

  ipcMain.handle("logout", () => {
    saveAuth(null);
    mainWindow?.webContents.send("auth-updated", null);
  });

  ipcMain.handle("open-external", (_e, url: string) => {
    if (typeof url === "string" && /^https?:\/\//.test(url)) {
      shell.openExternal(url);
    } else if (typeof url === "string" && url.startsWith("mailto:")) {
      shell.openExternal(url);
    }
  });

  ipcMain.handle("list-accounts", () => accounts);

  ipcMain.handle(
    "add-account",
    (_e, input: { platformId: string; label: string }) => {
      const id = `acct_${Date.now().toString(36)}`;
      const partition = `persist:acct-${id}`;
      accounts.push({
        id,
        platformId: input.platformId,
        label: input.label,
        partition,
        group: "",
        loginStatus: "unknown",
        createdAt: Date.now(),
      });
      saveAccountsToDisk();
      return accounts;
    },
  );

  ipcMain.handle("remove-account", (_e, accountId: string) => {
    accounts = accounts.filter((a) => a.id !== accountId);
    saveAccountsToDisk();
    return accounts;
  });

  ipcMain.handle("check-all-accounts", async () => {
    for (const acct of accounts) {
      acct.loginStatus = await detectAccountLoginStatus(acct);
    }
    saveAccountsToDisk();
    return accounts;
  });

  ipcMain.handle("open-account-login", (_e, accountId: string) => {
    const acct = accounts.find((a) => a.id === accountId);
    if (!acct) return false;
    const win = new BrowserWindow({
      width: 960,
      height: 640,
      webPreferences: { partition: acct.partition },
    });
    win.loadURL(platformLoginUrl(acct.platformId));
    win.webContents.on("did-finish-load", async () => {
      acct.loginStatus = await detectAccountLoginStatus(acct);
      saveAccountsToDisk();
      mainWindow?.webContents.send("accounts-updated", accounts);
    });
    return true;
  });

  ipcMain.handle(
    "publish-batch",
    async (
      _e,
      input: {
        accountIds: string[];
        content: string;
        title?: string;
        images?: string[];
        videoUrl?: string;
      },
    ) => {
      const auth = await ensureAuth();
      if (!auth) {
        return input.accountIds.map((accountId) => ({
          accountId,
          ok: false,
          message: "请先登录 Book",
        }));
      }

      let images = input.images ?? [];
      let videoUrl = input.videoUrl;
      if (images.length || videoUrl?.trim()) {
        try {
          const stage = await fetch(`${BOOK_ORIGIN}/api/sso/tools/publisher/stage-media`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${auth.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ imageUrls: images, videoUrl }),
          });
          const staged = (await stage.json().catch(() => ({}))) as {
            images?: string[];
            videoUrl?: string;
            error?: string;
          };
          if (!stage.ok) {
            throw new Error(staged.error || "素材暂存失败");
          }
          if (staged.images) images = staged.images;
          if (staged.videoUrl) videoUrl = staged.videoUrl;
        } catch (e) {
          const message = e instanceof Error ? e.message : "素材暂存失败";
          return input.accountIds.map((accountId) => ({ accountId, ok: false, message }));
        }
      }

      const platforms = [
        ...new Set(
          input.accountIds
            .map((id) => accounts.find((a) => a.id === id)?.platformId)
            .filter((p): p is string => Boolean(p)),
        ),
      ];
      const jobRes = await fetch(`${BOOK_ORIGIN}/api/sso/tools/publisher/jobs`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ platforms }),
      });
      const job = (await jobRes.json().catch(() => ({}))) as { error?: string; jobId?: string };
      if (!jobRes.ok) {
        const message =
          jobRes.status === 401
            ? "Book 登录已过期，请重新登录后再发布"
            : job.error || "无法创建发布任务";
        return input.accountIds.map((accountId) => ({ accountId, ok: false, message }));
      }

      const results: Array<{ accountId: string; ok: boolean; message?: string }> = [];
      for (const accountId of input.accountIds) {
        const acct = accounts.find((a) => a.id === accountId);
        if (!acct) {
          results.push({ accountId, ok: false, message: "账号不存在" });
          continue;
        }
        try {
          const win = new BrowserWindow({
            show: true,
            width: 1100,
            height: 800,
            webPreferences: { partition: acct.partition },
          });
          if (acct.platformId === "xiaohongshu") {
            const xhs = await publishXiaohongshu(win, {
              title: input.title,
              content: input.content,
              images,
              videoUrl,
            });
            results.push({
              accountId,
              ok: xhs.ok,
              message: `任务 ${job.jobId}：${xhs.message}`,
            });
            continue;
          }
          await win.loadURL(platformPublishUrl(acct.platformId));
          const mediaNote = [
            videoUrl ? `视频：${videoUrl}` : "",
            images.length ? `图片 ${images.length} 张` : "",
          ]
            .filter(Boolean)
            .join("；");
          await win.webContents.executeJavaScript(`
            (function(){
              const title = ${JSON.stringify(input.title ?? "")};
              const content = ${JSON.stringify(input.content)};
              const titleEl = document.querySelector('input[placeholder*="标题"], input[type="text"]');
              if (titleEl && title) {
                titleEl.value = title;
                titleEl.dispatchEvent(new Event('input', { bubbles: true }));
              }
              const ta = document.querySelector('textarea, [contenteditable=true]');
              if (ta) {
                if (ta.tagName === 'TEXTAREA') ta.value = content;
                else ta.innerText = content;
                ta.dispatchEvent(new Event('input', { bubbles: true }));
              }
              return Boolean(ta || titleEl);
            })();
          `);
          results.push({
            accountId,
            ok: true,
            message:
              acct.platformId === "wechat_mp"
                ? `任务 ${job.jobId}：公众号为半自动，已填入草稿。${mediaNote}`
                : `任务 ${job.jobId}：已打开发布页并填入文案。${mediaNote} 请在平台页确认上传与发布。`,
          });
        } catch (e) {
          results.push({
            accountId,
            ok: false,
            message: e instanceof Error ? e.message : String(e),
          });
        }
      }
      return results;
    },
  );

  ipcMain.handle("list-library-assets", async () => {
    const auth = await ensureAuth();
    if (!auth) return { ok: false, error: "请先登录 Book", items: [] };
    const res = await fetch(`${BOOK_ORIGIN}/api/platform/v1/ai-space/assets?perSource=24`, {
      headers: { Authorization: `Bearer ${auth.accessToken}` },
    });
    const data = (await res.json().catch(() => ({}))) as { items?: unknown[]; error?: string };
    if (!res.ok) return { ok: false, error: data.error || "读取资产库失败", items: [] };
    return { ok: true, items: data.items ?? [] };
  });
});

app.on("before-quit", () => {
  void returnToWorkbenchIfNeeded();
});

app.on("window-all-closed", () => {
  void returnToWorkbenchIfNeeded();
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (!app.isReady()) return;
  focusMainWindow();
});
