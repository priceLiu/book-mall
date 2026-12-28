#!/usr/bin/env node
/**
 * 用 manifest + 已下载资源更新 lib/image-editor-sticker-catalog.ts 中的光影分组。
 *
 *   node scripts/apply-image-editor-shadow-catalog.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(__dirname, "image-editor-shadow-1248-sources.json");
const FILES = path.join(__dirname, "image-editor-shadow-1248-files.json");
const CATALOG = path.join(__dirname, "..", "lib", "image-editor-sticker-catalog.ts");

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

  const items = rows.map((row, i) => {
    const file =
      fileNames[row.trackId] || `${row.trackId}${extFromUrl(row.sourceUrl)}`;
    return {
      id: row.id || `shadow-${row.trackId}`,
      label: `光影 ${i + 1}`,
      src: `/image-editor/stickers/shadow/${file}`,
    };
  });

  let src = fs.readFileSync(CATALOG, "utf8");
  const startMarker = '  {\n    "id": "shadow",';
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error("未找到 shadow 分组");

  const nextGroup = src.indexOf('  {\n    "id": "heart",', start);
  if (nextGroup < 0) throw new Error("未找到 heart 分组（shadow 结束边界）");

  const itemLines = JSON.stringify(items, null, 2).split("\n");
  itemLines[0] = `    "items": ${itemLines[0]}`;
  const itemsBody = itemLines.map((line, i) => (i === 0 ? line : `      ${line}`)).join("\n");
  const block = `  {
    "id": "shadow",
    "label": "光影",
${itemsBody}
  },
`;

  const next = src.slice(0, start) + block + src.slice(nextGroup);
  const header = next.replace(
    /\/\*[\s\S]*?\*\//,
    (comment) =>
      comment.includes("光影")
        ? comment
        : comment.replace(/\*\/$/, "；光影由 apply-image-editor-shadow-catalog.mjs 覆盖。 */"),
  );
  fs.writeFileSync(CATALOG, header);
  console.log(`已更新光影：${items.length} 条 → ${CATALOG}`);
}

main();