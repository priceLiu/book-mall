#!/usr/bin/env node
/**
 * 将 `public/image-editor/poster-templates/**` 上传到 OSS。
 *
 *   cd e-commerce-toolkit && node scripts/sync-image-editor-poster-templates-from-public.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ECOM_ROOT = path.join(__dirname, "..");
const REPO_ROOT = path.join(ECOM_ROOT, "..");
const PUBLIC_ROOT = path.join(ECOM_ROOT, "public", "image-editor", "poster-templates");
const ENV_FILE = path.join(REPO_ROOT, "book-mall", ".env.local");
const OSS_KEY_PREFIX = "ecom/image-editor/poster-templates";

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

function walkFiles(dir, base = dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...walkFiles(full, base));
    else if (/\.(png|jpe?g|webp)$/i.test(name)) out.push(full);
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
  if (/\.png$/i.test(file)) return "image/png";
  if (/\.webp$/i.test(file)) return "image/webp";
  return "image/jpeg";
}

async function main() {
  const force = process.argv.includes("--force");
  const onlyIdx = process.argv.indexOf("--only");
  const onlyRel = onlyIdx >= 0 ? process.argv[onlyIdx + 1]?.trim() : "";
  const scanRoot = onlyRel ? path.join(PUBLIC_ROOT, onlyRel) : PUBLIC_ROOT;
  if (!fs.existsSync(scanRoot)) {
    throw new Error(`目录不存在：${scanRoot}`);
  }
  const files = walkFiles(scanRoot);
  if (files.length === 0) throw new Error("无图片文件");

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
  for (const file of files) {
    const rel = path.relative(PUBLIC_ROOT, file).split(path.sep).join("/");
    const key = `${OSS_KEY_PREFIX}/${rel}`;
    if (!force && (await objectExists(client, key))) {
      skipped++;
      continue;
    }
    const buf = fs.readFileSync(file);
    await client.put(key, buf, { headers: { "Content-Type": contentType(file) } });
    uploaded++;
    if (uploaded % 50 === 0) console.log(`已上传 ${uploaded}…`);
  }
  console.log(`完成：上传 ${uploaded}，跳过 ${skipped}，共 ${files.length} 文件`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});