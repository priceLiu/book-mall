#!/usr/bin/env node
/**
 * 用 manifest + 已下载 png 更新 lib/image-editor-sticker-catalog.ts 中的光效分组。
 *
 *   node scripts/apply-image-editor-light-catalog.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(__dirname, "image-editor-light-2118-sources.json");
const CATALOG = path.join(__dirname, "..", "lib", "image-editor-sticker-catalog.ts");

function main() {
  if (!fs.existsSync(MANIFEST)) {
    throw new Error(`缺少 ${MANIFEST}`);
  }
  /** @type {Array<{ id: string; trackId: string; index: number }>} */
  const rows = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const items = rows.map((row, i) => ({
    id: row.id || `light-${row.trackId}`,
    label: `光效 ${i + 1}`,
    src: `/image-editor/stickers/light/${row.trackId}.png`,
  }));

  let src = fs.readFileSync(CATALOG, "utf8");
  const startMarker = '  {\n    "id": "light",';
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error("未找到 light 分组");

  const nextGroup = src.indexOf('  {\n    "id": "shadow",', start);
  if (nextGroup < 0) throw new Error("未找到 shadow 分组（light 结束边界）");

  const itemLines = JSON.stringify(items, null, 2).split("\n");
  itemLines[0] = `    "items": ${itemLines[0]}`;
  const itemsBody = itemLines.map((line, i) => (i === 0 ? line : `      ${line}`)).join("\n");
  const block = `  {
    "id": "light",
    "label": "光效",
${itemsBody}
  },
`;

  const next = src.slice(0, start) + block + src.slice(nextGroup);
  const header = next.replace(
    /\/\*[\s\S]*?\*\//,
    (comment) =>
      comment.includes("光效")
        ? comment
        : comment.replace(
            /\*\/$/,
            "；光效由 apply-image-editor-light-catalog.mjs 覆盖。 */",
          ),
  );
  fs.writeFileSync(CATALOG, header);
  console.log(`已更新光效：${items.length} 条 → ${CATALOG}`);
}

main();