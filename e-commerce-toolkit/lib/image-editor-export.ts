import html2canvas from "html2canvas";

import { flattenImageEditorTextLayers } from "@/lib/image-editor-flatten-text";
import { loadImageEditorImage } from "@/lib/image-editor-load-image";
import { encodeImageEditorPsd, type PsdRgbaLayerPlacement } from "@/lib/image-editor-psd";
import { buildImageEditorLayerPanelRows } from "@/lib/image-editor-layer-panel-rows";
import type { ImageEditorTextDocument } from "@/lib/image-editor-text";
import { IMAGE_EDITOR_TEXT_PLACEHOLDER } from "@/lib/image-editor-text";

export type ImageEditorExportFormat = "jpg" | "png" | "psd";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.click();
  URL.revokeObjectURL(url);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(",");
  const mime = head?.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
  const bin = atob(body ?? "");
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) buf[i] = bin.charCodeAt(i);
  return new Blob([buf], { type: mime });
}

async function captureLayerFrame(
  layerId: string,
  exportW: number,
  exportH: number,
): Promise<Uint8ClampedArray | null> {
  const content = document.querySelector<HTMLElement>("[data-text-content]");
  const frame = document.querySelector<HTMLElement>(`[data-layer-id="${CSS.escape(layerId)}"]`);
  if (!content || !frame) return null;
  const contentRect = content.getBoundingClientRect();
  const scaleX = exportW / Math.max(1, contentRect.width);
  const scaleY = exportH / Math.max(1, contentRect.height);

  const canvas = document.createElement("canvas");
  canvas.width = exportW;
  canvas.height = exportH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-12000px;top:0;z-index:-1;pointer-events:none;";
  document.body.appendChild(holder);
  try {
    const rect = frame.getBoundingClientRect();
    const clone = frame.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("[data-text-chrome], [data-text-handle]").forEach((node) => node.remove());
    clone.classList.remove("ring-2", "ring-[#3d7eff]/85");
    clone.style.transform = "none";
    clone.style.position = "relative";
    clone.style.left = "0";
    clone.style.top = "0";
    const poster = frame.querySelector("img");
    if (poster instanceof HTMLImageElement) {
      const box = poster.getBoundingClientRect();
      const x = (box.left - contentRect.left) * scaleX;
      const y = (box.top - contentRect.top) * scaleY;
      const w = box.width * scaleX;
      const h = box.height * scaleY;
      const src = poster.currentSrc || poster.src;
      if (src) {
        try {
          const raster = await loadImageEditorImage(src);
          ctx.drawImage(raster, x, y, w, h);
          return ctx.getImageData(0, 0, exportW, exportH).data;
        } catch {
          if (poster.naturalWidth > 0) {
            ctx.drawImage(poster, x, y, w, h);
            return ctx.getImageData(0, 0, exportW, exportH).data;
          }
        }
      }
    }
    holder.replaceChildren(clone);
    const shot = await html2canvas(clone, {
      backgroundColor: null,
      scale: Math.max(2, scaleX, scaleY),
      useCORS: true,
      logging: false,
    });
    const x = (rect.left - contentRect.left) * scaleX;
    const y = (rect.top - contentRect.top) * scaleY;
    ctx.drawImage(shot, x, y, rect.width * scaleX, rect.height * scaleY);
    return ctx.getImageData(0, 0, exportW, exportH).data;
  } finally {
    holder.remove();
  }
}

async function rasterBaseLayer(imageUrl: string, exportW: number, exportH: number): Promise<Uint8ClampedArray> {
  const img = await loadImageEditorImage(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = exportW;
  canvas.height = exportH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, exportW, exportH);
  ctx.drawImage(img, 0, 0, exportW, exportH);
  return ctx.getImageData(0, 0, exportW, exportH).data;
}

function layerExportName(
  doc: ImageEditorTextDocument,
  layerId: string,
  index: number,
): string {
  const layer = doc.overlay.layers.find((l) => l.id === layerId);
  const text = layer?.text.trim();
  const label =
    text && text !== IMAGE_EDITOR_TEXT_PLACEHOLDER ? text.slice(0, 12) : `图层${index + 1}`;
  return label.replace(/[^\w\u4e00-\u9fff-]+/g, "_") || `layer_${index + 1}`;
}

