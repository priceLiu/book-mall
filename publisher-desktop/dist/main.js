"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/main.ts
var import_electron = require("electron");

// src/handoff.ts
var fs = __toESM(require("node:fs"));
var http = __toESM(require("node:http"));
var path = __toESM(require("node:path"));

// node_modules/.pnpm/@private+publisher-client@file+..+shared+publisher-client/node_modules/@private/publisher-client/publish-handoff.ts
var HANDOFF_VERSION = 1;
function base64UrlDecode(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - padded.length % 4);
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(padded + pad, "base64"));
  }
  const binary = atob(padded + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
function decodePublishHandoff(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const json = JSON.parse(new TextDecoder().decode(base64UrlDecode(trimmed)));
    if (json.v !== HANDOFF_VERSION) return null;
    if (typeof json.content !== "string") return null;
    if (!Array.isArray(json.assets)) return null;
    for (const a of json.assets) {
      if (!a || typeof a.ossUrl !== "string" || a.kind !== "image" && a.kind !== "video") return null;
    }
    return json;
  } catch {
    return null;
  }
}

// node_modules/.pnpm/@private+publisher-client@file+..+shared+publisher-client/node_modules/@private/publisher-client/index.ts
function buildClientLoginUrl(publisherOrigin, client, redirectPath = "/auth/client-callback", loopback) {
  const base = publisherOrigin.replace(/\/$/, "");
  const params = new URLSearchParams({
    client,
    redirect: redirectPath
  });
  if (loopback) params.set("loopback", loopback);
  return `${base}/login?${params.toString()}`;
}

// src/handoff.ts
function startHandoffBridge(userData, onHandoff, onFocus, onAuth, isLoggedIn, onFromWorkbench) {
  const server = http.createServer((req, res) => {
    if ((req.method === "GET" || req.method === "POST") && (req.url === "/health" || req.url === "/focus")) {
      if (req.url === "/focus") onFocus?.();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "POST" && req.url === "/from-workbench") {
      onFromWorkbench?.();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "GET" && req.url === "/session") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, loggedIn: Boolean(isLoggedIn?.()) }));
      return;
    }
    if (req.method === "POST" && req.url === "/auth") {
      const chunks = [];
      req.on("data", (c) => chunks.push(Buffer.from(c)));
      req.on("end", () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (!parsed || typeof parsed.accessToken !== "string" || typeof parsed.refreshToken !== "string" || typeof parsed.deviceId !== "string" || typeof parsed.userId !== "string" || typeof parsed.expiresAt !== "number") {
            res.writeHead(400);
            res.end("invalid");
            return;
          }
          onAuth?.({
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken,
            expiresAt: parsed.expiresAt,
            deviceId: parsed.deviceId,
            userId: parsed.userId
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400);
          res.end("invalid");
        }
      });
      return;
    }
    if (req.method === "POST" && req.url === "/handoff") {
      const chunks = [];
      req.on("data", (c) => chunks.push(Buffer.from(c)));
      req.on("end", () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (!parsed || parsed.v !== 1 || typeof parsed.content !== "string") {
            res.writeHead(400);
            res.end("invalid");
            return;
          }
          onHandoff(parsed);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400);
          res.end("invalid");
        }
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });
  server.listen(0, "127.0.0.1", () => {
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(
      path.join(userData, "handoff-bridge.json"),
      JSON.stringify({ port, pid: process.pid }),
      "utf8"
    );
  });
  return server;
}
function handoffFromProtocolUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "publisher-desktop:") return null;
    const encoded = url.searchParams.get("handoff");
    if (!encoded) return { v: 1, content: "", assets: [] };
    return decodePublishHandoff(encoded);
  } catch {
    return null;
  }
}

// src/main.ts
var http2 = __toESM(require("node:http"));
var path4 = __toESM(require("node:path"));
var fs4 = __toESM(require("node:fs"));

