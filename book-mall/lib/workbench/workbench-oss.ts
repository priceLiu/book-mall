/**
 * XXAI / workbench 成片与封面 · OSS 前缀 `workbench/{userId}/`
 */
import { randomBytes } from "crypto";

import {
  createOssClientFrom,
  ossUploadBuffer,
  readOssEnv,
  type OssEnvConfig,
} from "@/lib/oss-client";

const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

function publicUrl(cfg: OssEnvConfig, key: string): string {
  const base = process.env.OSS_PUBLIC_URL_BASE?.trim().replace(/\/$/, "");
  if (base) return `${base}/${key}`;
  return `https://${cfg.bucket}.${cfg.region}.aliyuncs.com/${key}`;
}

export function buildWorkbenchOssKey(
  userId: string,
  kind: "video" | "image",
  ext: string,
): string {
  const id = randomBytes(12).toString("hex");
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  return `workbench/${userId}/${kind}/${id}.${safeExt}`;
}

export async function uploadWorkbenchBuffer(args: {
  userId: string;
  kind: "video" | "image";
  buf: Buffer;
  contentType: string;
  ext: string;
}): Promise<string> {
  const max = args.kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (args.buf.length > max) {
    throw new Error(args.kind === "video" ? "视频超过 200MB" : "图片超过 30MB");
  }
  const cfgRaw = readOssEnv();
  if ("error" in cfgRaw) throw new Error(cfgRaw.error);
  const key = buildWorkbenchOssKey(args.userId, args.kind, args.ext);
  const client = await createOssClientFrom(cfgRaw, { timeoutMs: 120_000 });
  await ossUploadBuffer(client, {
    key,
    buf: args.buf,
    contentType: args.contentType,
    useMultipart: args.kind === "video",
    timeoutMs: 120_000,
  });
  return publicUrl(cfgRaw, key);
}

export { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES };