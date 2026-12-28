#!/usr/bin/env node
/**
 * 用 manifest + 已下载 png 更新 lib/image-editor-sticker-catalog.ts 中的 emoji 分组。
 *
 *   node scripts/apply-image-editor-emoji-catalog.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(__dirname, "image-editor-emoji-1555-sources.json");
const CATALOG = path.join(__dirname, "..", "lib", "image-editor-sticker-catalog.ts");

function main() {
  if (!fs.existsSync(MANIFEST)) {
    throw new Error(`缺少 ${MANIFEST}`);
  }
  /** @type {Array<{ id: string; trackId: string; index: number }>} */
  const rows = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const items = rows.map((row, i) => ({
    id: row.id || `emoji-${row.trackId}`,
    label: `emoji表情 ${i + 1}`,
    src: `/image-editor/stickers/emoji/${row.trackId}.png`,
  }));

  let src = fs.readFileSync(CATALOG, "utf8");
  const startMarker = '  {\n    "id": "emoji",';
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error("未找到 emoji 分组");

  const nextGroup = src.indexOf('  {\n    "id": "light",', start);
  if (nextGroup < 0) throw new Error("未找到 light 分组（emoji 结束边界）");

  const itemLines = JSON.stringify(items, null, 2).split("\n");
  itemLines[0] = `    "items": ${itemLines[0]}`;
  const itemsBody = itemLines.map((line, i) => (i === 0 ? line : `      ${line}`)).join("\n");
  const block = `  {
    "id": "emoji",
    "label": "emoji表情",
${itemsBody}
  },
`;

  const next = src.slice(0, start) + block + src.slice(nextGroup);
  const header = next.replace(
    /^\/\*[\s\S]*?\*\//,
    "/* 贴纸目录：各分类矢量图由 generate-image-editor-stickers.mjs 生成；emoji 由 apply-image-editor-emoji-catalog.mjs 覆盖。 */",
  );
  fs.writeFileSync(CATALOG, header);
  console.log(`已更新 emoji：${items.length} 条 → ${CATALOG}`);
}

main();