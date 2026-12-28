#!/usr/bin/env node
/**
 * 从 manifest 下载光效 (2118) 贴纸到 public。
 *
 *   node scripts/extract-image-editor-light-from-html.mjs scripts/fixtures/light-2118-detail.html
 *   node scripts/download-image-editor-light-stickers.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(__dirname, "image-editor-light-2118-sources.json");
const OUT_DIR = path.join(__dirname, "..", "public", "image-editor", "stickers", "light");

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
    throw new Error(`缺少 ${MANIFEST}，请先运行 extract-image-editor-light-from-html.mjs`);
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