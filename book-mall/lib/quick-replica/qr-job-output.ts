import { dashscopeExtractTaskImageUrl } from "@/lib/gateway/dashscope-client";
import { extractKieResultUrl, type KieRecordResponse } from "@/lib/story/kie-client";

function firstHttpUrl(values: unknown): string | null {
  if (!Array.isArray(values)) return null;
  const first = values.find((u) => typeof u === "string" && /^https?:\/\//i.test(u.trim()));
  return typeof first === "string" ? first.trim() : null;
}

/** 从 GatewayRequestLog.resultSummary 解析媒体输出 URL（兼容多种终态结构） */
export function extractQrJobOutputUrl(resultSummary: unknown): {
  url: string;
  mediaType: "image" | "video" | "audio";
} | null {
  if (!resultSummary || typeof resultSummary !== "object") return null;
  const root = resultSummary as Record<string, unknown>;

  if (typeof root.audio_url === "string" && root.audio_url.trim()) {
    return { url: root.audio_url.trim(), mediaType: "audio" };
  }
  if (typeof root.demo_audio === "string" && root.demo_audio.trim()) {
    return { url: root.demo_audio.trim(), mediaType: "audio" };
  }
  if (typeof root.video_url === "string" && root.video_url.trim()) {
    return { url: root.video_url.trim(), mediaType: "video" };
  }
  const kieStyleUrl = firstHttpUrl(root.resultUrls);
  if (kieStyleUrl) {
    const mediaType =
      /\.(mp4|webm|mov|m4v)(\?|$)/i.test(kieStyleUrl) || /\/video\b|video\//i.test(kieStyleUrl)
        ? "video"
        : "image";
    return { url: kieStyleUrl, mediaType };
  }
  if (typeof root.image_url === "string" && root.image_url.trim()) {
    return { url: root.image_url.trim(), mediaType: "image" };
  }
  const imageUrls = firstHttpUrl(root.imageUrls) ?? firstHttpUrl(root.images);
  if (imageUrls) {
    return { url: imageUrls, mediaType: "image" };
  }
  const dashscopeImage = dashscopeExtractTaskImageUrl(root);
  if (dashscopeImage) {
    return { url: dashscopeImage, mediaType: "image" };
  }
  if (typeof root.url === "string" && root.url.trim()) {
    const url = root.url.trim();
    if (/\.(mp3|wav|m4a|aac|ogg|flac)(\?|$)/i.test(url)) {
      return { url, mediaType: "audio" };
    }
    if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) || /\/video\b|video\//i.test(url)) {
      return { url, mediaType: "video" };
    }
    if (/\.(webp|jpe?g|png|gif|avif|bmp|svg)(\?|$)/i.test(url)) {
      return { url, mediaType: "image" };
    }
    return { url, mediaType: "video" };
  }

  const kieUrl = extractKieResultUrl(root as KieRecordResponse);
  if (kieUrl) {
    const mediaType =
      kieUrl.includes(".mp4") || kieUrl.includes(".webm") || kieUrl.includes("video")
        ? "video"
        : "image";
    return { url: kieUrl, mediaType };
  }

  const data = root.data;
  if (data && typeof data === "object") {
    const nested = extractQrJobOutputUrl(data);
    if (nested) return nested;
    const dataKie = extractKieResultUrl(data as KieRecordResponse);
    if (dataKie) {
      return {
        url: dataKie,
        mediaType:
          dataKie.includes(".mp4") || dataKie.includes(".webm") ? "video" : "image",
      };
    }
  }

  const output = root.output;
  if (output && typeof output === "object") {
    const nested = extractQrJobOutputUrl(output);
    if (nested) return nested;
  }

  return null;
}
