#!/usr/bin/env node
/**
 * 通用贴纸分类入库（DesignKit「查看更多」详情页 HTML → 本地 OSS/public → 目录分组）。
 *
 *   node scripts/ingest-image-editor-stickers.mjs \
 *     --id gesture --category 1391 --label 手势 --keyword 手势 --dir gesture
 *
 * 参数：
 *   --id        catalog 分组 id（sticker-catalog 里的 "id"），同时作为素材 id 前缀
 *   --category  DesignKit data-track-category（卡片分类号）
 *   --label     分组中文名（同时用于条目 label 前缀）
 *   --keyword   从 agent transcript 中定位用户粘贴 HTML 的关键词（取最后一次匹配）
 *   --dir       public/image-editor/stickers/<dir> 子目录名
 *   --html-file 可选：直接读取详情页 HTML（transcript 超大被省略时使用）
 */
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TRANSCRIPT = path.join(
  os.homedir(),
  ".cursor/projects/Users-vic-liu-Documents-doing-private-website/agent-transcripts/8a819150-f790-46c9-b2ba-7dc91fd215a2/8a819150-f790-46c9-b2ba-7dc91fd215a2.jsonl",
);
const CATALOG = path.join(ROOT, "lib", "image-editor-sticker-catalog.ts");
const CONCURRENCY = 12;

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0 || !process.argv[i + 1]) throw new Error(`缺少参数 --${name}`);
  return process.argv[i + 1];
}

const GROUP = arg("id");
const CATEGORY = arg("category");
const LABEL = arg("label");
const KEYWORD = arg("keyword");
const DIR = arg("dir");
const HTML_FILE = (() => {
  const i = process.argv.indexOf("--html-file");
  if (i < 0 || !process.argv[i + 1]) return null;
  return path.resolve(process.argv[i + 1]);
})();

const FIXTURE = HTML_FILE ?? path.join(__dirname, "fixtures", `${DIR}-${CATEGORY}-detail.html`);
const SOURCES = path.join(__dirname, `image-editor-${DIR}-${CATEGORY}-sources.json`);
const FILES = path.join(__dirname, `image-editor-${DIR}-${CATEGORY}-files.json`);
const STICKER_DIR = path.join(ROOT, "public", "image-editor", "stickers", DIR);

function findLatestHtml() {
  const lines = fs.readFileSync(TRANSCRIPT, "utf8").split("\n");
  const catRe = new RegExp(`data-track-category="${CATEGORY}"`, "g");
  let html = null;
  for (const line of lines) {
    if (!line.startsWith('{"role"')) continue;
    const titleNeedle = `<span class="b-custom-title_text">${LABEL}</span>`;
    const titleMatch = line.includes(KEYWORD) || line.includes(titleNeedle);
    if (!titleMatch || !line.includes("materialDetailList")) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (obj.role !== "user") continue;
    for (const p of obj.message?.content ?? []) {
      if (p.type !== "text" || typeof p.text !== "string") continue;
      const m = p.text.match(/<user_query>\s*([\s\S]+)/);
      if (!m) continue;
      const body = m[1].trim();
      const idx = body.indexOf("materialDetailList");
      if (idx < 0) continue;
      const count = (body.slice(idx).match(catRe) || []).length;
      if (count < 20) continue;
      html = body;
    }
  }
  return html;
}

function parseCards(html) {
  const idx = html.indexOf("materialDetailList");
  const section = idx >= 0 ? html.slice(idx) : html;
  /** 兼容 Pretty-print：`data-*` 与 `<img class="mt-drag-item"` 跨行 */
  const re = new RegExp(
    `data-track-category="${CATEGORY}"[\\s\\S]*?data-track-id="(\\d+)"[\\s\\S]*?data-track-index="(\\d+)"[\\s\\S]*?<img[^>]*class="mt-drag-item"[^>]*src="([^"]+)"`,
    "g",
  );
  const byId = new Map();
  for (const m of section.matchAll(re)) {
    const [, trackId, indexStr, src] = m;
    const sourceUrl = src.split("?")[0];
    const prev = byId.get(trackId);
    if (!prev) {
      byId.set(trackId, { trackId, index: Number(indexStr), sourceUrl });
      continue;
    }
    /** 同一 track-id 以较小 index 为准（防重复 DOM 片段） */
    if (Number(indexStr) < prev.index) {
      byId.set(trackId, { trackId, index: Number(indexStr), sourceUrl });
    }
  }
  return [...byId.values()].sort((a, b) => a.index - b.index);
}

function extFromUrl(url) {
  const m = url.split("?")[0].match(/\.(png|jpe?g|webp)$/i);
  return m ? `.${m[1].toLowerCase().replace("jpeg", "jpg")}` : ".png";
}

async function downloadOne({ trackId, sourceUrl }) {
  const fileName = `${trackId}${extFromUrl(sourceUrl)}`;
  const dest = path.join(STICKER_DIR, fileName);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 200) {
    return { ok: true, skipped: true, fileName };
  }
  const res = await fetch(sourceUrl);
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length <= 200) return { ok: false, error: `too small (${buf.length} bytes)` };
  fs.writeFileSync(dest, buf);
  return { ok: true, skipped: false, bytes: buf.length, fileName };
}

