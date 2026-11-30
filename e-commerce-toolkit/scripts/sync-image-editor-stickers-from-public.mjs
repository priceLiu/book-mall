#!/usr/bin/env node
/**
 * 将 `public/image-editor/stickers/**` 上传到 OSS：`ecom/image-editor/stickers/...`
 * 与 catalog 中 `/image-editor/stickers/...` 及 `imageEditorStickerSrc` 解析一致。
 *
 *   cd e-commerce-toolkit && node scripts/sync-image-editor-stickers-from-public.mjs
 *   node scripts/sync-image-editor-stickers-from-public.mjs --force
 *   node scripts/sync-image-editor-stickers-from-public.mjs --dir emoji
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ECOM_ROOT = path.join(__dirname, "..");
const REPO_ROOT = path.join(ECOM_ROOT, "..");
const PUBLIC_ROOT = path.join(ECOM_ROOT, "public", "image-editor", "stickers");
const ENV_FILE = path.join(REPO_ROOT, "book-mall", ".env.local");
const OSS_KEY_PREFIX = "ecom/image-editor/stickers";

const require = createRequire(import.meta.url);
const OSS = require(path.join(REPO_ROOT, "book-mall/node_modules/ali-oss"));

function argDir() {
  const i = process.argv.indexOf("--dir");
  if (i < 0 || !process.argv[i + 1]) return null;
  return process.argv[i + 1].trim();
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`未找到 env：${filePath}`);
  }
  for (const line of fs.readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

function readOssEnv() {
  const accessKeyId = process.env.OSS_ACCESS_KEY_ID?.trim();
  const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET?.trim();
  const bucket = process.env.OSS_BUCKET?.trim();
  const region = process.env.OSS_REGION?.trim() || "oss-cn-guangzhou";
  const endpoint = process.env.OSS_ENDPOINT?.trim();
  if (!accessKeyId || !accessKeySecret || !bucket) {
    throw new Error("缺少 OSS_ACCESS_KEY_ID / OSS_ACCESS_KEY_SECRET / OSS_BUCKET（book-mall/.env.local）");
  }
  return { accessKeyId, accessKeySecret, bucket, region, endpoint };
}

function walkFiles(dir, base = dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...walkFiles(full, base));
    else if (/\.(png|jpe?g|webp|svg)$/i.test(name)) out.push(full);
  }
  return out;
}

async function objectExists(client, key) {
  try {
    await client.head(key);
    return true;
  } catch {
    return false;
  }
}

function contentType(file) {
  if (/\.svg$/i.test(file)) return "image/svg+xml";
  if (/\.png$/i.test(file)) return "image/png";
  if (/\.webp$/i.test(file)) return "image/webp";
  return "image/jpeg";
}

async function main() {
  const force = process.argv.includes("--force");
  const onlyDir = argDir();
  const scanRoot = onlyDir ? path.join(PUBLIC_ROOT, onlyDir) : PUBLIC_ROOT;
  if (!fs.existsSync(scanRoot)) {
    throw new Error(`目录不存在：${scanRoot}`);
  }
  const files = walkFiles(scanRoot);
  if (files.length === 0) throw new Error("无贴纸文件");

  loadEnvFile(ENV_FILE);
  const cfg = readOssEnv();
  const client = new OSS({
    accessKeyId: cfg.accessKeyId,
    accessKeySecret: cfg.accessKeySecret,
    bucket: cfg.bucket,
    region: cfg.region,
    ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}),
  });

  let uploaded = 0;
  let skipped = 0;
  let failed = 0;
  for (const file of files) {
    const rel = path.relative(PUBLIC_ROOT, file).split(path.sep).join("/");
    const key = `${OSS_KEY_PREFIX}/${rel}`;
    if (!force && (await objectExists(client, key))) {
      skipped++;
      continue;
    }
    try {
      const buf = fs.readFileSync(file);
      await client.put(key, buf, { headers: { "Content-Type": contentType(file) } });
      uploaded++;
      if (uploaded % 100 === 0) console.log(`已上传 ${uploaded}…`);
    } catch (e) {
      failed++;
      console.warn(`失败 ${rel}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`完成：上传 ${uploaded}，跳过 ${skipped}，失败 ${failed}，扫描 ${files.length} 文件`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});