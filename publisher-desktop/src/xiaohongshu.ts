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

async function runInPage<T>(win: BrowserWindow, source: string): Promise<T> {
  return (await win.webContents.executeJavaScript(source, true)) as T;
}

async function waitForSelector(win: BrowserWindow, selector: string, timeoutMs = 15000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await runInPage<boolean>(
      win,
      `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
    );
    if (ok) return true;
    await sleep(300);
  }
  return false;
}

async function waitForPageText(win: BrowserWindow, text: string, timeoutMs = 15000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await runInPage<boolean>(
      win,
      `Boolean(document.body && (document.body.innerText || "").includes(${JSON.stringify(text)}))`,
    );
    if (ok) return true;
    await sleep(300);
  }
  return false;
}

async function clickByText(win: BrowserWindow, text: string): Promise<boolean> {
  const point = await runInPage<{ x: number; y: number } | null>(
    win,
    `(function(){
      const wanted = ${JSON.stringify(text)};
      const nodes = Array.from(document.querySelectorAll("button, [role='button'], span, div, a, p"));
      const visible = (el) => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return rect.width > 2 && rect.height > 2 && style.visibility !== "hidden" && style.display !== "none";
      };
      const exact = nodes
        .filter((el) => visible(el) && (el.textContent || "").trim() === wanted)
        .sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0];
      const partial = nodes
        .filter((el) => visible(el) && (el.textContent || "").includes(wanted) && (el.textContent || "").trim().length <= wanted.length + 8)
        .sort((a, b) => a.getBoundingClientRect().width * a.getBoundingClientRect().height - b.getBoundingClientRect().width * b.getBoundingClientRect().height)[0];
      const target = exact || partial;
      if (!target) return null;
      const clickable = target.closest("button, [role='button']") || target;
      const rect = clickable.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })();`,
  );
  if (!point) return false;
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  win.webContents.sendInputEvent({ type: "mouseMove", x, y });
  win.webContents.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
  win.webContents.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
  return true;
}

async function dismissGuides(win: BrowserWindow): Promise<void> {
  for (const label of ["我知道了", "知道了"]) {
    if (await clickByText(win, label)) await sleep(300);
  }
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

async function waitForNoteEditor(win: BrowserWindow, timeoutMs = 25000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await runInPage<boolean>(
      win,
      `Boolean(
        document.querySelector('input[placeholder*="标题"]') ||
        document.querySelector('input[placeholder*="填写标题"]')
      )`,
    );
    if (ok) return true;
    await sleep(400);
  }
  return false;
}

async function clickSelector(win: BrowserWindow, selector: string): Promise<boolean> {
  const point = await runInPage<{ x: number; y: number } | null>(
    win,
    `(function(){
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      return { x: rect.left + rect.width / 2, y: rect.top + Math.min(24, rect.height / 2) };
    })();`,
  );
  if (!point) return false;
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  win.webContents.sendInputEvent({ type: "mouseMove", x, y });
  win.webContents.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
  win.webContents.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
  return true;
}

async function replaceFocusedText(win: BrowserWindow, value: string): Promise<void> {
  await runInPage(
    win,
    `(function(){
      const el = document.activeElement;
      if (!el) return false;
      if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
        el.focus();
        el.select();
        return true;
      }
      if (el.isContentEditable) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        return true;
      }
      return false;
    })();`,
  );
  await sleep(80);
  win.webContents.insertText(value);
  await sleep(200);
}

async function readNoteFields(win: BrowserWindow): Promise<{ title: string; content: string }> {
  return runInPage(
    win,
    `(function(){
      const titleEl =
        document.querySelector('input[placeholder*="标题"]') ||
        document.querySelector('input[placeholder*="填写标题"]');
      const editor =
        document.querySelector('div.ProseMirror[contenteditable="true"]') ||
        document.querySelector('div[contenteditable="true"]') ||
        Array.from(document.querySelectorAll("textarea")).find((el) => (el.value || "").length > 0 || el.offsetParent) ||
        document.querySelector("textarea");
      const content = editor
        ? (editor.tagName === "TEXTAREA" ? editor.value : (editor.innerText || editor.textContent || ""))
        : "";
      return { title: titleEl ? titleEl.value || "" : "", content };
    })();`,
  );
}

async function fillNoteEditor(
  win: BrowserWindow,
  title: string,
  content: string,
): Promise<{ titleFilled: boolean; contentFilled: boolean }> {
  const titleSelector = 'input[placeholder*="标题"], input[placeholder*="填写标题"]';
  const bodySelector =
    'div.ProseMirror[contenteditable="true"], div[contenteditable="true"], textarea';
  if (title) {
    await runInPage(
      win,
      `(function(){
        const title = ${JSON.stringify(title)};
        const titleEl =
          document.querySelector('input[placeholder*="标题"]') ||
          document.querySelector('input[placeholder*="填写标题"]');
        if (!titleEl) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
        titleEl.focus();
        if (desc && desc.set) desc.set.call(titleEl, title);
        else titleEl.value = title;
        titleEl.dispatchEvent(new Event("input", { bubbles: true }));
        titleEl.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })();`,
    );
  }
  if (content && (await clickSelector(win, bodySelector))) {
    await replaceFocusedText(win, content);
  }
  await sleep(400);
  let fields = await readNoteFields(win);
  if (content && fields.content.trim() !== content.trim()) {
    if (await clickSelector(win, bodySelector)) await replaceFocusedText(win, content);
    await sleep(300);
    fields = await readNoteFields(win);
  }
  if (title && !fields.title.includes(title.slice(0, Math.min(6, title.length)))) {
    await runInPage(
      win,
      `(function(){
        const title = ${JSON.stringify(title)};
        const titleEl =
          document.querySelector('input[placeholder*="标题"]') ||
          document.querySelector('input[placeholder*="填写标题"]');
        if (!titleEl) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
        titleEl.focus();
        if (desc && desc.set) desc.set.call(titleEl, title);
        else titleEl.value = title;
        titleEl.dispatchEvent(new Event("input", { bubbles: true }));
        titleEl.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })();`,
    );
    await sleep(200);
    fields = await readNoteFields(win);
  }
  return {
    titleFilled: !title || fields.title.includes(title.slice(0, Math.min(6, title.length))),
    contentFilled: Boolean(content) && fields.content.replace(/\s+/g, "") === content.replace(/\s+/g, ""),
  };
}

async function fillTextCard(win: BrowserWindow, text: string): Promise<boolean> {
  return runInPage<boolean>(
    win,
    `(function(){
      const text = ${JSON.stringify(text)};
      const editor =
        document.querySelector("textarea") ||
        document.querySelector('[contenteditable="true"]') ||
        Array.from(document.querySelectorAll("div")).find((el) =>
          (el.getAttribute("placeholder") || el.getAttribute("data-placeholder") || "").includes("真诚分享"),
        );
      if (!editor) return false;
      editor.focus();
      if (editor.tagName === "TEXTAREA" || editor.tagName === "INPUT") {
        const proto = editor.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const desc = Object.getOwnPropertyDescriptor(proto, "value");
        if (desc && desc.set) desc.set.call(editor, text);
        else editor.value = text;
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return Boolean(editor.value);
      }
      const paste = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });
      paste.clipboardData.setData("text/plain", text);
      editor.dispatchEvent(paste);
      if (!(editor.innerText || "").includes(text.slice(0, Math.min(6, text.length)))) {
        document.execCommand("selectAll", false);
        document.execCommand("insertText", false, text);
      }
      if (!(editor.innerText || "").includes(text.slice(0, Math.min(6, text.length)))) {
        editor.textContent = text;
        editor.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" }));
      }
      return (editor.innerText || editor.textContent || "").includes(text.slice(0, Math.min(6, text.length)));
    })();`,
  );
}

async function prepareTextCardImages(win: BrowserWindow, title: string, content: string): Promise<void> {
  if (!(await clickByText(win, "文字配图"))) {
    throw new Error("未找到「文字配图」，请确认已登录小红书创作者中心");
  }
  if (!(await waitForPageText(win, "写文字", 12000))) {
    throw new Error("文字配图编辑页未打开");
  }
  await sleep(600);
  const cardText = (content || title).slice(0, 140);
  if (!(await fillTextCard(win, cardText))) {
    throw new Error("未能写入文字配图内容");
  }
  await sleep(400);
  if (!(await waitForPageText(win, "生成图片", 8000))) {
    throw new Error("文字配图页未出现「生成图片」按钮");
  }
  if (!(await clickByText(win, "生成图片"))) {
    throw new Error("未能点击「生成图片」");
  }
  const previewReady =
    (await waitForPageText(win, "预览图片", 20000)) ||
    (await waitForPageText(win, "下一步", 5000));
  if (!previewReady) throw new Error("文字配图生成超时，请在窗口内重试");
  await sleep(500);
  if (!(await waitForNoteEditor(win, 1500))) {
    if (!(await clickByText(win, "下一步"))) {
      throw new Error("未能点击「下一步」");
    }
  }
}

export async function publishXiaohongshu(
  win: BrowserWindow,
  input: { title?: string; content: string; images?: string[]; videoUrl?: string },
): Promise<{ ok: boolean; message: string }> {
  const video = Boolean(input.videoUrl?.trim());
  await win.loadURL(xiaohongshuPublishUrl(video ? "video" : "image"));
  await sleep(1500);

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
      await clickByText(win, "上传图文");
      await sleep(800);
      for (const url of input.images) temps.push(await downloadToTemp(url, "jpg"));
      if (!(await waitForSelector(win, 'input[type="file"]'))) {
        throw new Error("小红书图文上传控件未出现，请确认账号已登录创作者中心");
      }
      await setFileInputFiles(win, 'input[type="file"]', temps);
      if (!(await waitForNoteEditor(win, 30000))) {
        throw new Error("图片已提交，但标题和正文编辑区未出现，请在窗口内确认图片是否上传成功");
      }
    } else {
      const title = (input.title || input.content.slice(0, 20) || "").slice(0, 20);
      await prepareTextCardImages(win, title, input.content);
      if (!(await waitForNoteEditor(win, 20000))) {
        throw new Error("文字配图已生成，但标题和正文编辑区未出现");
      }
    }

    const title = (input.title || input.content.slice(0, 20) || "").slice(0, 20);
    if (!(await waitForNoteEditor(win, 20000))) {
      throw new Error("小红书标题和正文编辑区未出现，内容没有填入");
    }
    await dismissGuides(win);
    await sleep(800);
    let filled = await fillNoteEditor(win, title, input.content);
    if (!filled.contentFilled) {
      await sleep(800);
      filled = await fillNoteEditor(win, title, input.content);
    }
    if (!filled.titleFilled && !filled.contentFilled) {
      throw new Error("已打开小红书编辑页，但标题和正文未能写入");
    }
    if (!filled.contentFilled) {
      return {
        ok: false,
        message: "已填入标题，但正文未能写入，请在窗口内核对后手动补全并发布。",
      };
    }
    return {
      ok: true,
      message: "已填入小红书标题和正文，请在窗口内确认后发布。",
    };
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
