export function isImageMediaUrl(url: string): boolean {
  return /\.(webp|jpe?g|png|gif|avif|bmp|svg)(\?|$)/i.test(url.trim());
}

export function isVideoMediaUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url.trim());
}

export function isAudioMediaUrl(url: string): boolean {
  return /\.(mp3|wav|m4a|aac|ogg|flac)(\?|$)/i.test(url.trim());
}

const QR_BUILTIN_OSS_BASE =
  "https://tool-mall.oss-cn-guangzhou.aliyuncs.com/quick-replica/builtin";

export function resolveQrBuiltinVideoGalleryUrlFromId(id: string | undefined): string | null {
  const trimmed = id?.trim() ?? "";
  const match = /^qr-video-gallery-(\d+)$/i.exec(trimmed);
  if (!match) return null;
  const pad = match[1].padStart(2, "0");
  return `${QR_BUILTIN_OSS_BASE}/qr-video-gallery-${pad}-video.mp4`;
}

function templateExpectsVideoOutput(input: {
  category?: string;
  output?: { mediaType?: "image" | "video" | "audio"; gatewayRequestLogId?: string };
  reference?: { model?: { role?: string } };
}): boolean {
  if (input.output?.mediaType === "video") return true;
  if (input.category === "video") return true;
  if (input.reference?.model?.role === "VIDEO") return true;
  if (input.output?.gatewayRequestLogId?.trim()) return true;
  return false;
}

/** 卡片悬停 / 全屏：优先 output 成片 */
export function resolveQrTemplateFullOutputVideoUrl(input: {
  id?: string;
  source?: "builtin" | "user" | "catalog";
  category?: string;
  output?: {
    mediaType?: "image" | "video" | "audio";
    url?: string;
    gatewayRequestLogId?: string;
  };
  thumbnailUrl?: string;
  reference?: {
    slots?: { referenceVideo?: { url?: string } };
    model?: { role?: string };
  };
}): string | null {
  const outputUrl = input.output?.url?.trim() ?? "";
  const refVideo = input.reference?.slots?.referenceVideo?.url?.trim() ?? "";
  const savedGeneratedWork =
    input.source === "user" && Boolean(input.output?.gatewayRequestLogId?.trim());

  if (outputUrl) {
    const mediaType = input.output?.mediaType;
    if (mediaType === "video" || isVideoMediaUrl(outputUrl)) {
      if (savedGeneratedWork && refVideo && outputUrl === refVideo) {
        return null;
      }
      return outputUrl;
    }
    if (mediaType !== "audio" && !isAudioMediaUrl(outputUrl) && !isImageMediaUrl(outputUrl)) {
      if (templateExpectsVideoOutput(input) && (!refVideo || outputUrl !== refVideo)) {
        return outputUrl;
      }
    }
    if (
      mediaType === "image" &&
      !isImageMediaUrl(outputUrl) &&
      templateExpectsVideoOutput(input) &&
      (!refVideo || outputUrl !== refVideo)
    ) {
      return outputUrl;
    }
  }

  if (savedGeneratedWork) {
    return null;
  }

  if (refVideo && isVideoMediaUrl(refVideo)) return refVideo;

  const fromId = resolveQrBuiltinVideoGalleryUrlFromId(input.id);
  if (fromId) return fromId;

  const thumb = input.thumbnailUrl?.trim() ?? "";
  if (thumb && isVideoMediaUrl(thumb)) return thumb;
  return null;
}

/** 视频卡片 poster：优先静态封面，避免用 mp4 当 img src */
export function resolveQrTemplateShowcasePosterUrl(input: {
  thumbnailUrl?: string;
  reference?: {
    slots?: {
      sceneImages?: Array<{ url?: string }>;
      targetImage?: { url?: string };
      characterRefs?: Array<{ url?: string }>;
    };
  };
}): string | undefined {
  const thumb = input.thumbnailUrl?.trim() ?? "";
  if (thumb && isImageMediaUrl(thumb)) return thumb;
  if (thumb && !isVideoMediaUrl(thumb)) return thumb;

  const slots = input.reference?.slots;
  const scene = slots?.sceneImages?.find((s) => s.url?.trim() && isImageMediaUrl(s.url));
  if (scene?.url?.trim()) return scene.url.trim();
  const target = slots?.targetImage?.url?.trim();
  if (target && isImageMediaUrl(target)) return target;
  const character = slots?.characterRefs?.find((s) => s.url?.trim() && isImageMediaUrl(s.url));
  if (character?.url?.trim()) return character.url.trim();
  return undefined;
}

export type QrPreviewMedia = {
  url: string;
  kind: "image" | "video";
  poster?: string;
};

export function resolveQrTemplatePreviewMedia(input: {
  thumbnailUrl?: string;
  mediaType?: "image" | "video" | "audio";
  outputUrl?: string | null;
  referenceVideoUrl?: string | null;
}): QrPreviewMedia | null {
  const thumb = input.thumbnailUrl?.trim() ?? "";
  const outputUrl = input.outputUrl?.trim() ?? "";
  const refVideo = input.referenceVideoUrl?.trim() ?? "";

  if (thumb && isImageMediaUrl(thumb)) {
    return { url: thumb, kind: "image" };
  }
  if (thumb && isVideoMediaUrl(thumb)) {
    return { url: thumb, kind: "video" };
  }
  if (outputUrl && isVideoMediaUrl(outputUrl)) {
    return { url: outputUrl, kind: "video", poster: thumb || undefined };
  }
  if (refVideo && isVideoMediaUrl(refVideo)) {
    return { url: refVideo, kind: "video", poster: thumb || undefined };
  }
  if (outputUrl && isImageMediaUrl(outputUrl)) {
    return { url: outputUrl, kind: "image" };
  }
  if (thumb) {
    return {
      url: thumb,
      kind: input.mediaType === "video" && isVideoMediaUrl(thumb) ? "video" : "image",
    };
  }
  return null;
}
