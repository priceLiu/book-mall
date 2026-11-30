import { ecomMediaFetchUrl } from "@/lib/ecom-media-download";

/** 与 `scripts/sync-image-editor-poster-templates-from-public.mjs` 上传路径一致 */
export const IMAGE_EDITOR_POSTER_TEMPLATE_OSS_PREFIX =
  "https://tool-mall.oss-cn-guangzhou.aliyuncs.com/ecom/image-editor/poster-templates";

/**
 * 将 catalog 中的 `/image-editor/poster-templates/...` 解析为可加载 URL。
 * 默认走 OSS + 同域代理；仅当 `NEXT_PUBLIC_IMAGE_EDITOR_POSTER_TEMPLATE_BASE` 指向本地 public 时用静态路径。
 */
export function imageEditorPosterTemplateSrc(catalogPath: string): string {
  const trimmed = catalogPath.trim();
  if (!trimmed) return trimmed;

  const prefix = "/image-editor/poster-templates/";
  const envBase = process.env.NEXT_PUBLIC_IMAGE_EDITOR_POSTER_TEMPLATE_BASE?.trim().replace(/\/$/, "");

  if (trimmed.startsWith(prefix)) {
    const rel = trimmed.slice(prefix.length);
    if (envBase?.startsWith("/")) {
      return `${envBase}/${rel}`;
    }
    const ossBase = (envBase || IMAGE_EDITOR_POSTER_TEMPLATE_OSS_PREFIX).replace(/\/$/, "");
    return ecomMediaFetchUrl(`${ossBase}/${rel}`);
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return ecomMediaFetchUrl(trimmed);
  }

  return trimmed;
}