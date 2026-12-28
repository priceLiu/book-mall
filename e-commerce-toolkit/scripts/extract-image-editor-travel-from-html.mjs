#!/usr/bin/env node
/**
 * 从 DesignKit `#materialDetailList` HTML 提取旅游出行 (data-track-category="12067") 素材清单。
 *
 *   node scripts/extract-image-editor-travel-from-html.mjs scripts/fixtures/travel-12067-detail.html
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "image-editor-travel-12067-sources.json");

const CARD_RE =
  /data-track-category="12067"[^>]*data-track-id="(\d+)"[^>]*data-track-index="(\d+)"[^>]*>[\s\S]*?<img class="mt-drag-item" src="([^"]+)"/g;

function baseUrl(src) {
  return src.split("?")[0];
}

function main() {
  const htmlPath = process.argv[2];
  if (!htmlPath) {
    console.error("用法: node scripts/extract-image-editor-travel-from-html.mjs <html-file>");
    process.exit(1);
  }
  const text = fs.readFileSync(path.resolve(htmlPath), "utf8");
  const idx = text.indexOf("materialDetailList");
  const section = idx >= 0 ? text.slice(idx) : text;

  /** @type {Map<string, { trackId: string; index: number; sourceUrl: string }>} */
  const byId = new Map();
  for (const m of section.matchAll(CARD_RE)) {
    const [, trackId, indexStr, src] = m;
    if (!byId.has(trackId)) {
      byId.set(trackId, {
        trackId,
        index: Number(indexStr),
        sourceUrl: baseUrl(src),
      });
    }
  }
  const rows = [...byId.values()].sort((a, b) => a.index - b.index);
  const manifest = rows.map((row) => ({
    id: `travel-${row.trackId}`,
    ...row,
  }));
  fs.writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`写入 ${manifest.length} 条 → ${OUT}`);
}

main();