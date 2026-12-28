#!/usr/bin/env node
/**
 * 从 manifest 下载 emoji 分类 (1555) 贴纸到 public（DesignKit HTML 提取清单）。
 *
 *   node scripts/extract-image-editor-emoji-from-html.mjs /path/to.html   # 可选：重新解析 HTML
 *   node scripts/download-image-editor-emoji-stickers.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(__dirname, "image-editor-emoji-1555-sources.json");
const OUT_DIR = path.join(__dirname, "..", "public", "image-editor", "stickers", "emoji");

const CONCURRENCY = 12;

async function downloadOne({ trackId, sourceUrl }) {
  const fileName = `${trackId}.png`;
  const dest = path.join(OUT_DIR, fileName);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 200) {
    return { ok: true, skipped: true };
  }
  const res = await fetch(sourceUrl);
  if (!res.ok) {
    return { ok: false, error: `HTTP ${res.status}` };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return { ok: true, skipped: false, bytes: buf.length };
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
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

async function main() {
  if (!fs.existsSync(MANIFEST)) {
    throw new Error(`缺少 ${MANIFEST}，请先运行 extract-image-editor-emoji-from-html.mjs`);
  }
  /** @type {Array<{ trackId: string; sourceUrl: string }>} */
  const rows = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let ok = 0;
  let skipped = 0;
  let fail = 0;
  const started = Date.now();
  const results = await pool(rows, downloadOne, CONCURRENCY);
  for (const r of results) {
    if (r?.ok) {
      ok++;
      if (r.skipped) skipped++;
    } else fail++;
  }
  const sec = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`完成：${ok}/${rows.length}（跳过 ${skipped}，失败 ${fail}）→ ${OUT_DIR}（${sec}s）`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});