async function pool(items, worker, limit) {
  let i = 0;
  const results = [];
  async function run() {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function patchCatalog(items, fileNamesUsed) {
  let src = fs.readFileSync(CATALOG, "utf8");
  const startMarker = `  {\n    "id": "${GROUP}",`;
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error(`catalog 中未找到分组 "${GROUP}"`);

  const stickersClose = src.indexOf("\n];\n\nexport", start);
  let next = src.indexOf('  {\n    "id": "', start + startMarker.length);
  if (stickersClose >= 0 && (next < 0 || stickersClose < next)) {
    next = stickersClose;
  }
  if (next < 0) next = src.indexOf("\n];", start);
  if (next <= start) throw new Error("无法定位分组结束边界");

  const isLastGroup = src.slice(next).startsWith("\n];");

  const oldBlock = src.slice(start, next);
  // 删除旧分组中引用的占位 svg（只删本分组引用的文件）
  const svgRe = new RegExp(`/image-editor/stickers/${DIR}/(\\d+\\.svg)`, "g");
  for (const m of oldBlock.matchAll(svgRe)) {
    const f = path.join(STICKER_DIR, m[1]);
    if (fs.existsSync(f)) {
      fs.unlinkSync(f);
      console.log(`已删除占位 ${m[1]}`);
    }
  }

  const itemLines = JSON.stringify(items, null, 2).split("\n");
  itemLines[0] = `    "items": ${itemLines[0]}`;
  const itemsBody = itemLines.map((line, i) => (i === 0 ? line : `      ${line}`)).join("\n");
  const groupClose = isLastGroup ? "  }\n" : "  },\n";
  const block = `  {
    "id": "${GROUP}",
    "label": "${LABEL}",
${itemsBody}
${groupClose}`;
  src = src.slice(0, start) + block + src.slice(next);
  fs.writeFileSync(CATALOG, src);
  console.log(`已更新 ${LABEL}：${items.length} 条 → ${CATALOG}`);
  return fileNamesUsed;
}

function loadHtml() {
  if (HTML_FILE) {
    if (!fs.existsSync(HTML_FILE)) throw new Error(`--html-file 不存在: ${HTML_FILE}`);
    return fs.readFileSync(HTML_FILE, "utf8");
  }
  if (fs.existsSync(FIXTURE)) {
    const existing = fs.readFileSync(FIXTURE, "utf8");
    const idx = existing.indexOf("materialDetailList");
    const section = idx >= 0 ? existing.slice(idx) : existing;
    const catRe = new RegExp(`data-track-category="${CATEGORY}"`, "g");
    if ((section.match(catRe) || []).length >= 20) {
      console.log(`使用已有 fixture ${(existing.length / 1024).toFixed(1)} KiB → ${FIXTURE}`);
      return existing;
    }
  }
  const html = findLatestHtml();
  if (!html) {
    throw new Error(
      `transcript 中未找到关键词「${KEYWORD}」且含分类 ${CATEGORY} 卡片的 HTML；` +
        `请将详情页 HTML 存为 ${FIXTURE} 或传入 --html-file`,
    );
  }
  return html;
}

async function main() {
  let html = loadHtml();
  if (!HTML_FILE || HTML_FILE !== FIXTURE) {
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, html);
    console.log(`fixture 写入 ${(html.length / 1024).toFixed(1)} KiB → ${FIXTURE}`);
  }

  const rows = parseCards(html);
  fs.writeFileSync(
    SOURCES,
    `${JSON.stringify(rows.map((r) => ({ id: `${GROUP}-${r.trackId}`, ...r })), null, 2)}\n`,
  );
  console.log(`解析 ${rows.length} 条 → ${SOURCES}`);

  fs.mkdirSync(STICKER_DIR, { recursive: true });
  const started = Date.now();
  const results = await pool(rows, downloadOne, CONCURRENCY);
  const fileNames = {};
  let ok = 0;
  let skipped = 0;
  let fail = 0;
  results.forEach((r, j) => {
    if (r?.ok) {
      ok++;
      if (r.skipped) skipped++;
      fileNames[rows[j].trackId] = r.fileName;
    } else {
      fail++;
      console.warn(`失败 ${rows[j].trackId}: ${r?.error}`);
    }
  });
  fs.writeFileSync(FILES, `${JSON.stringify(fileNames, null, 2)}\n`);
  const sec = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`下载完成：ok=${ok} skipped=${skipped} fail=${fail} (${sec}s)`);

  const items = rows
    .filter((r) => fileNames[r.trackId])
    .map((r, i) => ({
      id: `${GROUP}-${r.trackId}`,
      label: `${LABEL} ${i + 1}`,
      src: `/image-editor/stickers/${DIR}/${fileNames[r.trackId]}`,
    }));
  patchCatalog(items, fileNames);
  console.log(
    "catalog 已更新。校验：node scripts/verify-image-editor-catalog-assets.mjs",
  );
  console.log(
    `上传 OSS：node scripts/sync-image-editor-stickers-from-public.mjs${DIR ? ` --dir ${DIR}` : ""}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
