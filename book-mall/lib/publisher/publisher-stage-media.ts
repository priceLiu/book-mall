import { uploadCanvasUserBuffer } from "@/lib/canvas/canvas-oss";

function isManagedOssUrl(url: string): boolean {
  const base = process.env.OSS_PUBLIC_URL_BASE?.trim().replace(/\/$/, "");
  if (base && url.startsWith(`${base}/`)) return true;
  return /\.aliyuncs\.com\//.test(url);
}

function extFromContentType(ct: string, fallback: string): string {
  const base = ct.split(";")[0].trim().toLowerCase();
  if (base === "image/jpeg") return "jpg";
  if (base === "image/png") return "png";
  if (base === "image/webp") return "webp";
  if (base === "video/mp4") return "mp4";
  if (base === "video/quicktime") return "mov";
  return fallback;
}

async function rehostUrl(userId: string, url: string, kind: "image" | "video"): Promise<string> {
  const trimmed = url.trim();
  if (!trimmed) throw new Error("空 URL");
  if (isManagedOssUrl(trimmed)) return trimmed;

  const res = await fetch(trimmed, { redirect: "follow" });
  if (!res.ok) throw new Error(`拉取素材失败 (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const ct = res.headers.get("content-type") || (kind === "video" ? "video/mp4" : "image/jpeg");
  const ext = extFromContentType(ct, kind === "video" ? "mp4" : "jpg");
  return uploadCanvasUserBuffer({
    userId,
    buf,
    contentType: ct,
    ext,
    preferBucketUrl: true,
  });
}

export async function stagePublisherMediaUrls(args: {
  userId: string;
  imageUrls?: string[];
  videoUrl?: string | null;
}): Promise<{ images?: string[]; videoUrl?: string }> {
  const images: string[] = [];
  for (const u of args.imageUrls ?? []) {
    images.push(await rehostUrl(args.userId, u, "image"));
  }
  let videoUrl: string | undefined;
  if (args.videoUrl?.trim()) {
    videoUrl = await rehostUrl(args.userId, args.videoUrl.trim(), "video");
  }
  return {
    ...(images.length ? { images } : {}),
    ...(videoUrl ? { videoUrl } : {}),
  };
}