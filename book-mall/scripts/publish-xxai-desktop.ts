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
  macUpdate: "desktop/xxai/mac-update.json",
  winUpdate: "desktop/xxai/windows-update.json",
  upgrade: "desktop/xxai/upgrade.json",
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
  const macUpdateIdx = args.indexOf("--mac-update");
  const winUpdateIdx = args.indexOf("--windows-update");
  const upgradeIdx = args.indexOf("--upgrade");
  const mac = macIdx >= 0 ? args[macIdx + 1] : undefined;
  const win = winIdx >= 0 ? args[winIdx + 1] : undefined;
  const macUpdate = macUpdateIdx >= 0 ? args[macUpdateIdx + 1] : undefined;
  const winUpdate = winUpdateIdx >= 0 ? args[winUpdateIdx + 1] : undefined;
  const upgrade = upgradeIdx >= 0 ? args[upgradeIdx + 1] : undefined;
  if (!mac && !win && !macUpdate && !winUpdate && !upgrade) {
    throw new Error("Usage: --mac <dmg> and/or --win <exe> and/or --mac-update <json> --windows-update <json> --upgrade <json>");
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
  if (macUpdate) {
    await upload(client, KEYS.macUpdate, macUpdate, "application/json");
    console.log(`${base}/${KEYS.macUpdate}`);
  }
  if (winUpdate) {
    await upload(client, KEYS.winUpdate, winUpdate, "application/json");
    console.log(`${base}/${KEYS.winUpdate}`);
  }
  if (upgrade) {
    await upload(client, KEYS.upgrade, upgrade, "application/json");
    console.log(`${base}/${KEYS.upgrade}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
