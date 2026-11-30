#!/usr/bin/env node
/**
 * 海报模板入库：DesignKit / 美图列表页 HTML → public → catalog。
 *
 *   node scripts/ingest-image-editor-poster-templates.mjs \
 *     --html-file "../docs/海报/小红书 竖版视频封面.html" \
 *     --category social --preset social-video-v --label "竖版视频封面" \
 *     --width 1242 --height 1656
 *
 * 再次入库其它 preset 时会 **合并** 已有 `image-editor-poster-template-catalog.ts`，不覆盖其它分类。
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const CATALOG = path.join(ROOT, "lib", "image-editor-poster-template-catalog.ts");
const CONCURRENCY = 12;

function arg(name, required = true) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0 || !process.argv[i + 1]) {
    if (!required) return null;
    throw new Error(`缺少参数 --${name}`);
  }
  return process.argv[i + 1];
}

const CATEGORY = arg("category");
const PRESET = arg("preset");
const LABEL = arg("label");
const WIDTH = Number(arg("width"));
const HEIGHT = Number(arg("height"));
const HTML_FILE = path.resolve(arg("html-file"));

const REL_DIR = path.join("poster-templates", CATEGORY, PRESET);
const PUBLIC_DIR = path.join(ROOT, "public", "image-editor", REL_DIR);
const FIXTURE = path.join(__dirname, "fixtures", `${CATEGORY}-${PRESET}-detail.html`);
const SOURCES = path.join(__dirname, `image-editor-poster-${CATEGORY}-${PRESET}-sources.json`);

function parseCards(html) {
  const idx = html.indexOf("v-list-component__waterfall");
  const section = idx >= 0 ? html.slice(idx) : html;
  const re = new RegExp(
    'class="template-list-all__item"[^>]*data-track-id="(\\d+)"[^>]*data-track-index="(\\d+)"[\\s\\S]*?<img[^>]*src="([^"]+)"',
    "g",
  );
  const byId = new Map();
  for (const m of section.matchAll(re)) {
    const [, trackId, indexStr, src] = m;
    const sourceUrl = src.split("?")[0];
    const prev = byId.get(trackId);
    if (!prev || Number(indexStr) < prev.index) {
      byId.set(trackId, { trackId, index: Number(indexStr), sourceUrl });
    }
  }
  return [...byId.values()].sort((a, b) => a.index - b.index);
}

function extFromUrl(url) {
  const m = url.split("?")[0].match(/\.(png|jpe?g|webp)$/i);
  return m ? `.${m[1].toLowerCase().replace("jpeg", "jpg")}` : ".jpg";
}

async function downloadOne({ trackId, sourceUrl }) {
  const fileName = `${trackId}${extFromUrl(sourceUrl)}`;
  const dest = path.join(PUBLIC_DIR, fileName);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 200) {
    return { ok: true, skipped: true, fileName };
  }
  const res = await fetch(sourceUrl);
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length <= 200) return { ok: false, error: `too small (${buf.length})` };
  fs.writeFileSync(dest, buf);
  return { ok: true, skipped: false, fileName };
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
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function readExistingBuckets() {
  if (!fs.existsSync(CATALOG)) return [];
  const src = fs.readFileSync(CATALOG, "utf8");
  const anchor = "export const IMAGE_EDITOR_POSTER_TEMPLATE_BUCKETS";
  const start = src.indexOf(anchor);
  if (start < 0) return [];
  const arrStart = src.indexOf("[", src.indexOf("=", start));
  const arrEnd = src.indexOf("];\n\nexport function", arrStart);
  if (arrStart < 0 || arrEnd < 0) return [];
  try {
    return JSON.parse(src.slice(arrStart, arrEnd + 1));
  } catch {
    return [];
  }
}

function readDefaultPresetId(fallback) {
  if (!fs.existsSync(CATALOG)) return fallback;
  const m = fs.readFileSync(CATALOG, "utf8").match(/IMAGE_EDITOR_POSTER_DEFAULT_PRESET_ID = "([^"]+)"/);
  return m?.[1] ?? fallback;
}

function mergeBuckets(existing, bucket) {
  const rest = existing.filter((b) => b.presetId !== bucket.presetId);
  return [...rest, bucket].sort((a, b) => {
    if (a.categoryId !== b.categoryId) return a.categoryId.localeCompare(b.categoryId);
    return a.presetId.localeCompare(b.presetId);
  });
}

function writeCatalog(items) {
  const newBucket = {
    categoryId: CATEGORY,
    presetId: PRESET,
    label: LABEL,
    width: WIDTH,
    height: HEIGHT,
    items,
  };
  const buckets = mergeBuckets(readExistingBuckets(), newBucket);
  const defaultPresetId = readDefaultPresetId(PRESET);
  const body = `/** 海报设计模板库 · 由 ingest-image-editor-poster-templates.mjs 生成，勿手改 */
