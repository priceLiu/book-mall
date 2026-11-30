import type { EcomCopyOverlayLayer } from "@private/ecom-copy-overlay";

import { IMAGE_EDITOR_POSTER_EM, knockOutPosterPiecePixelBackdrop } from "@/lib/image-editor-poster-pieces";
import type { ImageEditorTextLayerExtras } from "@/lib/image-editor-text";

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function posterOverlayLayerNormalizedBbox(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
  exportW: number,
  exportH: number,
): [number, number, number, number] {
  const ew = Math.max(1, exportW);
  const eh = Math.max(1, exportH);
  const wPx = extras?.posterWidthEm
    ? (layer.fontSize * extras.posterWidthEm) / IMAGE_EDITOR_POSTER_EM
    : Math.max(8, (layer.maxWidthNorm ?? 0.2) * ew);
  const hPx = extras?.posterHeightEm
    ? (layer.fontSize * extras.posterHeightEm) / IMAGE_EDITOR_POSTER_EM
    : Math.max(layer.fontSize, layer.fontSize * (extras?.lineHeight ? extras.lineHeight / 100 : 1.2));
  const x0 = clamp01(layer.nx);
  const y0 = clamp01(layer.ny);
  const x1 = clamp01(x0 + wPx / ew);
  const y1 = clamp01(y0 + hPx / eh);
  return [x0, y0, Math.max(x0 + 0.002, x1), Math.max(y0 + 0.002, y1)];
}

export function posterOverlayLayerAreaNorm(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
  exportW: number,
  exportH: number,
): number {
  const [x0, y0, x1, y1] = posterOverlayLayerNormalizedBbox(layer, extras, exportW, exportH);
  return (x1 - x0) * (y1 - y0);
}

export function posterOverlayLayerIsBackground(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
  exportW: number,
  exportH: number,
): boolean {
  if (extras?.decomposeRole === "background") return true;
  if (extras?.decomposeRole === "text" || extras?.decomposeRole === "block" || extras?.decomposeRole === "mark") {
    return false;
  }
  if (!extras?.sellingDecomposed && !extras?.sellingPosterId) return false;
  return posterOverlayLayerAreaNorm(layer, extras, exportW, exportH) > 0.42;
}

import { loadImageEditorImage } from "@/lib/image-editor-load-image";

/** 从整图按归一化 bbox 裁一块，供回写到 posterSrc */
export async function cropImageUrlNormalizedBbox(
  src: string,
  bbox: [number, number, number, number],
  imgW: number,
  imgH: number,
): Promise<string> {
  const img = await loadImageEditorImage(src);
  const w = img.naturalWidth || imgW;
  const h = img.naturalHeight || imgH;
  const [x0, y0, x1, y1] = bbox;
  const sx = Math.max(0, Math.min(w - 1, Math.round(x0 * w)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(y0 * h)));
  const sw = Math.max(1, Math.min(w - sx, Math.round((x1 - x0) * w)));
  const sh = Math.max(1, Math.min(h - sy, Math.round((y1 - y0) * h)));
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法裁切图层");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const bitmap = ctx.getImageData(0, 0, sw, sh);
  knockOutPosterPiecePixelBackdrop(sw, sh, bitmap.data);
  ctx.putImageData(bitmap, 0, 0);
  return canvas.toDataURL("image/png");
}

/** AI 改层结果若带实心白底，裁成叠层前去掉边缘连通白/透明。 */
export async function knockOutPosterPieceBackdropDataUrl(src: string): Promise<string> {
  const img = await loadImageEditorImage(src);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 2 || h < 2) return src.trim();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src.trim();
  ctx.drawImage(img, 0, 0);
  const bitmap = ctx.getImageData(0, 0, w, h);
  knockOutPosterPiecePixelBackdrop(w, h, bitmap.data);
  ctx.putImageData(bitmap, 0, 0);
  return canvas.toDataURL("image/png");
}