export async function exportImageEditorFlatRaster(opts: {
  imageUrl: string;
  displayUrl: string | null;
  exportW: number;
  exportH: number;
  textDoc: ImageEditorTextDocument;
  format: "png" | "jpg";
}): Promise<string> {
  const src = opts.displayUrl ?? opts.imageUrl;
  if (!src) throw new Error("没有可导出的图片");
  const ids = opts.textDoc.overlay.layers.map((l) => l.id);
  const dataUrl =
    ids.length > 0
      ? await flattenImageEditorTextLayers(src, opts.exportW, opts.exportH, ids)
      : await (async () => {
          const img = await loadImageEditorImage(src);
          const canvas = document.createElement("canvas");
          canvas.width = opts.exportW;
          canvas.height = opts.exportH;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("无法创建画布");
          ctx.drawImage(img, 0, 0, opts.exportW, opts.exportH);
          return canvas.toDataURL(opts.format === "jpg" ? "image/jpeg" : "image/png", 0.92);
        })();
  if (opts.format === "jpg" && dataUrl.startsWith("data:image/png")) {
    const img = await loadImageEditorImage(dataUrl);
    const canvas = document.createElement("canvas");
    canvas.width = opts.exportW;
    canvas.height = opts.exportH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法创建画布");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, opts.exportW, opts.exportH);
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  }
  return dataUrl;
}

export async function exportImageEditorPsd(opts: {
  imageUrl: string;
  displayUrl: string | null;
  exportW: number;
  exportH: number;
  textDoc: ImageEditorTextDocument;
}): Promise<Uint8Array> {
  const src = opts.displayUrl ?? opts.imageUrl;
  if (!src) throw new Error("没有可导出的图片");
  const { exportW: w, exportH: h, textDoc } = opts;
  const rows = buildImageEditorLayerPanelRows(textDoc.overlay.layers, textDoc.extras, [], null);
  const placements: PsdRgbaLayerPlacement[] = [];

  if (textDoc.overlay.layers.length === 0) {
    const rgba = await rasterBaseLayer(src, w, h);
    placements.push({
      name: "背景",
      left: 0,
      top: 0,
      width: w,
      height: h,
      rgba,
    });
  } else {
    let index = 0;
    for (const row of rows) {
      const id = row.selectId;
      if (!id) continue;
      const rgba = await captureLayerFrame(id, w, h);
      if (!rgba) continue;
      placements.push({
        name: layerExportName(textDoc, id, index),
        left: 0,
        top: 0,
        width: w,
        height: h,
        rgba,
      });
      index += 1;
    }
    if (!placements.length) throw new Error("无法采集图层");
  }

  const flatPng = await exportImageEditorFlatRaster({ ...opts, format: "png" });
  const flatImg = await loadImageEditorImage(flatPng);
  const compositeCanvas = document.createElement("canvas");
  compositeCanvas.width = w;
  compositeCanvas.height = h;
  const cctx = compositeCanvas.getContext("2d");
  if (!cctx) throw new Error("无法合成预览");
  cctx.drawImage(flatImg, 0, 0, w, h);
  const merged = cctx.getImageData(0, 0, w, h).data;

  return encodeImageEditorPsd({
    docWidth: w,
    docHeight: h,
    layers: placements,
    mergedCompositeRgba: merged,
  });
}

export async function downloadImageEditorExport(opts: {
  imageUrl: string | null;
  displayUrl: string | null;
  exportW: number;
  exportH: number;
  textDoc: ImageEditorTextDocument;
  format: ImageEditorExportFormat;
  filenamePrefix?: string;
}): Promise<void> {
  if (!opts.imageUrl) throw new Error("没有可导出的图片");
  const prefix = opts.filenamePrefix ?? "ecom-edit";
  const base = `${prefix}-${opts.exportW}x${opts.exportH}`;
  if (opts.format === "psd") {
    const bytes = await exportImageEditorPsd({
      imageUrl: opts.imageUrl,
      displayUrl: opts.displayUrl,
      exportW: opts.exportW,
      exportH: opts.exportH,
      textDoc: opts.textDoc,
    });
    downloadBlob(
      new Blob([Uint8Array.from(bytes)], { type: "image/vnd.adobe.photoshop" }),
      `${base}.psd`,
    );
    return;
  }
  const dataUrl = await exportImageEditorFlatRaster({
    imageUrl: opts.imageUrl,
    displayUrl: opts.displayUrl,
    exportW: opts.exportW,
    exportH: opts.exportH,
    textDoc: opts.textDoc,
    format: opts.format,
  });
  const ext = opts.format === "jpg" ? "jpg" : "png";
  downloadBlob(dataUrlToBlob(dataUrl), `${base}.${ext}`);
}