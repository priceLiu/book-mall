import type { EcomCopyOverlayLayer } from "@private/ecom-copy-overlay";

import { loadImageEditorImage } from "@/lib/image-editor-load-image";
import {
  posterLayerEditableCopy,
  type ImageEditorTextDocument,
  type ImageEditorTextLayerExtras,
} from "@/lib/image-editor-text";

export type PosterTextPaint = {
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowBlur?: number;
  fontFamily: "heiti" | "songti";
};

const paintCache = new Map<string, Promise<PosterTextPaint>>();

/** 从文字切图里取填充、描边和阴影，供本地重画。同一张图只取样一次。 */
export function samplePosterTextStyle(src: string): Promise<PosterTextPaint> {
  const cached = paintCache.get(src);
  if (cached) return cached;
  const pending = samplePosterTextStyleOnce(src).catch((error) => {
    paintCache.delete(src);
    throw error;
  });
  paintCache.set(src, pending);
  return pending;
}

async function samplePosterTextStyleOnce(src: string): Promise<PosterTextPaint> {
  const fallback: PosterTextPaint = { color: "#111111", fontFamily: "heiti" };
  const img = await loadImageEditorImage(src);
  const width = Math.min(180, Math.max(1, img.naturalWidth));
  const height = Math.max(1, Math.round(img.naturalHeight * (width / Math.max(1, img.naturalWidth))));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fallback;
  ctx.drawImage(img, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const count = width * height;
  const opaque = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    if (pixels[i * 4 + 3] >= 48) opaque[i] = 1;
  }
  type Bucket = { r: number; g: number; b: number; n: number; edge: number };
  const buckets = new Map<string, Bucket>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      if (!opaque[i]) continue;
      const offset = i * 4;
      const r = pixels[offset] ?? 0;
      const g = pixels[offset + 1] ?? 0;
      const b = pixels[offset + 2] ?? 0;
      const key = `${r >> 4},${g >> 4},${b >> 4}`;
      const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0, edge: 0 };
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      bucket.n += 1;
      if (isEdgePixel(opaque, width, height, x, y)) bucket.edge += 1;
      buckets.set(key, bucket);
    }
  }
  const list = [...buckets.values()].filter((item) => item.n > 10).sort((a, b) => b.n - a.n);
  if (!list.length) return fallback;
  const fill = [...list].sort((a, b) => b.n - b.edge - (a.n - a.edge))[0] ?? list[0];
  if (!fill) return fallback;
  const stroke = list.find(
    (item) => item !== fill && item.edge / item.n > 0.32 && bucketDistance(item, fill) > 48,
  );
  const shadow = list.find((item) => {
    if (item === fill || item === stroke) return false;
    return luminance(item) < 70 && item.n > fill.n * 0.06;
  });
  const paint: PosterTextPaint = { color: bucketHex(fill), fontFamily: "heiti" };
  if (stroke) {
    paint.strokeColor = bucketHex(stroke);
    const ratio = stroke.n / (fill.n + stroke.n);
    paint.strokeWidth = ratio > 0.42 ? 8 : ratio > 0.22 ? 5 : 3;
  }
  if (shadow) {
    paint.shadowColor = bucketHex(shadow);
    paint.shadowOffsetX = 3;
    paint.shadowOffsetY = 4;
    paint.shadowBlur = 0;
  }
  return paint;
}

function isEdgePixel(opaque: Uint8Array, width: number, height: number, x: number, y: number): boolean {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= width || yy >= height || !opaque[yy * width + xx]) return true;
  }
  return false;
}

function bucketHex(bucket: { r: number; g: number; b: number; n: number }): string {
  const n = Math.max(1, bucket.n);
  return rgbHex(Math.round(bucket.r / n), Math.round(bucket.g / n), Math.round(bucket.b / n));
}

function rgbHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(bucket: { r: number; g: number; b: number; n: number }): number {
  const n = Math.max(1, bucket.n);
  return (0.299 * bucket.r + 0.587 * bucket.g + 0.114 * bucket.b) / n;
}

function bucketDistance(
  a: { r: number; g: number; b: number; n: number },
  b: { r: number; g: number; b: number; n: number },
): number {
  const an = Math.max(1, a.n);
  const bn = Math.max(1, b.n);
  return Math.hypot(a.r / an - b.r / bn, a.g / an - b.g / bn, a.b / an - b.b / bn);
}

