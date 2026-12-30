import type { BrowserWindow } from "electron";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { xiaohongshuPublishUrl } from "@private/publisher-sync-core";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function downloadToTemp(url: string, fallbackExt: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`下载素材失败 (${res.status})`);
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

async function setFileInputFiles(win: BrowserWindow, selector: string, files: string[]): Promise<void> {
  const dbg = win.webContents.debugger;
  if (!dbg.isAttached()) dbg.attach("1.3");
  const doc = (await dbg.sendCommand("DOM.getDocument", { depth: 1 })) as {
    root: { nodeId: number };
  };
  const found = (await dbg.sendCommand("DOM.querySelector", {
    nodeId: doc.root.nodeId,
    selector,
  })) as { nodeId: number };
  if (!found.nodeId) throw new Error("未找到上传控件");
  await dbg.sendCommand("DOM.setFileInputFiles", { nodeId: found.nodeId, files });
}

async function waitForSelector(win: BrowserWindow, selector: string, timeoutMs = 15000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = (await win.webContents.executeJavaScript(
      `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
    )) as boolean;
    if (ok) return true;
    await sleep(300);
  }
  return false;
}

export async function publishXiaohongshu(
  win: BrowserWindow,
  input: { title?: string; content: string; images?: string[]; videoUrl?: string },
): Promise<{ ok: boolean; message: string }> {
  const video = Boolean(input.videoUrl?.trim());
  await win.loadURL(xiaohongshuPublishUrl(video ? "video" : "image"));
  await sleep(1200);

  const temps: string[] = [];
  try {
    if (video && input.videoUrl) {
      temps.push(await downloadToTemp(input.videoUrl, "mp4"));
      if (!(await waitForSelector(win, 'input[type="file"]'))) {
        throw new Error("小红书视频上传控件未出现，请确认账号已登录创作者中心");
      }
      await setFileInputFiles(win, 'input[type="file"]', temps);
      await sleep(4000);
    } else if (input.images?.length) {
      await win.webContents.executeJavaScript(`
        (function(){
          const titles = Array.from(document.querySelectorAll('span[class="title"]'));
          const btn = titles.find((el) => (el.textContent || '').includes('上传图文'));
          if (btn) { btn.click(); btn.dispatchEvent(new Event('click', { bubbles: true })); }
          return Boolean(btn);
        })();
      `);
      await sleep(800);
      for (const url of input.images) temps.push(await downloadToTemp(url, "jpg"));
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
    `)) as boolean;

    if (!published) {
      return { ok: false, message: "已填入小红书草稿，但发布按钮仍不可用，请在窗口内确认后手动发布。" };
    }
    await sleep(4000);
    return { ok: true, message: "已在小红书创作者中心提交发布。" };
  } finally {
    for (const file of temps) {
      try {
        fs.unlinkSync(file);
      } catch {
        /* ignore */
      }
    }
    try {
      if (win.webContents.debugger.isAttached()) win.webContents.debugger.detach();
    } catch {
      /* ignore */
    }
  }
}
