/**
 * 把 XXAI 安装包覆盖上传到公开 OSS。Book「下载工作台」始终指向同一地址。
 *
 *   cd book-mall
 *   pnpm exec dotenv -e .env.local -- tsx scripts/publish-xxai-desktop.ts --mac /path/XXAI-*-mac-arm64.dmg
 *   pnpm exec dotenv -e .env.local -- tsx scripts/publish-xxai-desktop.ts --win /path/XXAI-Setup-*-x64.exe
 */
import OSS from "ali-oss";

const KEYS = {
  mac: "desktop/xxai/XXAI-mac-arm64.dmg",
  win: "desktop/xxai/XXAI-Setup-x64.exe",
} as const;

async function upload(
  client: OSS,
  key: string,
  file: string,
  contentType: string,
) {
  await client.multipartUpload(key, file, {
    parallel: 3,
    partSize: 10 * 1024 * 1024,
    timeout: 600_000,
    mime: contentType,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": "attachment",
      "x-oss-object-acl": "public-read",
    },
  });
}

async function main() {
  const accessKeyId = process.env.OSS_ACCESS_KEY_ID?.trim();
  const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET?.trim();
  const bucket = process.env.OSS_BUCKET?.trim();
  const region = process.env.OSS_REGION?.trim() || "oss-cn-guangzhou";
  if (!accessKeyId || !accessKeySecret || !bucket) {
    throw new Error("OSS env missing");
  }
  const args = process.argv.slice(2);
  const macIdx = args.indexOf("--mac");
  const winIdx = args.indexOf("--win");
  const mac = macIdx >= 0 ? args[macIdx + 1] : undefined;
  const win = winIdx >= 0 ? args[winIdx + 1] : undefined;
  if (!mac && !win) {
    throw new Error("Usage: --mac <dmg> and/or --win <exe>");
  }
  const client = new OSS({
    accessKeyId,
    accessKeySecret,
    region,
    authorizationV4: true,
    bucket,
    secure: true,
    timeout: 600_000,
  });
  const base =
    process.env.OSS_PUBLIC_URL_BASE?.trim().replace(/\/$/, "") ||
    `https://${bucket}.${region}.aliyuncs.com`;
  if (mac) {
    await upload(client, KEYS.mac, mac, "application/octet-stream");
    console.log(`${base}/${KEYS.mac}`);
  }
  if (win) {
    await upload(client, KEYS.win, win, "application/octet-stream");
    console.log(`${base}/${KEYS.win}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