// node_modules/.pnpm/@private+publisher-sync-core@file+..+shared+publisher-sync-core/node_modules/@private/publisher-sync-core/index.ts
var V1_PLATFORMS = [
  {
    id: "xiaohongshu",
    label: "\u5C0F\u7EA2\u4E66",
    contentTypes: ["dynamic", "video"],
    publishUrl: "https://creator.xiaohongshu.com/publish/publish"
  },
  {
    id: "douyin",
    label: "\u6296\u97F3",
    contentTypes: ["dynamic", "video"],
    publishUrl: "https://creator.douyin.com/creator-micro/content/upload"
  },
  {
    id: "weibo",
    label: "\u5FAE\u535A",
    contentTypes: ["dynamic", "article", "video"],
    publishUrl: "https://weibo.com"
  },
  {
    id: "bilibili",
    label: "B\u7AD9",
    contentTypes: ["article", "video"],
    publishUrl: "https://member.bilibili.com/platform/upload/text/edit"
  },
  {
    id: "wechat_mp",
    label: "\u5FAE\u4FE1\u516C\u4F17\u53F7",
    contentTypes: ["article", "dynamic"],
    semiAuto: true,
    publishUrl: "https://mp.weixin.qq.com/"
  }
];
function getPlatformMeta(id) {
  return V1_PLATFORMS.find((p) => p.id === id);
}
function xiaohongshuPublishUrl(kind) {
  return kind === "video" ? "https://creator.xiaohongshu.com/publish/publish?target=video" : "https://creator.xiaohongshu.com/publish/publish?target=image";
}

