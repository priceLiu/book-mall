import { ecomMediaFetchUrl } from "@/lib/ecom-media-download";

function loadViaElement(src: string, cors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片加载失败"));
    img.src = src;
  });
}

/** 海报 / 合并 / 裁切用；OSS 走同域代理，避免匿名 CORS 失败 */
export async function loadImageEditorImage(src: string): Promise<HTMLImageElement> {
  const trimmed = src.trim();
  if (!trimmed) throw new Error("图片加载失败");
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return loadViaElement(trimmed, true);
  }
  try {
    const res = await fetch(ecomMediaFetchUrl(trimmed), { credentials: "include" });
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    try {
      return await loadViaElement(blobUrl, true);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  } catch {
    return loadViaElement(ecomMediaFetchUrl(trimmed), true).catch(() =>
      loadViaElement(trimmed, false),
    );
  }
}