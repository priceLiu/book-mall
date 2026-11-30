import { ecomMediaFetchUrl } from "@/lib/ecom-media-download";

/** 与 `scripts/sync-image-editor-emoji-stickers-from-public.mjs` 上传路径一致 */
export const IMAGE_EDITOR_STICKER_OSS_PREFIX =
  "https://tool-mall.oss-cn-guangzhou.aliyuncs.com/ecom/image-editor/stickers";

/**
 * 将目录中的 `/image-editor/stickers/...` 解析为可加载 URL（默认走本站 OSS + 同域代理）。
 * 默认走 OSS；仅当 `NEXT_PUBLIC_IMAGE_EDITOR_STICKER_BASE` 设为 `/image-editor/stickers` 等本地路径时用 public。
 */
export function imageEditorStickerSrc(catalogPath: string): string {
  const trimmed = catalogPath.trim();
  if (!trimmed) return trimmed;

  const stickerPrefix = "/image-editor/stickers/";
  const envBase = process.env.NEXT_PUBLIC_IMAGE_EDITOR_STICKER_BASE?.trim().replace(/\/$/, "");

  if (trimmed.startsWith(stickerPrefix)) {
    const rel = trimmed.slice(stickerPrefix.length);
    if (envBase?.startsWith("/")) {
      return `${envBase}/${rel}`;
    }
    const ossBase = (envBase || IMAGE_EDITOR_STICKER_OSS_PREFIX).replace(/\/$/, "");
    return ecomMediaFetchUrl(`${ossBase}/${rel}`);
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return ecomMediaFetchUrl(trimmed);
  }

  return trimmed;
}