// src/xiaohongshu.ts
var fs2 = __toESM(require("node:fs"));
var os = __toESM(require("node:os"));
var path2 = __toESM(require("node:path"));
function sleep(ms) {
  return new Promise((resolve2) => setTimeout(resolve2, ms));
}
async function downloadToTemp(url, fallbackExt) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`\u4E0B\u8F7D\u7D20\u6750\u5931\u8D25 (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const ct = res.headers.get("content-type") || "";
  const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : ct.includes("mp4") ? "mp4" : ct.includes("quicktime") ? "mov" : fallbackExt;
  const file = path2.join(os.tmpdir(), `publisher-${Date.now()}-${Math.random().toString(16).slice(2)}.${ext}`);
  fs2.writeFileSync(file, buf);
  return file;
}
async function runInPage(win, source) {
  return await win.webContents.executeJavaScript(source, true);
}
async function waitForSelector(win, selector, timeoutMs = 15e3) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await runInPage(
      win,
      `Boolean(document.querySelector(${JSON.stringify(selector)}))`
    );
    if (ok) return true;
    await sleep(300);
  }
  return false;
}
async function waitForPageText(win, text, timeoutMs = 15e3) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await runInPage(
      win,
      `Boolean(document.body && (document.body.innerText || "").includes(${JSON.stringify(text)}))`
    );
    if (ok) return true;
    await sleep(300);
  }
  return false;
}
async function clickByText(win, text) {
  const point = await runInPage(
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
    })();`
  );
  if (!point) return false;
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  win.webContents.sendInputEvent({ type: "mouseMove", x, y });
  win.webContents.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
  win.webContents.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
  return true;
}
async function dismissGuides(win) {
  for (const label of ["\u6211\u77E5\u9053\u4E86", "\u77E5\u9053\u4E86"]) {
    if (await clickByText(win, label)) await sleep(300);
  }
}
async function setFileInputFiles(win, selector, files) {
  const dbg = win.webContents.debugger;
  if (!dbg.isAttached()) dbg.attach("1.3");
  const doc = await dbg.sendCommand("DOM.getDocument", { depth: 1 });
  const found = await dbg.sendCommand("DOM.querySelector", {
    nodeId: doc.root.nodeId,
    selector
  });
  if (!found.nodeId) throw new Error("\u672A\u627E\u5230\u4E0A\u4F20\u63A7\u4EF6");
  await dbg.sendCommand("DOM.setFileInputFiles", { nodeId: found.nodeId, files });
}
async function waitForNoteEditor(win, timeoutMs = 25e3) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await runInPage(
      win,
      `Boolean(
        document.querySelector('input[placeholder*="\u6807\u9898"]') ||
        document.querySelector('input[placeholder*="\u586B\u5199\u6807\u9898"]')
      )`
    );
    if (ok) return true;
    await sleep(400);
  }
  return false;
}
async function clickSelector(win, selector) {
  const point = await runInPage(
    win,
    `(function(){
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      return { x: rect.left + rect.width / 2, y: rect.top + Math.min(24, rect.height / 2) };
    })();`
  );
  if (!point) return false;
  const x = Math.round(point.x);
  const y = Math.round(point.y);
  win.webContents.sendInputEvent({ type: "mouseMove", x, y });
  win.webContents.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
  win.webContents.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
  return true;
}
async function replaceFocusedText(win, value) {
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
    })();`
  );
  await sleep(80);
  win.webContents.insertText(value);
  await sleep(200);
}
async function readNoteFields(win) {
  return runInPage(
    win,
    `(function(){
      const titleEl =
        document.querySelector('input[placeholder*="\u6807\u9898"]') ||
        document.querySelector('input[placeholder*="\u586B\u5199\u6807\u9898"]');
      const editor =
        document.querySelector('div.ProseMirror[contenteditable="true"]') ||
        document.querySelector('div[contenteditable="true"]') ||
        Array.from(document.querySelectorAll("textarea")).find((el) => (el.value || "").length > 0 || el.offsetParent) ||
        document.querySelector("textarea");
      const content = editor
        ? (editor.tagName === "TEXTAREA" ? editor.value : (editor.innerText || editor.textContent || ""))
        : "";
      return { title: titleEl ? titleEl.value || "" : "", content };
    })();`
  );
}
async function fillNoteEditor(win, title, content) {
  const titleSelector = 'input[placeholder*="\u6807\u9898"], input[placeholder*="\u586B\u5199\u6807\u9898"]';
  const bodySelector = 'div.ProseMirror[contenteditable="true"], div[contenteditable="true"], textarea';
  if (title) {
    await runInPage(
      win,
      `(function(){
        const title = ${JSON.stringify(title)};
        const titleEl =
          document.querySelector('input[placeholder*="\u6807\u9898"]') ||
          document.querySelector('input[placeholder*="\u586B\u5199\u6807\u9898"]');
        if (!titleEl) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
        titleEl.focus();
        if (desc && desc.set) desc.set.call(titleEl, title);
        else titleEl.value = title;
        titleEl.dispatchEvent(new Event("input", { bubbles: true }));
        titleEl.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })();`
    );
  }
  if (content && await clickSelector(win, bodySelector)) {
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
          document.querySelector('input[placeholder*="\u6807\u9898"]') ||
          document.querySelector('input[placeholder*="\u586B\u5199\u6807\u9898"]');
        if (!titleEl) return false;
        const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
        titleEl.focus();
        if (desc && desc.set) desc.set.call(titleEl, title);
        else titleEl.value = title;
        titleEl.dispatchEvent(new Event("input", { bubbles: true }));
        titleEl.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })();`
    );
    await sleep(200);
    fields = await readNoteFields(win);
  }
  return {
    titleFilled: !title || fields.title.includes(title.slice(0, Math.min(6, title.length))),
    contentFilled: Boolean(content) && fields.content.replace(/\s+/g, "") === content.replace(/\s+/g, "")
  };
}
async function fillTextCard(win, text) {
  return runInPage(
    win,
    `(function(){
      const text = ${JSON.stringify(text)};
      const editor =
        document.querySelector("textarea") ||
        document.querySelector('[contenteditable="true"]') ||
        Array.from(document.querySelectorAll("div")).find((el) =>
          (el.getAttribute("placeholder") || el.getAttribute("data-placeholder") || "").includes("\u771F\u8BDA\u5206\u4EAB"),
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
    })();`
  );
}
async function prepareTextCardImages(win, title, content) {
  if (!await clickByText(win, "\u6587\u5B57\u914D\u56FE")) {
    throw new Error("\u672A\u627E\u5230\u300C\u6587\u5B57\u914D\u56FE\u300D\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u767B\u5F55\u5C0F\u7EA2\u4E66\u521B\u4F5C\u8005\u4E2D\u5FC3");
  }
  if (!await waitForPageText(win, "\u5199\u6587\u5B57", 12e3)) {
    throw new Error("\u6587\u5B57\u914D\u56FE\u7F16\u8F91\u9875\u672A\u6253\u5F00");
  }
  await sleep(600);
  const cardText = (content || title).slice(0, 140);
  if (!await fillTextCard(win, cardText)) {
    throw new Error("\u672A\u80FD\u5199\u5165\u6587\u5B57\u914D\u56FE\u5185\u5BB9");
  }
  await sleep(400);
  if (!await waitForPageText(win, "\u751F\u6210\u56FE\u7247", 8e3)) {
    throw new Error("\u6587\u5B57\u914D\u56FE\u9875\u672A\u51FA\u73B0\u300C\u751F\u6210\u56FE\u7247\u300D\u6309\u94AE");
  }
  if (!await clickByText(win, "\u751F\u6210\u56FE\u7247")) {
    throw new Error("\u672A\u80FD\u70B9\u51FB\u300C\u751F\u6210\u56FE\u7247\u300D");
  }
  const previewReady = await waitForPageText(win, "\u9884\u89C8\u56FE\u7247", 2e4) || await waitForPageText(win, "\u4E0B\u4E00\u6B65", 5e3);
  if (!previewReady) throw new Error("\u6587\u5B57\u914D\u56FE\u751F\u6210\u8D85\u65F6\uFF0C\u8BF7\u5728\u7A97\u53E3\u5185\u91CD\u8BD5");
  await sleep(500);
  if (!await waitForNoteEditor(win, 1500)) {
    if (!await clickByText(win, "\u4E0B\u4E00\u6B65")) {
      throw new Error("\u672A\u80FD\u70B9\u51FB\u300C\u4E0B\u4E00\u6B65\u300D");
    }
  }
}
async function publishXiaohongshu(win, input) {
  const video = Boolean(input.videoUrl?.trim());
  await win.loadURL(xiaohongshuPublishUrl(video ? "video" : "image"));
  await sleep(1500);
  const temps = [];
  try {
    if (video && input.videoUrl) {
      temps.push(await downloadToTemp(input.videoUrl, "mp4"));
      if (!await waitForSelector(win, 'input[type="file"]')) {
        throw new Error("\u5C0F\u7EA2\u4E66\u89C6\u9891\u4E0A\u4F20\u63A7\u4EF6\u672A\u51FA\u73B0\uFF0C\u8BF7\u786E\u8BA4\u8D26\u53F7\u5DF2\u767B\u5F55\u521B\u4F5C\u8005\u4E2D\u5FC3");
      }
      await setFileInputFiles(win, 'input[type="file"]', temps);
      await sleep(4e3);
    } else if (input.images?.length) {
      await clickByText(win, "\u4E0A\u4F20\u56FE\u6587");
      await sleep(800);
      for (const url of input.images) temps.push(await downloadToTemp(url, "jpg"));
      if (!await waitForSelector(win, 'input[type="file"]')) {
        throw new Error("\u5C0F\u7EA2\u4E66\u56FE\u6587\u4E0A\u4F20\u63A7\u4EF6\u672A\u51FA\u73B0\uFF0C\u8BF7\u786E\u8BA4\u8D26\u53F7\u5DF2\u767B\u5F55\u521B\u4F5C\u8005\u4E2D\u5FC3");
      }
      await setFileInputFiles(win, 'input[type="file"]', temps);
      if (!await waitForNoteEditor(win, 3e4)) {
        throw new Error("\u56FE\u7247\u5DF2\u63D0\u4EA4\uFF0C\u4F46\u6807\u9898\u548C\u6B63\u6587\u7F16\u8F91\u533A\u672A\u51FA\u73B0\uFF0C\u8BF7\u5728\u7A97\u53E3\u5185\u786E\u8BA4\u56FE\u7247\u662F\u5426\u4E0A\u4F20\u6210\u529F");
      }
    } else {
      const title2 = (input.title || input.content.slice(0, 20) || "").slice(0, 20);
      await prepareTextCardImages(win, title2, input.content);
      if (!await waitForNoteEditor(win, 2e4)) {
        throw new Error("\u6587\u5B57\u914D\u56FE\u5DF2\u751F\u6210\uFF0C\u4F46\u6807\u9898\u548C\u6B63\u6587\u7F16\u8F91\u533A\u672A\u51FA\u73B0");
      }
    }
    const title = (input.title || input.content.slice(0, 20) || "").slice(0, 20);
    if (!await waitForNoteEditor(win, 2e4)) {
      throw new Error("\u5C0F\u7EA2\u4E66\u6807\u9898\u548C\u6B63\u6587\u7F16\u8F91\u533A\u672A\u51FA\u73B0\uFF0C\u5185\u5BB9\u6CA1\u6709\u586B\u5165");
    }
    await dismissGuides(win);
    await sleep(800);
    let filled = await fillNoteEditor(win, title, input.content);
    if (!filled.contentFilled) {
      await sleep(800);
      filled = await fillNoteEditor(win, title, input.content);
    }
    if (!filled.titleFilled && !filled.contentFilled) {
      throw new Error("\u5DF2\u6253\u5F00\u5C0F\u7EA2\u4E66\u7F16\u8F91\u9875\uFF0C\u4F46\u6807\u9898\u548C\u6B63\u6587\u672A\u80FD\u5199\u5165");
    }
    if (!filled.contentFilled) {
      return {
        ok: false,
        message: "\u5DF2\u586B\u5165\u6807\u9898\uFF0C\u4F46\u6B63\u6587\u672A\u80FD\u5199\u5165\uFF0C\u8BF7\u5728\u7A97\u53E3\u5185\u6838\u5BF9\u540E\u624B\u52A8\u8865\u5168\u5E76\u53D1\u5E03\u3002"
      };
    }
    return {
      ok: true,
      message: "\u5DF2\u586B\u5165\u5C0F\u7EA2\u4E66\u6807\u9898\u548C\u6B63\u6587\uFF0C\u8BF7\u5728\u7A97\u53E3\u5185\u786E\u8BA4\u540E\u53D1\u5E03\u3002"
    };
  } finally {
    for (const file of temps) {
      try {
        fs2.unlinkSync(file);
      } catch {
      }
    }
    try {
      if (win.webContents.debugger.isAttached()) win.webContents.debugger.detach();
    } catch {
    }
  }
}

