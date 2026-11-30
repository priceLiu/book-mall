#!/usr/bin/env node
/**
 * 校验 sticker / poster catalog 中的路径与本机 public 一致（入库前应通过）。
 *
 *   node scripts/verify-image-editor-catalog-assets.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ECOM_ROOT = path.join(__dirname, "..");

function extractSrcPaths(file, patterns) {
  const text = fs.readFileSync(file, "utf8");
  const out = [];
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      if (m[1]) out.push(m[1]);
    }
  }
  return out;
}

function check(label, srcs) {
  const missing = [];
  for (const src of srcs) {
    if (!src.startsWith("/image-editor/")) continue;
    const file = path.join(ECOM_ROOT, "public", src);
    if (!fs.existsSync(file)) missing.push(src);
  }
  console.log(`${label}: ${srcs.length} 条，本地缺失 ${missing.length}`);
  if (missing.length > 0) {
    missing.slice(0, 8).forEach((s) => console.log(`  - ${s}`));
    if (missing.length > 8) console.log(`  … 另有 ${missing.length - 8} 条`);
    return false;
  }
  return true;
}

const sticker = path.join(ECOM_ROOT, "lib", "image-editor-sticker-catalog.ts");
const poster = path.join(ECOM_ROOT, "lib", "image-editor-poster-template-catalog.ts");

const stickerSrcs = extractSrcPaths(sticker, [/"(?:src)":\s*"(\/image-editor\/stickers\/[^"]+)"/g]);
const posterSrcs = extractSrcPaths(poster, [
  /"(?:thumbSrc|src)":\s*"(\/image-editor\/poster-templates\/[^"]+)"/g,
]);

const okSticker = check("贴纸 catalog", stickerSrcs);
const okPoster = check("海报模板 catalog", posterSrcs);

if (!okSticker || !okPoster) {
  console.error("catalog 与 public 不一致，请先跑 ingest / download 或修正 catalog。");
  process.exit(1);
}
console.log("catalog ↔ public 路径一致。上传到 OSS：");
console.log("  node scripts/sync-image-editor-stickers-from-public.mjs");
console.log("  node scripts/sync-image-editor-poster-templates-from-public.mjs");