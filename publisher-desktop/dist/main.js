"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const handoff_1 = require("./handoff");
const http = __importStar(require("node:http"));
const path = __importStar(require("node:path"));
const fs = __importStar(require("node:fs"));
const publisher_client_1 = require("@private/publisher-client");
const publisher_sync_core_1 = require("@private/publisher-sync-core");
const xiaohongshu_1 = require("./xiaohongshu");
const PUBLISHER_WEB = process.env.PUBLISHER_WEB_ORIGIN?.trim() || "http://localhost:3011";
const BOOK_ORIGIN = process.env.BOOK_ORIGIN?.trim() || "http://localhost:3000";
let mainWindow = null;
let accounts = [];
let pendingHandoff = null;
function deliverHandoff(handoff) {
    pendingHandoff = handoff;
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send("handoff-received", handoff);
    }
}
function authFilePath() {
    return path.join(electron_1.app.getPath("userData"), "auth.bin");
}
function accountsFilePath() {
    return path.join(electron_1.app.getPath("userData"), "accounts.json");
}
function loadAuth() {
    try {
        const file = authFilePath();
        if (!fs.existsSync(file))
            return null;
        const buf = fs.readFileSync(file);
        if (!electron_1.safeStorage.isEncryptionAvailable()) {
            return JSON.parse(buf.toString("utf8"));
        }
        return JSON.parse(electron_1.safeStorage.decryptString(buf));
    }
    catch {
        return null;
    }
}
function saveAuth(auth) {
    const file = authFilePath();
    if (!auth) {
        if (fs.existsSync(file))
            fs.unlinkSync(file);
        return;
    }
    const raw = JSON.stringify(auth);
    const buf = electron_1.safeStorage.isEncryptionAvailable()
        ? electron_1.safeStorage.encryptString(raw)
        : Buffer.from(raw, "utf8");
    fs.writeFileSync(file, buf);
}
function loadAccountsFromDisk() {
    try {
        const file = accountsFilePath();
        if (!fs.existsSync(file))
            return [];
        const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
}
function saveAccountsToDisk() {
    fs.writeFileSync(accountsFilePath(), JSON.stringify(accounts, null, 2), "utf8");
}
function platformLoginUrl(platformId) {
    const meta = (0, publisher_sync_core_1.getPlatformMeta)(platformId);
    if (meta) {
        const loginUrls = {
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
function platformPublishUrl(platformId) {
    return (0, publisher_sync_core_1.getPlatformMeta)(platformId)?.publishUrl ?? "about:blank";
}
function createMainWindow() {
    mainWindow = new electron_1.BrowserWindow({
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
}
async function refreshAccessToken(refreshToken) {
    const res = await fetch(`${BOOK_ORIGIN}/api/sso/client/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const data = (await res.json().catch(() => ({})));
    if (!res.ok)
        return null;
    return {
        accessToken: String(data.access_token),
        refreshToken: String(data.refresh_token),
        expiresAt: Date.now() + Number(data.expires_in) * 1000,
        deviceId: String(data.device_id),
        userId: String(data.user_id),
    };
}
function openSystemLogin() {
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
            const auth = {
                accessToken: access,
                refreshToken: refresh,
                expiresAt: Date.now() + expiresIn * 1000,
                deviceId,
                userId,
            };
            saveAuth(auth);
            mainWindow?.webContents.send("auth-updated", auth);
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<html><body><p>登录成功，可关闭此页返回桌面端。</p></body></html>");
        server.close();
    });
    server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        const port = typeof addr === "object" && addr ? addr.port : 0;
        const loopback = `http://127.0.0.1:${port}/callback`;
        const loginUrl = (0, publisher_client_1.buildClientLoginUrl)(PUBLISHER_WEB, "desktop", "/auth/client-callback", loopback);
        electron_1.shell.openExternal(loginUrl);
    });
}
async function detectAccountLoginStatus(acct) {
    try {
        const ses = electron_1.session.fromPartition(acct.partition);
        const cookies = await ses.cookies.get({});
        if (cookies.length === 0)
            return "needs_relogin";
        return "logged_in";
    }
    catch {
        return "unknown";
    }
}
electron_1.app.setAsDefaultProtocolClient("publisher-desktop");
const gotLock = electron_1.app.requestSingleInstanceLock();
if (!gotLock) {
    electron_1.app.quit();
}
else {
    electron_1.app.on("second-instance", (_event, argv) => {
        const protocolArg = argv.find((a) => a.startsWith("publisher-desktop://"));
        if (protocolArg) {
            const handoff = (0, handoff_1.handoffFromProtocolUrl)(protocolArg);
            if (handoff)
                deliverHandoff(handoff);
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
            mainWindow.focus();
        }
    });
}
electron_1.app.on("open-url", (event, url) => {
    event.preventDefault();
    const handoff = (0, handoff_1.handoffFromProtocolUrl)(url);
    if (handoff)
        deliverHandoff(handoff);
});
electron_1.app.whenReady().then(() => {
    if (!gotLock)
        return;
    accounts = loadAccountsFromDisk();
    createMainWindow();
    (0, handoff_1.startHandoffBridge)(electron_1.app.getPath("userData"), deliverHandoff);
    const protocolArg = process.argv.find((a) => a.startsWith("publisher-desktop://"));
    if (protocolArg) {
        const handoff = (0, handoff_1.handoffFromProtocolUrl)(protocolArg);
        if (handoff)
            deliverHandoff(handoff);
    }
    electron_1.ipcMain.handle("get-pending-handoff", () => {
        const next = pendingHandoff;
        pendingHandoff = null;
        return next;
    });
    electron_1.ipcMain.handle("get-auth", async () => {
        let auth = loadAuth();
        if (auth && auth.expiresAt < Date.now() + 60_000) {
            auth = await refreshAccessToken(auth.refreshToken);
            saveAuth(auth);
            mainWindow?.webContents.send("auth-updated", auth);
        }
        return auth;
    });
    electron_1.ipcMain.handle("open-login", () => {
        openSystemLogin();
    });
    electron_1.ipcMain.handle("logout", () => {
        saveAuth(null);
        mainWindow?.webContents.send("auth-updated", null);
    });
    electron_1.ipcMain.handle("open-external", (_e, url) => {
        if (typeof url === "string" && /^https?:\/\//.test(url)) {
            electron_1.shell.openExternal(url);
        }
        else if (typeof url === "string" && url.startsWith("mailto:")) {
            electron_1.shell.openExternal(url);
        }
    });
    electron_1.ipcMain.handle("list-accounts", () => accounts);
    electron_1.ipcMain.handle("add-account", (_e, input) => {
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
    });
    electron_1.ipcMain.handle("remove-account", (_e, accountId) => {
        accounts = accounts.filter((a) => a.id !== accountId);
        saveAccountsToDisk();
        return accounts;
    });
    electron_1.ipcMain.handle("check-all-accounts", async () => {
        for (const acct of accounts) {
            acct.loginStatus = await detectAccountLoginStatus(acct);
        }
        saveAccountsToDisk();
        return accounts;
    });
    electron_1.ipcMain.handle("open-account-login", (_e, accountId) => {
        const acct = accounts.find((a) => a.id === accountId);
        if (!acct)
            return false;
        const win = new electron_1.BrowserWindow({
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
    electron_1.ipcMain.handle("publish-batch", async (_e, input) => {
        const auth = loadAuth();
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
                const staged = (await stage.json().catch(() => ({})));
                if (!stage.ok) {
                    throw new Error(staged.error || "素材暂存失败");
                }
                if (staged.images)
                    images = staged.images;
                if (staged.videoUrl)
                    videoUrl = staged.videoUrl;
            }
            catch (e) {
                const message = e instanceof Error ? e.message : "素材暂存失败";
                return input.accountIds.map((accountId) => ({ accountId, ok: false, message }));
            }
        }
        const platforms = [
            ...new Set(input.accountIds
                .map((id) => accounts.find((a) => a.id === id)?.platformId)
                .filter((p) => Boolean(p))),
        ];
        const jobRes = await fetch(`${BOOK_ORIGIN}/api/sso/tools/publisher/jobs`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${auth.accessToken}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ platforms }),
        });
        const job = (await jobRes.json().catch(() => ({})));
        if (!jobRes.ok) {
            const message = job.error || "无法创建发布任务";
            return input.accountIds.map((accountId) => ({ accountId, ok: false, message }));
        }
        const results = [];
        for (const accountId of input.accountIds) {
            const acct = accounts.find((a) => a.id === accountId);
            if (!acct) {
                results.push({ accountId, ok: false, message: "账号不存在" });
                continue;
            }
            try {
                const win = new electron_1.BrowserWindow({
                    show: true,
                    width: 1100,
                    height: 800,
                    webPreferences: { partition: acct.partition },
                });
                if (acct.platformId === "xiaohongshu") {
                    const xhs = await (0, xiaohongshu_1.publishXiaohongshu)(win, {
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
                    message: acct.platformId === "wechat_mp"
                        ? `任务 ${job.jobId}：公众号为半自动，已填入草稿。${mediaNote}`
                        : `任务 ${job.jobId}：已打开发布页并填入文案。${mediaNote} 请在平台页确认上传与发布。`,
                });
            }
            catch (e) {
                results.push({
                    accountId,
                    ok: false,
                    message: e instanceof Error ? e.message : String(e),
                });
            }
        }
        return results;
    });
    electron_1.ipcMain.handle("list-library-assets", async () => {
        const auth = loadAuth();
        if (!auth)
            return { ok: false, error: "请先登录 Book", items: [] };
        const res = await fetch(`${BOOK_ORIGIN}/api/platform/v1/ai-space/assets?perSource=24`, {
            headers: { Authorization: `Bearer ${auth.accessToken}` },
        });
        const data = (await res.json().catch(() => ({})));
        if (!res.ok)
            return { ok: false, error: data.error || "读取资产库失败", items: [] };
        return { ok: true, items: data.items ?? [] };
    });
});
electron_1.app.on("window-all-closed", () => {
    if (process.platform !== "darwin")
        electron_1.app.quit();
});
