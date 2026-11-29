/** 生成纯色画布 PNG data URL，用于海报空白开板 */
const MAX_CANVAS_EDGE = 16384;

export function clampPosterCanvasDimension(n: number): number {
  return Math.max(1, Math.min(MAX_CANVAS_EDGE, Math.round(n)));
}

export function createSolidCanvasDataUrl(width: number, height: number, fill = "#ffffff"): string {
  const w = clampPosterCanvasDimension(width);
  const h = clampPosterCanvasDimension(height);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  return canvas.toDataURL("image/png");
}

/** 将位图按 contain 完整落在目标画布（白底），用于套用海报模板，避免 cover 裁切 */
export function fitImageContainToCanvasDataUrl(
  img: HTMLImageElement,
  width: number,
  height: number,
  mime: "image/png" | "image/jpeg" = "image/jpeg",
): string {
  const w = clampPosterCanvasDimension(width);
  const h = clampPosterCanvasDimension(height);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  const quality = mime === "image/jpeg" ? 0.92 : undefined;
  return canvas.toDataURL(mime, quality);
}

/** 将位图按 cover 铺满目标画布（海报中栏底图，与分层 0~1 坐标对齐） */
export function fitImageCoverToCanvasDataUrl(
  img: HTMLImageElement,
  width: number,
  height: number,
  mime: "image/png" | "image/jpeg" = "image/jpeg",
): string {
  const w = clampPosterCanvasDimension(width);
  const h = clampPosterCanvasDimension(height);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, dx, dy, dw, dh);
  const quality = mime === "image/jpeg" ? 0.92 : undefined;
  return canvas.toDataURL(mime, quality);
}