// src/workbench-return.ts
var fs3 = __toESM(require("node:fs"));
var os2 = __toESM(require("node:os"));
var path3 = __toESM(require("node:path"));
function workbenchStartupCandidates() {
  const home = os2.homedir();
  if (process.platform === "darwin") {
    return [
      path3.join(home, "Library/Application Support/XXAI/startup.json"),
      path3.join(home, "Library/Application Support/AI \u5DE5\u4F5C\u53F0/startup.json")
    ];
  }
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || home;
    return [
      path3.join(appData, "XXAI/startup.json"),
      path3.join(appData, "AI \u5DE5\u4F5C\u53F0/startup.json")
    ];
  }
  return [
    path3.join(home, ".config/XXAI/startup.json"),
    path3.join(home, ".config/AI \u5DE5\u4F5C\u53F0/startup.json")
  ];
}
function readWorkbenchStartup() {
  for (const file of workbenchStartupCandidates()) {
    try {
      const raw = JSON.parse(fs3.readFileSync(file, "utf8"));
      if (typeof raw.url === "string" && raw.url.startsWith("http://127.0.0.1:")) return raw;
    } catch {
    }
  }
  return null;
}
function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
async function restoreWorkbenchIfOpenedFromIt(openedFromWorkbench2) {
  if (!openedFromWorkbench2) return false;
  const startup = readWorkbenchStartup();
  if (!startup?.url) return false;
  if (typeof startup.pid === "number" && startup.pid > 0 && !processAlive(startup.pid)) {
    return false;
  }
  try {
    const res = await fetch(`${startup.url.replace(/\/$/, "")}/api/desktop/restore`, {
      method: "POST"
    });
    return res.ok;
  } catch {
    return false;
  }
}