import type { ImageEditorPosterFilterCategoryId } from "@/lib/image-editor-poster-filter-presets";

export type ImageEditorPosterTemplateItem = {
  id: string;
  trackId: string;
  label: string;
  categoryId: ImageEditorPosterFilterCategoryId;
  presetId: string;
  width: number;
  height: number;
  thumbSrc: string;
};

export type ImageEditorPosterTemplateBucket = {
  categoryId: ImageEditorPosterFilterCategoryId;
  presetId: string;
  label: string;
  width: number;
  height: number;
  items: ImageEditorPosterTemplateItem[];
};

export const IMAGE_EDITOR_POSTER_TEMPLATE_BUCKETS: ImageEditorPosterTemplateBucket[] = ${JSON.stringify(
    buckets,
    null,
    2,
  )};

export function imageEditorPosterTemplatesForPreset(presetId: string): ImageEditorPosterTemplateItem[] {
  const bucket = IMAGE_EDITOR_POSTER_TEMPLATE_BUCKETS.find((b) => b.presetId === presetId);
  return bucket?.items ?? [];
}

export const IMAGE_EDITOR_POSTER_DEFAULT_PRESET_ID = "${defaultPresetId}";
`;

  fs.writeFileSync(CATALOG, body);
  console.log(`已写入 catalog：${PRESET} ${items.length} 条，共 ${buckets.length} 个分类 → ${CATALOG}`);
}

async function main() {
  if (!fs.existsSync(HTML_FILE)) throw new Error(`HTML 不存在: ${HTML_FILE}`);
  const html = fs.readFileSync(HTML_FILE, "utf8");
  fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
  fs.writeFileSync(FIXTURE, html);

  const rows = parseCards(html);
  fs.writeFileSync(SOURCES, `${JSON.stringify(rows, null, 2)}\n`);
  console.log(`解析 ${rows.length} 条 → ${SOURCES}`);

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  const started = Date.now();
  const results = await pool(rows, downloadOne, CONCURRENCY);
  let ok = 0;
  let skipped = 0;
  let fail = 0;
  const fileNames = {};
  results.forEach((r, j) => {
    if (r?.ok) {
      ok++;
      if (r.skipped) skipped++;
      fileNames[rows[j].trackId] = r.fileName;
    } else {
      fail++;
      console.warn(`失败 ${rows[j].trackId}: ${r?.error}`);
    }
  });
  const sec = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`下载完成：ok=${ok} skipped=${skipped} fail=${fail} (${sec}s)`);

  const items = rows
    .filter((r) => fileNames[r.trackId])
    .map((r, i) => ({
      id: `${PRESET}-${r.trackId}`,
      trackId: r.trackId,
      label: `${LABEL} ${i + 1}`,
      categoryId: CATEGORY,
      presetId: PRESET,
      width: WIDTH,
      height: HEIGHT,
      thumbSrc: `/image-editor/${REL_DIR}/${fileNames[r.trackId]}`.replace(/\\/g, "/"),
    }));

  writeCatalog(items);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});