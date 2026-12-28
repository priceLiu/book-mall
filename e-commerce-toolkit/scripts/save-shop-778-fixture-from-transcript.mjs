#!/usr/bin/env node
/**
 * 从 agent transcript jsonl 抽取最近一次「电商 , 查看更多」HTML 到 fixtures。
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "fixtures", "shop-778-detail.html");

const TRANSCRIPT = path.resolve(
  __dirname,
  "../../../../../.cursor/projects/Users-vic-liu-Documents-doing-private-website/agent-transcripts/8a819150-f790-46c9-b2ba-7dc91fd215a2/8a819150-f790-46c9-b2ba-7dc91fd215a2.jsonl",
);

function extractHtml(line) {
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    return null;
  }
  if (obj.role !== "user") return null;
  const parts = obj.message?.content;
  if (!Array.isArray(parts)) return null;
  for (const p of parts) {
    if (p.type !== "text" || typeof p.text !== "string") continue;
    const m = p.text.match(/<user_query>\s*([\s\S]+)/);
    if (!m) continue;
    const body = m[1];
    if (!body.includes("电商") || !body.includes("materialDetailList")) continue;
    const after = body.includes("materialDetailList")
      ? body.slice(body.indexOf("materialDetailList"))
      : body;
    const count = (after.match(/data-track-category="778"/g) || []).length;
    if (count < 50) continue;
    return body.trim();
  }
  return null;
}

function main() {
  if (!fs.existsSync(TRANSCRIPT)) {
    console.error(`未找到 transcript: ${TRANSCRIPT}`);
    process.exit(1);
  }
  const lines = fs.readFileSync(TRANSCRIPT, "utf8").split("\n");
  let html = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const h = extractHtml(lines[i]);
    if (h) {
      html = h;
      break;
    }
  }
  if (!html) {
    console.error("transcript 中未找到含 materialDetailList 的电商 HTML");
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  const idx = html.indexOf("materialDetailList");
  const section = idx >= 0 ? html.slice(idx) : html;
  const count778 = (section.match(/data-track-category="778"/g) || []).length;
  console.log(`写入 ${(html.length / 1024).toFixed(1)} KiB，778 卡片 ${count778} → ${OUT}`);
}

main();