// src/main.ts
var PUBLISHER_WEB = process.env.PUBLISHER_WEB_ORIGIN?.trim() || "http://localhost:3011";
var BOOK_ORIGIN = process.env.BOOK_ORIGIN?.trim() || "http://localhost:3000";
var mainWindow = null;
var loginWindow = null;
var accounts = [];
var pendingHandoff = null;
var openedFromWorkbench = false;
var returningToWorkbench = false;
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
function deliverHandoff(handoff) {
  pendingHandoff = handoff;
  focusMainWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("handoff-received", handoff);
  }
}
function applyDesktopAuth(auth) {
  saveAuth(auth);
  focusMainWindow();
  mainWindow?.webContents.send("auth-updated", auth);
}
function registerProtocolClient() {
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      import_electron.app.setAsDefaultProtocolClient("publisher-desktop", process.execPath, [
        path4.resolve(process.argv[1])
      ]);
    }
    return;
  }
  import_electron.app.setAsDefaultProtocolClient("publisher-desktop");
}
function applyProtocolUrl(raw) {
  const handoff = handoffFromProtocolUrl(raw);
  if (handoff && (handoff.content || handoff.assets && handoff.assets.length > 0)) {
    deliverHandoff(handoff);
    return;
  }
  focusMainWindow();
}
function authFilePath() {
  return path4.join(import_electron.app.getPath("userData"), "auth.bin");
}
function accountsFilePath() {
  return path4.join(import_electron.app.getPath("userData"), "accounts.json");
}
async function ensureAuth() {
  let auth = loadAuth();
  if (!auth) return null;
  if (auth.expiresAt < Date.now() + 6e4) {
    const next = await refreshAccessToken(auth.refreshToken);
    if (next) {
      saveAuth(next);
      mainWindow?.webContents.send("auth-updated", next);
      return next;
    }
  }
  return auth;
}
function loadAuth() {
  try {
    const file = authFilePath();
    if (!fs4.existsSync(file)) return null;
    const buf = fs4.readFileSync(file);
    if (!import_electron.safeStorage.isEncryptionAvailable()) {
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(import_electron.safeStorage.decryptString(buf));
  } catch {
    return null;
  }
}
function saveAuth(auth) {
  const file = authFilePath();
  if (!auth) {
    if (fs4.existsSync(file)) fs4.unlinkSync(file);
    return;
  }
  const raw = JSON.stringify(auth);
  const buf = import_electron.safeStorage.isEncryptionAvailable() ? import_electron.safeStorage.encryptString(raw) : Buffer.from(raw, "utf8");
  fs4.writeFileSync(file, buf);
}
function loadAccountsFromDisk() {
  try {
    const file = accountsFilePath();
    if (!fs4.existsSync(file)) return [];
    const parsed = JSON.parse(fs4.readFileSync(file, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveAccountsToDisk() {
  fs4.writeFileSync(accountsFilePath(), JSON.stringify(accounts, null, 2), "utf8");
}
function platformLoginUrl(platformId) {
  const meta = getPlatformMeta(platformId);
  if (meta) {
    const loginUrls = {
      xiaohongshu: "https://creator.xiaohongshu.com/",
      douyin: "https://creator.douyin.com/",
      weibo: "https://weibo.com/",
      bilibili: "https://member.bilibili.com/",
      wechat_mp: "https://mp.weixin.qq.com/"
    };
    return loginUrls[platformId] ?? meta.publishUrl;
  }
  return "about:blank";
}
function platformPublishUrl(platformId) {
  return getPlatformMeta(platformId)?.publishUrl ?? "about:blank";
}
function createMainWindow() {
  mainWindow = new import_electron.BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#0a0a0a",
    title: "\u4E00\u952E\u53D1\u5E03",
    webPreferences: {
      preload: path4.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path4.join(__dirname, "..", "renderer", "index.html"));
  mainWindow.on("close", () => {
    void returnToWorkbenchIfNeeded();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}
async function refreshAccessToken(refreshToken) {
  const res = await fetch(`${BOOK_ORIGIN}/api/sso/client/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  return {
    accessToken: String(data.access_token),
    refreshToken: String(data.refresh_token),
    expiresAt: Date.now() + Number(data.expires_in) * 1e3,
    deviceId: String(data.device_id),
    userId: String(data.user_id)
  };
}
function allowedPublisherLoginUrl(raw) {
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
        "https://book.ai-code8.com"
      ].map((origin) => origin.replace(/\/$/, ""))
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
  const server = http2.createServer(async (req, res) => {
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
        expiresAt: Date.now() + expiresIn * 1e3,
        deviceId,
        userId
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
    const win = new import_electron.BrowserWindow({
      parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : void 0,
      modal: false,
      width: 480,
      height: 720,
      minWidth: 400,
      minHeight: 560,
      title: "\u767B\u5F55\u4E00\u952E\u53D1\u5E03",
      autoHideMenuBar: true,
      webPreferences: {
        partition: "persist:publisher-book-login",
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    loginWindow = win;
    const handleCallback = (event, url) => {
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
async function detectAccountLoginStatus(acct) {
  try {
    const ses = import_electron.session.fromPartition(acct.partition);
    const cookies = await ses.cookies.get({});
    if (cookies.length === 0) return "needs_relogin";
    return "logged_in";
  } catch {
    return "unknown";
  }
}
registerProtocolClient();
var gotLock = import_electron.app.requestSingleInstanceLock();
if (!gotLock) {
  import_electron.app.quit();
} else {
  import_electron.app.on("second-instance", (_event, argv) => {
    const protocolArg = argv.find((a) => a.startsWith("publisher-desktop://"));
    if (protocolArg) applyProtocolUrl(protocolArg);
    else focusMainWindow();
  });
}
import_electron.app.on("open-url", (event, url) => {
  event.preventDefault();
  applyProtocolUrl(url);
});
import_electron.app.whenReady().then(() => {
  if (!gotLock) return;
  accounts = loadAccountsFromDisk();
  createMainWindow();
  startHandoffBridge(
    import_electron.app.getPath("userData"),
    deliverHandoff,
    focusMainWindow,
    applyDesktopAuth,
    () => Boolean(loadAuth()),
    markOpenedFromWorkbench
  );
  const protocolArg = process.argv.find((a) => a.startsWith("publisher-desktop://"));
  if (protocolArg) applyProtocolUrl(protocolArg);
  import_electron.ipcMain.handle("get-pending-handoff", () => {
    const next = pendingHandoff;
    pendingHandoff = null;
    return next;
  });
  import_electron.ipcMain.handle("get-auth", async () => {
    let auth = loadAuth();
    if (auth && auth.expiresAt < Date.now() + 6e4) {
      auth = await refreshAccessToken(auth.refreshToken);
      saveAuth(auth);
      mainWindow?.webContents.send("auth-updated", auth);
    }
    return auth;
  });
  import_electron.ipcMain.handle("open-login", () => {
    openSystemLogin();
  });
  import_electron.ipcMain.handle("logout", () => {
    saveAuth(null);
    mainWindow?.webContents.send("auth-updated", null);
  });
  import_electron.ipcMain.handle("open-external", (_e, url) => {
    if (typeof url === "string" && /^https?:\/\//.test(url)) {
      import_electron.shell.openExternal(url);
    } else if (typeof url === "string" && url.startsWith("mailto:")) {
      import_electron.shell.openExternal(url);
    }
  });
  import_electron.ipcMain.handle("list-accounts", () => accounts);
  import_electron.ipcMain.handle(
    "add-account",
    (_e, input) => {
      const id = `acct_${Date.now().toString(36)}`;
      const partition = `persist:acct-${id}`;
      accounts.push({
        id,
        platformId: input.platformId,
        label: input.label,
        partition,
        group: "",
        loginStatus: "unknown",
        createdAt: Date.now()
      });
      saveAccountsToDisk();
      return accounts;
    }
  );
  import_electron.ipcMain.handle("remove-account", (_e, accountId) => {
    accounts = accounts.filter((a) => a.id !== accountId);
    saveAccountsToDisk();
    return accounts;
  });
  import_electron.ipcMain.handle("check-all-accounts", async () => {
    for (const acct of accounts) {
      acct.loginStatus = await detectAccountLoginStatus(acct);
    }
    saveAccountsToDisk();
    return accounts;
  });
  import_electron.ipcMain.handle("open-account-login", (_e, accountId) => {
    const acct = accounts.find((a) => a.id === accountId);
    if (!acct) return false;
    const win = new import_electron.BrowserWindow({
      width: 960,
      height: 640,
      webPreferences: { partition: acct.partition }
    });
    win.loadURL(platformLoginUrl(acct.platformId));
    win.webContents.on("did-finish-load", async () => {
      acct.loginStatus = await detectAccountLoginStatus(acct);
      saveAccountsToDisk();
      mainWindow?.webContents.send("accounts-updated", accounts);
    });
    return true;
  });
  import_electron.ipcMain.handle(
    "publish-batch",
    async (_e, input) => {
      const auth = await ensureAuth();
      if (!auth) {
        return input.accountIds.map((accountId) => ({
          accountId,
          ok: false,
          message: "\u8BF7\u5148\u767B\u5F55 Book"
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
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ imageUrls: images, videoUrl })
          });
          const staged = await stage.json().catch(() => ({}));
          if (!stage.ok) {
            throw new Error(staged.error || "\u7D20\u6750\u6682\u5B58\u5931\u8D25");
          }
          if (staged.images) images = staged.images;
          if (staged.videoUrl) videoUrl = staged.videoUrl;
        } catch (e) {
          const message = e instanceof Error ? e.message : "\u7D20\u6750\u6682\u5B58\u5931\u8D25";
          return input.accountIds.map((accountId) => ({ accountId, ok: false, message }));
        }
      }
      const platforms = [
        ...new Set(
          input.accountIds.map((id) => accounts.find((a) => a.id === id)?.platformId).filter((p) => Boolean(p))
        )
      ];
      const jobRes = await fetch(`${BOOK_ORIGIN}/api/sso/tools/publisher/jobs`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ platforms })
      });
      const job = await jobRes.json().catch(() => ({}));
      if (!jobRes.ok) {
        const message = jobRes.status === 401 ? "Book \u767B\u5F55\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u540E\u518D\u53D1\u5E03" : job.error || "\u65E0\u6CD5\u521B\u5EFA\u53D1\u5E03\u4EFB\u52A1";
        return input.accountIds.map((accountId) => ({ accountId, ok: false, message }));
      }
      const results = [];
      for (const accountId of input.accountIds) {
        const acct = accounts.find((a) => a.id === accountId);
        if (!acct) {
          results.push({ accountId, ok: false, message: "\u8D26\u53F7\u4E0D\u5B58\u5728" });
          continue;
        }
        try {
          const win = new import_electron.BrowserWindow({
            show: true,
            width: 1100,
            height: 800,
            webPreferences: { partition: acct.partition }
          });
          if (acct.platformId === "xiaohongshu") {
            const xhs = await publishXiaohongshu(win, {
              title: input.title,
              content: input.content,
              images,
              videoUrl
            });
            results.push({
              accountId,
              ok: xhs.ok,
              message: `\u4EFB\u52A1 ${job.jobId}\uFF1A${xhs.message}`
            });
            continue;
          }
          await win.loadURL(platformPublishUrl(acct.platformId));
          const mediaNote = [
            videoUrl ? `\u89C6\u9891\uFF1A${videoUrl}` : "",
            images.length ? `\u56FE\u7247 ${images.length} \u5F20` : ""
          ].filter(Boolean).join("\uFF1B");
          await win.webContents.executeJavaScript(`
            (function(){
              const title = ${JSON.stringify(input.title ?? "")};
              const content = ${JSON.stringify(input.content)};
              const titleEl = document.querySelector('input[placeholder*="\u6807\u9898"], input[type="text"]');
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
            message: acct.platformId === "wechat_mp" ? `\u4EFB\u52A1 ${job.jobId}\uFF1A\u516C\u4F17\u53F7\u4E3A\u534A\u81EA\u52A8\uFF0C\u5DF2\u586B\u5165\u8349\u7A3F\u3002${mediaNote}` : `\u4EFB\u52A1 ${job.jobId}\uFF1A\u5DF2\u6253\u5F00\u53D1\u5E03\u9875\u5E76\u586B\u5165\u6587\u6848\u3002${mediaNote} \u8BF7\u5728\u5E73\u53F0\u9875\u786E\u8BA4\u4E0A\u4F20\u4E0E\u53D1\u5E03\u3002`
          });
        } catch (e) {
          results.push({
            accountId,
            ok: false,
            message: e instanceof Error ? e.message : String(e)
          });
        }
      }
      return results;
    }
  );
  import_electron.ipcMain.handle("list-library-assets", async () => {
    const auth = await ensureAuth();
    if (!auth) return { ok: false, error: "\u8BF7\u5148\u767B\u5F55 Book", items: [] };
    const res = await fetch(`${BOOK_ORIGIN}/api/platform/v1/ai-space/assets?perSource=24`, {
      headers: { Authorization: `Bearer ${auth.accessToken}` }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || "\u8BFB\u53D6\u8D44\u4EA7\u5E93\u5931\u8D25", items: [] };
    return { ok: true, items: data.items ?? [] };
  });
});
import_electron.app.on("before-quit", () => {
  void returnToWorkbenchIfNeeded();
});
import_electron.app.on("window-all-closed", () => {
  void returnToWorkbenchIfNeeded();
  if (process.platform !== "darwin") import_electron.app.quit();
});
import_electron.app.on("activate", () => {
  if (!import_electron.app.isReady()) return;
  focusMainWindow();
});
