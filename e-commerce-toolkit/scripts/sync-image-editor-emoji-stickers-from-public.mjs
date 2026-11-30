#!/usr/bin/env node
/**
 * 将 `public/image-editor/stickers/emoji/*.png` 上传到 OSS：`ecom/image-editor/stickers/emoji/{trackId}.png`
 *
 * @deprecated 请用 sync-image-editor-stickers-from-public.mjs --dir emoji
 *   cd e-commerce-toolkit && node scripts/sync-image-editor-stickers-from-public.mjs --dir emoji
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ECOM_ROOT = path.join(__dirname, "..");
const REPO_ROOT = path.join(ECOM_ROOT, "..");
const PUBLIC_DIR = path.join(ECOM_ROOT, "public", "image-editor", "stickers", "emoji");
const ENV_FILE = path.join(REPO_ROOT, "book-mall", ".env.local");
const OSS_KEY_PREFIX = "ecom/image-editor/stickers/emoji";

const require = createRequire(import.meta.url);
const OSS = require(path.join(REPO_ROOT, "book-mall/node_modules/ali-oss"));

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

async function objectExists(client, key) {
  try {
    await client.head(key);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const force = process.argv.includes("--force");
  if (!fs.existsSync(PUBLIC_DIR)) {
    throw new Error(`目录不存在：${PUBLIC_DIR}，请先 download-image-editor-emoji-stickers.mjs`);
  }
  const files = fs.readdirSync(PUBLIC_DIR).filter((f) => f.endsWith(".png"));
  if (files.length === 0) throw new Error("无 png 文件");

  loadEnvFile(ENV_FILE);
  const cfg = readOssEnv();
  const client = new OSS({
    accessKeyId: cfg.accessKeyId,
    accessKeySecret: cfg.accessKeySecret,
    bucket: cfg.bucket,
    region: cfg.region,
    ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}),
  });

  for (const file of files) {
    const key = `${OSS_KEY_PREFIX}/${file}`;
    if (!force && (await objectExists(client, key))) {
      console.log(`跳过（已存在） ${key}`);
      continue;
    }
    const buf = fs.readFileSync(path.join(PUBLIC_DIR, file));
    await client.put(key, buf, { headers: { "Content-Type": "image/png" } });
    console.log(`已上传 ${key} (${buf.length} bytes)`);
  }
  console.log("完成");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});