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
exports.publishXiaohongshu = publishXiaohongshu;
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const publisher_sync_core_1 = require("@private/publisher-sync-core");
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function downloadToTemp(url, fallbackExt) {
    const res = await fetch(url);
    if (!res.ok)
        throw new Error(`下载素材失败 (${res.status})`);
    const buf = Buffer.from(await res.arrayBuffer());
    const ct = res.headers.get("content-type") || "";
    const ext = ct.includes("png")
        ? "png"
        : ct.includes("webp")
            ? "webp"
            : ct.includes("mp4")
                ? "mp4"
                : ct.includes("quicktime")
                    ? "mov"
                    : fallbackExt;
    const file = path.join(os.tmpdir(), `publisher-${Date.now()}-${Math.random().toString(16).slice(2)}.${ext}`);
    fs.writeFileSync(file, buf);
    return file;
}
async function setFileInputFiles(win, selector, files) {
    const dbg = win.webContents.debugger;
    if (!dbg.isAttached())
        dbg.attach("1.3");
    const doc = (await dbg.sendCommand("DOM.getDocument", { depth: 1 }));
    const found = (await dbg.sendCommand("DOM.querySelector", {
        nodeId: doc.root.nodeId,
        selector,
    }));
    if (!found.nodeId)
        throw new Error("未找到上传控件");
    await dbg.sendCommand("DOM.setFileInputFiles", { nodeId: found.nodeId, files });
}
async function waitForSelector(win, selector, timeoutMs = 15000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
        const ok = (await win.webContents.executeJavaScript(`Boolean(document.querySelector(${JSON.stringify(selector)}))`));
        if (ok)
            return true;
        await sleep(300);
    }
    return false;
}
async function publishXiaohongshu(win, input) {
    const video = Boolean(input.videoUrl?.trim());
    await win.loadURL((0, publisher_sync_core_1.xiaohongshuPublishUrl)(video ? "video" : "image"));
    await sleep(1200);
    const temps = [];
    try {
        if (video && input.videoUrl) {
            temps.push(await downloadToTemp(input.videoUrl, "mp4"));
            if (!(await waitForSelector(win, 'input[type="file"]'))) {
                throw new Error("小红书视频上传控件未出现，请确认账号已登录创作者中心");
            }
            await setFileInputFiles(win, 'input[type="file"]', temps);
            await sleep(4000);
        }
        else if (input.images?.length) {
            await win.webContents.executeJavaScript(`
        (function(){
          const titles = Array.from(document.querySelectorAll('span[class="title"]'));
          const btn = titles.find((el) => (el.textContent || '').includes('上传图文'));
          if (btn) { btn.click(); btn.dispatchEvent(new Event('click', { bubbles: true })); }
          return Boolean(btn);
        })();
      `);
            await sleep(800);
            for (const url of input.images)
                temps.push(await downloadToTemp(url, "jpg"));
            if (!(await waitForSelector(win, 'input[type="file"]'))) {
                throw new Error("小红书图文上传控件未出现，请确认账号已登录创作者中心");
            }
            await setFileInputFiles(win, 'input[type="file"]', temps);
            await sleep(5000);
        }
        const title = (input.title || input.content.slice(0, 20) || "").slice(0, 20);
        await waitForSelector(win, 'input[type="text"]', 20000);
        await win.webContents.executeJavaScript(`
      (function(){
        const title = ${JSON.stringify(title)};
        const content = ${JSON.stringify(input.content)};
        const titleEl = document.querySelector('input[type="text"]');
        if (titleEl && title) {
          titleEl.value = title;
          titleEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const editor = document.querySelector('div[contenteditable="true"]');
        if (editor) {
          editor.focus();
          const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
          paste.clipboardData.setData('text/plain', content);
          editor.dispatchEvent(paste);
          editor.blur();
        }
        return Boolean(titleEl || editor);
      })();
    `);
        await sleep(1500);
        const published = (await win.webContents.executeJavaScript(`
      (async function(){
        const find = () => Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').includes('发布'));
        for (let i = 0; i < 40; i++) {
          const btn = find();
          if (btn && btn.getAttribute('aria-disabled') !== 'true') {
            btn.click();
            return true;
          }
          await new Promise((r) => setTimeout(r, 500));
        }
        return false;
      })();
    `));
        if (!published) {
            return { ok: false, message: "已填入小红书草稿，但发布按钮仍不可用，请在窗口内确认后手动发布。" };
        }
        await sleep(4000);
        return { ok: true, message: "已在小红书创作者中心提交发布。" };
    }
    finally {
        for (const file of temps) {
            try {
                fs.unlinkSync(file);
            }
            catch {
                /* ignore */
            }
        }
        try {
            if (win.webContents.debugger.isAttached())
                win.webContents.debugger.detach();
        }
        catch {
            /* ignore */
        }
    }
}
