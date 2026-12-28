#!/usr/bin/env node
/**
 * 用 manifest + 已下载资源更新 lib/image-editor-sticker-catalog.ts 中的会话气泡分组。
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(__dirname, "image-editor-bubble-330-sources.json");
const FILES = path.join(__dirname, "image-editor-bubble-330-files.json");
const CATALOG = path.join(__dirname, "..", "lib", "image-editor-sticker-catalog.ts");
const STICKER_DIR = path.join(__dirname, "..", "public", "image-editor", "stickers", "bubble");

function extFromUrl(url) {
  const base = url.split("?")[0];
  const m = base.match(/\.(png|jpe?g|webp)$/i);
  return m ? `.${m[1].toLowerCase().replace("jpeg", "jpg")}` : ".png";
}

function main() {
  if (!fs.existsSync(MANIFEST)) {
    throw new Error(`缺少 ${MANIFEST}`);
  }
  /** @type {Array<{ id: string; trackId: string; index: number; sourceUrl: string }>} */
  const rows = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  /** @type {Record<string, string>} */
  const fileNames = fs.existsSync(FILES) ? JSON.parse(fs.readFileSync(FILES, "utf8")) : {};

  const items = rows
    .filter((row) => {
      const file =
        fileNames[row.trackId] || `${row.trackId}${extFromUrl(row.sourceUrl)}`;
      const dest = path.join(STICKER_DIR, file);
      return fs.existsSync(dest) && fs.statSync(dest).size > 200;
    })
    .map((row, i) => {
      const file =
        fileNames[row.trackId] || `${row.trackId}${extFromUrl(row.sourceUrl)}`;
      return {
        id: row.id || `bubble-${row.trackId}`,
        label: `会话气泡 ${i + 1}`,
        src: `/image-editor/stickers/bubble/${file}`,
      };
    });

  let src = fs.readFileSync(CATALOG, "utf8");
  const startMarker = '  {\n    "id": "bubble",';
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error("未找到 bubble 分组");

  const next = src.indexOf('  {\n    "id": "en",', start);
  if (next < 0) throw new Error("未找到 en 分组（bubble 结束边界）");

  const itemLines = JSON.stringify(items, null, 2).split("\n");
  itemLines[0] = `    "items": ${itemLines[0]}`;
  const itemsBody = itemLines.map((line, i) => (i === 0 ? line : `      ${line}`)).join("\n");
  const block = `  {
    "id": "bubble",
    "label": "会话气泡",
${itemsBody}
  },
`;

  const patched = src.slice(0, start) + block + src.slice(next);
  fs.writeFileSync(CATALOG, patched);
  console.log(`已更新会话气泡：${items.length} 条 → ${CATALOG}`);

  for (let n = 1; n <= 8; n++) {
    const svg = path.join(STICKER_DIR, `${n}.svg`);
    if (fs.existsSync(svg)) {
      fs.unlinkSync(svg);
      console.log(`已删除占位 ${n}.svg`);
    }
  }
}

main();