/** 丢掉切图，用取样到的颜色把这段字画成文字层。位置和字框保持不变。 */
export function promotePosterTextLayer(
  doc: ImageEditorTextDocument,
  id: string,
  paint: PosterTextPaint,
  text: string,
): ImageEditorTextDocument | null {
  const layer = doc.overlay.layers.find((item) => item.id === id);
  const extras = doc.extras[id];
  const copy = text.trim();
  if (!layer || !extras?.posterSrc || !copy) return null;
  const boxW = Math.max(8, layer.fontSize * (extras.posterWidthEm ?? 1));
  const boxH = Math.max(8, layer.fontSize * (extras.posterHeightEm ?? 1));
  const vertical = boxH > boxW * 1.15;
  const chars = Math.max(1, Array.from(copy).length);
  const fontSize = vertical
    ? Math.max(12, Math.round((boxH / chars) * 0.92))
    : Math.max(12, Math.round(Math.min(boxH * 0.86, (boxW / chars) * 1.15)));
  const exportW = Math.max(1, doc.overlay.exportWidthPx);
  const nextLayer: EcomCopyOverlayLayer = {
    ...layer,
    text: copy,
    fontSize,
    fontWeight: "bold",
    fontFamily: paint.fontFamily,
    color: paint.color,
    textAlign: "center",
    writingMode: vertical ? "vertical" : "horizontal",
    layoutBoxWidthPx: Math.round(boxW),
    nx: layer.nx + boxW / 2 / exportW,
    strokeWidth: paint.strokeWidth ?? 0,
    strokeColor: paint.strokeColor,
    shadowColor: paint.shadowColor,
    shadowOffsetX: paint.shadowOffsetX ?? 0,
    shadowOffsetY: paint.shadowOffsetY ?? 0,
    shadowBlur: paint.shadowBlur ?? 0,
    shadowOpacity: paint.shadowColor ? 1 : 0,
  };
  const nextExtras: ImageEditorTextLayerExtras = {
    ...extras,
    layout: vertical ? "v-top" : "h-center",
    align: "center",
    decomposeRole: "text",
    decomposeText: copy,
  };
  delete nextExtras.posterSrc;
  delete nextExtras.posterWidthEm;
  delete nextExtras.posterHeightEm;
  return {
    ...doc,
    overlay: {
      ...doc.overlay,
      layers: doc.overlay.layers.map((item) => (item.id === id ? nextLayer : item)),
    },
    extras: { ...doc.extras, [id]: nextExtras },
  };
}

const LAYER_EDIT_KEYS = [
  "fontFamily",
  "fontWeight",
  "color",
  "textAlign",
  "strokeWidth",
  "strokeColor",
  "shadowBlur",
  "shadowColor",
  "shadowOffsetX",
  "shadowOffsetY",
  "shadowOpacity",
  "glowBlur",
  "glowColor",
  "glowOpacity",
] as const satisfies readonly (keyof EcomCopyOverlayLayer)[];

const EXTRA_EDIT_KEYS = [
  "italic",
  "underline",
  "strike",
  "letterSpacing",
  "lineHeight",
  "effectId",
  "flowerId",
  "warpId",
  "highlightId",
  "highlightColor",
  "align",
  "fillOpacity",
  "strokeOpacity",
  "strokeHidden",
  "shadowHidden",
  "glowHidden",
  "shadowAngle",
  "shadowDistance",
] as const satisfies readonly (keyof ImageEditorTextLayerExtras)[];

/** 把用户在右栏改过的字体和特效盖到刚还原的文字层上，不再带回切图。 */
export function applyPosterTextUserEdits(
  promoted: ImageEditorTextDocument,
  before: ImageEditorTextDocument,
  edited: ImageEditorTextDocument,
  id: string,
): ImageEditorTextDocument {
  const prevLayer = before.overlay.layers.find((item) => item.id === id);
  const nextLayer = edited.overlay.layers.find((item) => item.id === id);
  const baseLayer = promoted.overlay.layers.find((item) => item.id === id);
  if (!prevLayer || !nextLayer || !baseLayer) return promoted;
  const layerPatch: Partial<EcomCopyOverlayLayer> = {};
  for (const key of LAYER_EDIT_KEYS) {
    if (prevLayer[key] !== nextLayer[key]) layerPatch[key] = nextLayer[key] as never;
  }
  if (prevLayer.fontSize !== nextLayer.fontSize && prevLayer.fontSize > 0) {
    layerPatch.fontSize = Math.max(8, Math.round(baseLayer.fontSize * (nextLayer.fontSize / prevLayer.fontSize)));
  }
  const prevExtras = before.extras[id] ?? {};
  const nextExtras = edited.extras[id] ?? {};
  const extraPatch: Partial<ImageEditorTextLayerExtras> = {};
  for (const key of EXTRA_EDIT_KEYS) {
    if (prevExtras[key] !== nextExtras[key]) extraPatch[key] = nextExtras[key] as never;
  }
  return {
    ...promoted,
    overlay: {
      ...promoted.overlay,
      layers: promoted.overlay.layers.map((item) => (item.id === id ? { ...item, ...layerPatch } : item)),
    },
    extras: {
      ...promoted.extras,
      [id]: { ...promoted.extras[id], ...extraPatch },
    },
  };
}

export function posterTextCopyForPromote(extras: ImageEditorTextLayerExtras | undefined, layerText: string): string {
  return posterLayerEditableCopy(extras) || layerText.replace(/\u00a0/g, "").trim();
}
