#!/usr/bin/env node
/**
 * 从 agent transcript jsonl 抽取最近一次「党政元素」详情页 HTML 到 fixtures。
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "fixtures", "civic-1696-detail.html");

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
    if (!body.includes("党政元素") || !body.includes("materialDetailList")) continue;
    const idx = body.indexOf("materialDetailList");
    const after = idx >= 0 ? body.slice(idx) : body;
    const count = (after.match(/data-track-category="1696"/g) || []).length;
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
  const stream = fs.createReadStream(TRANSCRIPT, { encoding: "utf8" });
  let buf = "";
  let html = null;
  stream.on("data", (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      if (!line.startsWith('{"role"')) continue;
      const h = extractHtml(line);
      if (h) html = h;
    }
  });
  stream.on("end", () => {
    if (buf.startsWith('{"role"')) {
      const h = extractHtml(buf);
      if (h) html = h;
    }
    if (!html) {
      console.error("transcript 中未找到含 materialDetailList 的党政元素 HTML");
      process.exit(1);
    }
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, html);
    const idx = html.indexOf("materialDetailList");
    const section = idx >= 0 ? html.slice(idx) : html;
    const count1696 = (section.match(/data-track-category="1696"/g) || []).length;
    console.log(`写入 ${(html.length / 1024).toFixed(1)} KiB，1696 卡片 ${count1696} → ${OUT}`);
  });
}

main();