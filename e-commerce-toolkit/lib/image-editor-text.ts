import {
  addOverlayTextLayer,
  ECOM_COPY_FONT_PRESETS,
  ECOM_COPY_OVERLAY_VERSION,
  newOverlayLayerId,
  normalizeCopyFontPresetId,
  patchOverlayLayerText,
  type EcomCopyOverlay,
  type EcomCopyOverlayLayer,
} from "@private/ecom-copy-overlay";

import { IMAGE_EDITOR_POSTER_EM } from "@/lib/image-editor-poster-pieces";

export const IMAGE_EDITOR_TEXT_PLACEHOLDER = "双击编辑文字";

export type ImageEditorTextQuickKind = "title" | "subtitle" | "body";

export type ImageEditorTextLayerExtras = {
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  lineHeight?: number;
  letterSpacing?: number;
  opacity?: number;
  rotateDeg?: number;
  /** 排版：横排左/中/右，竖排上/中/下。只决定文字框锚点，不改框内对齐 */
  layout?: ImageEditorTextLayout;
  /** 框内对齐。justify 为分散对齐，文字铺满边框宽度 */
  align?: "left" | "center" | "right" | "justify";
  flipH?: boolean;
  flipV?: boolean;
  /** 文字特效预设 id；空或 none 表示无花字 */
  effectId?: string;
  /** 填充透明度 0–100 */
  fillOpacity?: number;
  /** 描边透明度 0–100 */
  strokeOpacity?: number;
  strokeHidden?: boolean;
  /** 多条描边。多于 1 条时以此为准，最多 3 条；单条仍写在图层 strokeWidth 上 */
  strokes?: ImageEditorTextStroke[];
  /** 投影方向，0 向右，-90 向下 */
  shadowAngle?: number;
  /** 投影距离，成图像素 */
  shadowDistance?: number;
  shadowHidden?: boolean;
  glowHidden?: boolean;
  bgHidden?: boolean;
  /** 划重点样式；none 或空表示无 */
  highlightId?: string;
  highlightColor?: string;
  /** 文字变形路径 */
  warpId?: string;
  /** AI 花字样式 */
  flowerId?: string;
  /** 左栏文字模板。卖点清单等用专门排版，不走普通填充 */
  templateId?: string;
  /** 同一组卖点行。取消组合后仍保留，用来再合并 */
  groupId?: string;
  /** false 表示已拆成独立行 */
  grouped?: boolean;
  /** 行首勾、色块、编号 */
  mark?: "vip" | "checks" | "num" | "dot" | "star" | "line";
  /** 行首标记的颜色 */
  markColor?: string;
  /** 商品卖点贴纸编号。取消组合时按这个编号查库 */
  sellingPosterId?: string;
  /** 这一组已经用入库的拆层换过，再取消组合不再调模型 */
  sellingDecomposed?: boolean;
  /** 整张贴纸左上角，相对成片。拆层按原图比例铺回这个位置 */
  posterPlaceNx?: number;
  posterPlaceNy?: number;
  /** 卖点贴纸图，本地路径或拆开后的一块 */
  posterSrc?: string;
  /** 素材图层类型（画布上添加的贴纸） */
  assetKind?: "sticker";
  /** 拆层铺回时的绘制顺序（大值在上） */
  decomposePaintIndex?: number;
  /** 拆层模型经归类后的类型。文字进文字属性，其余进图片属性 */
  decomposeRole?: "background" | "block" | "mark" | "text";
  /** 模型在拆层时声明的类型。右栏只认这个字段。 */
  decomposeKind?: "text" | "image" | "background";
  /** 拆层时模型给出的图层名 */
  decomposeName?: string;
  /** 拆层记下的正文。未双击前仍显示原图切图 */
  decomposeText?: string;
  /** 拆层不完整时垫在底层的整图（仅补洞，paintIndex 最小） */
  posterUnderlay?: boolean;
  /** 无切图 URL 时从整模板按 bbox 裁切显示（0~1 相对原图） */
  posterCropFromTemplate?: { x: number; y: number; w: number; h: number };
  /** 右栏小眼睛：隐藏后不参与绘制与合并。背景层不使用。 */
  layerHidden?: boolean;
  /** 这一块在成片上的宽度，单位 em。整张贴纸按 7.2em 还原，各块按原图比例 */
  posterWidthEm?: number;
  /** 勾选图的高度，单位 em。和宽度一起写死，避免图片没载入时框是错的 */
  posterHeightEm?: number;
  /** 勾 / 色块 / 装饰框宽高，单位 em */
  markW?: number;
  markH?: number;
  /** 装饰与文字拆成同一组的两层。decor 是可拉伸的形，label 是字 */
  role?: "decor" | "label";
  shapeKind?: string;
  shapeColor?: string;
  shapeBg?: string;
  /** 锁定后不可拖拽（素材图层） */
  locked?: boolean;
};

export type ImageEditorTextStroke = {
  width: number;
  color: string;
  /** 0–100 */
  opacity: number;
  hidden?: boolean;
};

export type ImageEditorTextLayout =
  | "h-left"
  | "h-center"
  | "h-right"
  | "v-top"
  | "v-center"
  | "v-bottom";

export function textLayoutSpec(layout: ImageEditorTextLayout): {
  writingMode: "horizontal" | "vertical";
  textAlign: "left" | "center" | "right";
  ax: number;
  ay: number;
} {
  switch (layout) {
    case "h-left":
      return { writingMode: "horizontal", textAlign: "left", ax: 0, ay: 0 };
    case "h-right":
      return { writingMode: "horizontal", textAlign: "right", ax: 1, ay: 0 };
    case "v-top":
      return { writingMode: "vertical", textAlign: "left", ax: 0.5, ay: 0 };
    case "v-center":
      return { writingMode: "vertical", textAlign: "center", ax: 0.5, ay: 0.5 };
    case "v-bottom":
      return { writingMode: "vertical", textAlign: "right", ax: 0.5, ay: 1 };
    default:
      return { writingMode: "horizontal", textAlign: "center", ax: 0.5, ay: 0 };
  }
}

export function resolveTextLayout(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
): ImageEditorTextLayout {
  if (extras?.layout) return extras.layout;
  if (layer.writingMode === "vertical") {
    if (layer.textAlign === "right") return "v-bottom";
    if (layer.textAlign === "center") return "v-center";
    return "v-top";
  }
  if (layer.textAlign === "left") return "h-left";
  if (layer.textAlign === "right") return "h-right";
  return "h-center";
}

export function estimateStickerBoxPx(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
): { w: number; h: number } {
  const posterWEm = extras?.posterWidthEm ?? IMAGE_EDITOR_POSTER_EM;
  const posterHEm = extras?.posterHeightEm ?? IMAGE_EDITOR_POSTER_EM;
  return {
    w: Math.max(8, Math.round(layer.fontSize * posterWEm)),
    h: Math.max(8, Math.round(layer.fontSize * posterHEm)),
  };
}

export type StickerCanvasAlign = "left" | "center" | "right" | "top" | "middle" | "bottom";

export function applyStickerCanvasAlign(
  doc: ImageEditorTextDocument,
  id: string,
  align: StickerCanvasAlign,
  exportW: number,
  exportH: number,
): ImageEditorTextDocument {
  const layer = doc.overlay.layers.find((l) => l.id === id);
  if (!layer) return doc;
  const extras = doc.extras[id];
  if (!extras?.posterSrc && !isImageEditorStickerAsset(extras)) return doc;
  const layout = textLayoutSpec(resolveTextLayout(layer, extras));
  const box = estimateStickerBoxPx(layer, extras);
  const w = Math.max(1, exportW);
  const h = Math.max(1, exportH);
  let nx = layer.nx;
  let ny = layer.ny;
  if (align === "left") nx = (layout.ax * box.w) / w;
  if (align === "center") nx = 0.5 + ((layout.ax - 0.5) * box.w) / w;
  if (align === "right") nx = 1 - ((1 - layout.ax) * box.w) / w;
  if (align === "top") ny = (layout.ay * box.h) / h;
  if (align === "middle") ny = 0.5 + ((layout.ay - 0.5) * box.h) / h;
  if (align === "bottom") ny = 1 - ((1 - layout.ay) * box.h) / h;
  nx = Math.max(0, Math.min(1, nx));
  ny = Math.max(0, Math.min(1, ny));
  return patchImageEditorTextLayer(doc, id, { nx, ny });
}

export function moveImageEditorLayer(
  doc: ImageEditorTextDocument,
  id: string,
  direction: "up" | "down" | "front" | "back",
): ImageEditorTextDocument {
  const layers = [...doc.overlay.layers];
  const idx = layers.findIndex((l) => l.id === id);
  if (idx < 0) return doc;
  const swap = (from: number, to: number) => {
    if (to < 0 || to >= layers.length) return;
    const [item] = layers.splice(from, 1);
    layers.splice(to, 0, item);
  };
  if (direction === "up") swap(idx, idx + 1);
  if (direction === "down") swap(idx, idx - 1);
  if (direction === "front") swap(idx, layers.length - 1);
  if (direction === "back") swap(idx, 0);
  return { ...doc, overlay: { ...doc.overlay, layers } };
}

function estimateTextBoxPx(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
  exportW: number,
): { w: number; h: number } {
  if (isImageEditorStickerAsset(extras)) {
    return estimateStickerBoxPx(layer, extras);
  }
  const lines = layer.text.split("\n");
  const longest = Math.max(1, ...lines.map((line) => line.length));
  const lineCount = Math.max(1, lines.length);
  const lh = (extras?.lineHeight ?? 120) / 100;
  const vertical = resolveTextLayout(layer, extras).startsWith("v-");
  if (vertical) {
    return {
      w: Math.max(8, layer.fontSize * lh * lineCount),
      h: Math.max(8, layer.fontSize * longest),
    };
  }
  const hugged = Math.max(8, layer.fontSize * longest);
  return {
    w: Math.min(
      Math.max(8, exportW),
      layer.layoutBoxWidthPx != null && layer.layoutBoxWidthPx > 0 ? layer.layoutBoxWidthPx : hugged,
    ),
    h: Math.max(8, layer.fontSize * lh * lineCount),
  };
}

export function applyImageEditorTextLayout(
  doc: ImageEditorTextDocument,
  id: string,
  layout: ImageEditorTextLayout,
  exportW: number,
  exportH: number,
): ImageEditorTextDocument {
  const layer = doc.overlay.layers.find((l) => l.id === id);
  if (!layer) return doc;
  const extras = doc.extras[id];
  const prev = textLayoutSpec(resolveTextLayout(layer, extras));
  const next = textLayoutSpec(layout);
  const box = estimateTextBoxPx(layer, extras, exportW);
  const orientationChanged = prev.writingMode !== next.writingMode;
  const nextBox = orientationChanged ? { w: box.h, h: box.w } : box;
  const visualLeft = layer.nx * exportW - prev.ax * box.w;
  const visualTop = layer.ny * exportH - prev.ay * box.h;
  const nx = Math.max(-1, Math.min(2, (visualLeft + next.ax * nextBox.w) / Math.max(1, exportW)));
  const ny = Math.max(-1, Math.min(2, (visualTop + next.ay * nextBox.h) / Math.max(1, exportH)));
  let nextDoc = patchImageEditorTextLayer(doc, id, {
    textAlign: next.textAlign,
    writingMode: next.writingMode,
    nx,
    ny,
    layoutBoxWidthPx: orientationChanged ? undefined : layer.layoutBoxWidthPx,
  });
  nextDoc = patchImageEditorTextExtras(nextDoc, id, { layout });
  return nextDoc;
}

export type ImageEditorTextDocument = {
  overlay: EcomCopyOverlay;
  extras: Record<string, ImageEditorTextLayerExtras>;
};

function titleFontSize(exportW: number, exportH: number): number {
  const base = Math.max(exportW, exportH);
  return Math.round(Math.max(24, Math.min(220, base * 0.096)));
}

function kindFontScale(kind: ImageEditorTextQuickKind): number {
  if (kind === "title") return 1;
  if (kind === "subtitle") return 0.58;
  return 0.36;
}

export function emptyImageEditorTextDocument(exportWidthPx: number): ImageEditorTextDocument {
  return {
    overlay: {
      version: ECOM_COPY_OVERLAY_VERSION,
      exportWidthPx: Math.max(320, exportWidthPx),
      layers: [],
    },
    extras: {},
  };
}

export function syncTextDocumentExportSize(
  doc: ImageEditorTextDocument,
  exportWidthPx: number,
): ImageEditorTextDocument {
  const w = Math.max(320, exportWidthPx);
  if (doc.overlay.exportWidthPx === w) return doc;
  return {
    ...doc,
    overlay: { ...doc.overlay, exportWidthPx: w },
  };
}

export function createQuickTextLayer(
  doc: ImageEditorTextDocument,
  kind: ImageEditorTextQuickKind,
  exportW: number,
  exportH: number,
): { doc: ImageEditorTextDocument; layerId: string } {
  const id = newOverlayLayerId(doc.overlay);
  const fontSize = Math.round(titleFontSize(exportW, exportH) * kindFontScale(kind));
  const layer: EcomCopyOverlayLayer = {
    id,
    text: IMAGE_EDITOR_TEXT_PLACEHOLDER,
    nx: 0.5,
    ny: kind === "title" ? 0.42 : kind === "subtitle" ? 0.52 : 0.62,
    fontSize,
    color: "#ffffff",
    fontWeight: kind === "body" ? "normal" : "bold",
    fontFamily: "yahei",
    textAlign: "center",
    maxWidthNorm: kind === "body" ? 0.78 : 0.88,
    maxHeightNorm: 0.55,
    writingMode: "horizontal",
  };
  return {
    doc: {
      overlay: { ...doc.overlay, layers: [...doc.overlay.layers, layer] },
      extras: doc.extras,
    },
    layerId: id,
  };
}

export function patchImageEditorTextLayer(
  doc: ImageEditorTextDocument,
  id: string,
  patch: Partial<EcomCopyOverlayLayer>,
): ImageEditorTextDocument {
  return {
    ...doc,
    overlay: {
      ...doc.overlay,
      layers: doc.overlay.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    },
  };
}

function withSeededPaintIndices(doc: ImageEditorTextDocument): ImageEditorTextDocument {
  let changed = false;
  const extras = { ...doc.extras };
  doc.overlay.layers.forEach((layer, index) => {
    const prev = extras[layer.id] ?? {};
    if (typeof prev.decomposePaintIndex === "number") return;
    extras[layer.id] = { ...prev, decomposePaintIndex: index };
    changed = true;
  });
  return changed ? { ...doc, extras } : doc;
}

function sortLayersByPaintIndex(doc: ImageEditorTextDocument): ImageEditorTextDocument {
  const layers = [...doc.overlay.layers].sort((a, b) => {
    const az = doc.extras[a.id]?.decomposePaintIndex ?? 0;
    const bz = doc.extras[b.id]?.decomposePaintIndex ?? 0;
    if (az !== bz) return az - bz;
    return doc.overlay.layers.indexOf(a) - doc.overlay.layers.indexOf(b);
  });
  return { ...doc, overlay: { ...doc.overlay, layers } };
}

function maxLayerPaintIndex(doc: ImageEditorTextDocument): number {
  let max = 0;
  for (const layer of doc.overlay.layers) {
    const z = doc.extras[layer.id]?.decomposePaintIndex;
    if (typeof z === "number") max = Math.max(max, z);
  }
  return max;
}

/** 将图层（及同组）叠到最前，便于海报拆层后仍能看见新加素材。 */
export function imageEditorLayerStackIds(doc: ImageEditorTextDocument, layerId: string): string[] {
  const groupId = doc.extras[layerId]?.groupId;
  if (!groupId) return [layerId];
  return doc.overlay.layers.filter((layer) => doc.extras[layer.id]?.groupId === groupId).map((layer) => layer.id);
}

export function bringImageEditorLayerToFront(doc: ImageEditorTextDocument, id: string): ImageEditorTextDocument {
  return setImageEditorLayerPaintIndex(doc, id, maxLayerPaintIndex(doc) + 1);
}

export function bringImageEditorLayersToFront(doc: ImageEditorTextDocument, ids: string[]): ImageEditorTextDocument {
  let next = doc;
  for (const id of ids) {
    if (next.overlay.layers.some((layer) => layer.id === id)) {
      next = bringImageEditorLayerToFront(next, id);
    }
  }
  return next;
}

/** 设置图层叠放顺序。数值越大越靠前。 */
export function setImageEditorLayerPaintIndex(
  doc: ImageEditorTextDocument,
  id: string,
  z: number,
): ImageEditorTextDocument {
  if (!doc.overlay.layers.some((layer) => layer.id === id)) return doc;
  const paint = Math.max(-999, Math.min(9999, Math.round(z)));
  if (!Number.isFinite(paint)) return doc;
  const seeded = withSeededPaintIndices(doc);
  const prev = seeded.extras[id] ?? {};
  return sortLayersByPaintIndex({
    ...seeded,
    extras: { ...seeded.extras, [id]: { ...prev, decomposePaintIndex: paint } },
  });
}

/** 按右栏从上到下的顺序重排。数组第一项在最前。 */
export function reorderImageEditorLayersByVisualOrder(
  doc: ImageEditorTextDocument,
  visualFrontToBackIds: string[],
): ImageEditorTextDocument {
  const seeded = withSeededPaintIndices(doc);
  const extras = { ...seeded.extras };
  const known = new Set(visualFrontToBackIds);
  const rest = seeded.overlay.layers.map((layer) => layer.id).filter((id) => !known.has(id));
  const ordered = [...visualFrontToBackIds.filter((id) => seeded.overlay.layers.some((layer) => layer.id === id)), ...rest];
  const n = ordered.length;
  ordered.forEach((id, index) => {
    extras[id] = { ...(extras[id] ?? {}), decomposePaintIndex: n - index };
  });
  return sortLayersByPaintIndex({ ...seeded, extras });
}

export function toggleImageEditorLayerHidden(
  doc: ImageEditorTextDocument,
  id: string,
): ImageEditorTextDocument {
  if (!doc.overlay.layers.some((layer) => layer.id === id)) return doc;
  const prev = doc.extras[id] ?? {};
  return {
    ...doc,
    extras: { ...doc.extras, [id]: { ...prev, layerHidden: !prev.layerHidden } },
  };
}

/** 与相邻层交换 z，direction 1 为上移一层（更靠前）。 */
export function nudgeImageEditorLayerPaintIndex(
  doc: ImageEditorTextDocument,
  id: string,
  direction: 1 | -1,
): ImageEditorTextDocument {
  const seeded = withSeededPaintIndices(doc);
  const sorted = [...seeded.overlay.layers].sort(
    (a, b) => (seeded.extras[a.id]?.decomposePaintIndex ?? 0) - (seeded.extras[b.id]?.decomposePaintIndex ?? 0),
  );
  const index = sorted.findIndex((layer) => layer.id === id);
  const neighbor = index + direction;
  if (index < 0 || neighbor < 0 || neighbor >= sorted.length) return seeded;
  const current = sorted[index]!;
  const other = sorted[neighbor]!;
  const currentZ = seeded.extras[current.id]?.decomposePaintIndex ?? index;
  const otherZ = seeded.extras[other.id]?.decomposePaintIndex ?? neighbor;
  const extras = { ...seeded.extras };
  if (currentZ === otherZ) {
    extras[current.id] = { ...(extras[current.id] ?? {}), decomposePaintIndex: otherZ + direction };
  } else {
    extras[current.id] = { ...(extras[current.id] ?? {}), decomposePaintIndex: otherZ };
    extras[other.id] = { ...(extras[other.id] ?? {}), decomposePaintIndex: currentZ };
  }
  return sortLayersByPaintIndex({ ...seeded, extras });
}

export function patchImageEditorTextExtras(
  doc: ImageEditorTextDocument,
  id: string,
  patch: Partial<ImageEditorTextLayerExtras>,
): ImageEditorTextDocument {
  const prev = doc.extras[id] ?? {};
  return {
    ...doc,
    extras: { ...doc.extras, [id]: { ...prev, ...patch } },
  };
}

export function isTextGrouped(extras: ImageEditorTextLayerExtras | undefined): boolean {
  return Boolean(extras?.groupId) && extras?.grouped !== false;
}

export function layersSharingGroup(
  layers: EcomCopyOverlayLayer[],
  extras: Record<string, ImageEditorTextLayerExtras>,
  groupId: string,
): EcomCopyOverlayLayer[] {
  return layers.filter((layer) => extras[layer.id]?.groupId === groupId);
}

export function groupTextLayers(doc: ImageEditorTextDocument, ids: string[]): ImageEditorTextDocument {
  const unique = [...new Set(ids)].filter((id) => doc.overlay.layers.some((layer) => layer.id === id));
  if (!unique.length) return doc;
  const groupId = `grp-${Math.random().toString(36).slice(2, 10)}`;
  const extras = { ...doc.extras };
  for (const id of unique) extras[id] = { ...(extras[id] ?? {}), groupId, grouped: true };
  return { ...doc, extras };
}

export function setTextLayersGrouped(
  doc: ImageEditorTextDocument,
  groupId: string,
  grouped: boolean,
): ImageEditorTextDocument {
  const extras = { ...doc.extras };
  for (const layer of doc.overlay.layers) {
    const prev = extras[layer.id];
    if (prev?.groupId !== groupId) continue;
    extras[layer.id] = { ...prev, grouped };
  }
  return { ...doc, extras };
}

export function removeImageEditorTextLayer(doc: ImageEditorTextDocument, id: string): ImageEditorTextDocument {
  const { [id]: _, ...rest } = doc.extras;
  return {
    overlay: {
      ...doc.overlay,
      layers: doc.overlay.layers.filter((l) => l.id !== id),
    },
    extras: rest,
  };
}

export function duplicateImageEditorTextLayer(
  doc: ImageEditorTextDocument,
  id: string,
): { doc: ImageEditorTextDocument; layerId: string } {
  const src = doc.overlay.layers.find((l) => l.id === id);
  if (!src) return { doc, layerId: id };
  const { overlay: next, layerId } = addOverlayTextLayer(doc.overlay);
  const dup: EcomCopyOverlayLayer = {
    ...src,
    id: layerId,
    nx: Math.min(0.92, src.nx + 0.04),
    ny: Math.min(0.92, src.ny + 0.04),
    text: src.text,
  };
  return {
    doc: {
      overlay: {
        ...next,
        layers: next.layers.map((l) => (l.id === layerId ? dup : l)),
      },
      extras: { ...doc.extras, [layerId]: { ...(doc.extras[id] ?? {}) } },
    },
    layerId,
  };
}

export function removeImageEditorTextSelection(doc: ImageEditorTextDocument, id: string): ImageEditorTextDocument {
  const extras = doc.extras[id];
  const ids =
    isTextGrouped(extras) && extras?.groupId
      ? layersSharingGroup(doc.overlay.layers, doc.extras, extras.groupId).map((layer) => layer.id)
      : [id];
  return ids.reduce((next, layerId) => removeImageEditorTextLayer(next, layerId), doc);
}

export function duplicateImageEditorTextSelection(
  doc: ImageEditorTextDocument,
  id: string,
): { doc: ImageEditorTextDocument; layerId: string } {
  const extras = doc.extras[id];
  if (!isTextGrouped(extras) || !extras?.groupId) {
    const single = duplicateImageEditorTextLayer(doc, id);
    const copied = { ...(single.doc.extras[single.layerId] ?? {}) };
    delete copied.groupId;
    delete copied.grouped;
    return {
      doc: { ...single.doc, extras: { ...single.doc.extras, [single.layerId]: copied } },
      layerId: single.layerId,
    };
  }
  const members = layersSharingGroup(doc.overlay.layers, doc.extras, extras.groupId);
  const groupId = `grp-${Math.random().toString(36).slice(2, 10)}`;
  let next = doc;
  let first = id;
  members.forEach((layer, index) => {
    const copied = duplicateImageEditorTextLayer(next, layer.id);
    next = patchImageEditorTextExtras(copied.doc, copied.layerId, { groupId, grouped: true });
    if (index === 0) first = copied.layerId;
  });
  return { doc: next, layerId: first };
}

const TEXT_LAYER_STYLE_KEYS = [
  "fontSize",
  "color",
  "fontWeight",
  "fontFamily",
  "textAlign",
  "maxWidthNorm",
  "maxHeightNorm",
  "writingMode",
  "shadowBlur",
  "shadowColor",
  "shadowOffsetX",
  "shadowOffsetY",
  "shadowOpacity",
  "glowBlur",
  "glowColor",
  "glowOpacity",
  "strokeWidth",
  "strokeColor",
  "textBgEnabled",
  "textBgColor",
  "textBgOpacity",
  "textBgPaddingPx",
  "textBgRadiusPx",
] as const satisfies ReadonlyArray<keyof EcomCopyOverlayLayer>;

export type ImageEditorTextStyleClipboard = {
  layer: Partial<EcomCopyOverlayLayer>;
  extras: ImageEditorTextLayerExtras;
};

export function extractTextLayerStyle(
  layer: EcomCopyOverlayLayer,
  extras: ImageEditorTextLayerExtras | undefined,
): ImageEditorTextStyleClipboard {
  const layerPatch: Partial<EcomCopyOverlayLayer> = {};
  for (const key of TEXT_LAYER_STYLE_KEYS) {
    const val = layer[key];
    if (val !== undefined) {
      (layerPatch as Record<string, unknown>)[key] = val;
    }
  }
  return { layer: layerPatch, extras: { ...(extras ?? {}) } };
}

export function applyTextLayerStyle(
  doc: ImageEditorTextDocument,
  targetId: string,
  clip: ImageEditorTextStyleClipboard,
): ImageEditorTextDocument {
  let next = patchImageEditorTextLayer(doc, targetId, clip.layer);
  next = patchImageEditorTextExtras(next, targetId, clip.extras);
  return next;
}

export function updateImageEditorTextContent(
  doc: ImageEditorTextDocument,
  id: string,
  text: string,
): ImageEditorTextDocument {
  return {
    ...doc,
    overlay: patchOverlayLayerText(doc.overlay, id, text),
  };
}

export function layerPositionExportPx(
  layer: EcomCopyOverlayLayer,
  exportW: number,
  exportH: number,
): { x: number; y: number; w: number; h: number } {
  const w = Math.round((layer.maxWidthNorm ?? 0.88) * exportW);
  const h = Math.round((layer.maxHeightNorm ?? 0.2) * exportH);
  const x = Math.round(layer.nx * exportW);
  const y = Math.round(layer.ny * exportH);
  return { x, y, w, h };
}

function loadStickerImage(src: string): Promise<HTMLImageElement> {
  const once = (cors: boolean) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("贴纸加载失败"));
      img.src = src;
    });
  return once(true).catch(() => once(false));
}

/** 在画布上新增可编辑的素材图层（与文字 overlay 同一套手柄与右栏）。 */
export async function createImageEditorStickerLayer(
  doc: ImageEditorTextDocument,
  stickerSrc: string,
  exportW: number,
  exportH: number,
  opts?: { widthRatio?: number; center?: boolean },
): Promise<{ doc: ImageEditorTextDocument; layerId: string }> {
  const img = await loadStickerImage(stickerSrc);
  const id = newOverlayLayerId(doc.overlay);
  const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
  const targetW = Math.min(exportW, exportH) * (opts?.widthRatio ?? 0.32);
  const fontSize = Math.max(12, Math.round(targetW / IMAGE_EDITOR_POSTER_EM));
  const displayW = fontSize * IMAGE_EDITOR_POSTER_EM;
  const displayH = displayW * aspect;
  const nx = Math.max(0, Math.min(1, (exportW / 2 - displayW / 2) / Math.max(1, exportW)));
  const ny = opts?.center
    ? Math.max(0, Math.min(1, (exportH / 2 - displayH / 2) / Math.max(1, exportH)))
    : Math.max(0, Math.min(1, (exportH * 0.16) / Math.max(1, exportH)));
  const layer: EcomCopyOverlayLayer = {
    id,
    text: "\u00a0",
    nx,
    ny,
    fontSize,
    color: "#1d1d1f",
    fontWeight: "bold",
    fontFamily: "yahei",
    textAlign: "left",
    maxWidthNorm: 0.9,
    maxHeightNorm: 0.9,
    writingMode: "horizontal",
  };
  return {
    doc: {
      overlay: { ...doc.overlay, layers: [...doc.overlay.layers, layer] },
      extras: {
        ...doc.extras,
        [id]: {
          layout: "h-left",
          posterSrc: stickerSrc,
          posterWidthEm: IMAGE_EDITOR_POSTER_EM,
          posterHeightEm: IMAGE_EDITOR_POSTER_EM * aspect,
          assetKind: "sticker",
        },
      },
    },
    layerId: id,
  };
}

export function isImageEditorStickerAsset(extras: ImageEditorTextLayerExtras | undefined): boolean {
  return Boolean(extras?.posterSrc && extras.assetKind === "sticker");
}

/** 图层名是在描述一张图，不是画面上的字。 */
const POSTER_IMAGE_LAYER_NAME =
  /人物|人像|肖像|照片|图片|模特|主体|产品|商品|女生|男生|女孩|男孩|女性|男性|美女|女子|男子|宠物|动物|背景|装饰|贴纸|图标|色块|手势|半身|全身|主视觉|封面|衣服|服装|上衣|卫衣|外套|裙子|裤子|鞋子|头发|脸部|面部|室内|室外|场景|房间|墙面|手表|手臂|手部/;

/** 模型给照片起的说明，例如「西瓜实拍群像」，不是海报上的那句字。 */
const POSTER_PHOTO_DESCRIPTION = /实拍|群像|特写|俯拍|仰拍|静物|主图|产品图|实物|近景|远景|堆叠|平铺/;

/** 模型给图层起的说明，不是画面上的那句字。 */
export function posterStoredCopyLooksLikeDescription(text: string | undefined): boolean {
  const value = text?.trim() ?? "";
  if (!value) return true;
  return /标题|文案|文字|大字|小字|字体|标语|副标|主标|字样|图层|元素|描述|说明|色块|装饰|贴纸|图标|人物|人像|照片|图片|模特|女孩|女生|男孩|手势|主体|手持/.test(
    value,
  );
}

/** 拆层记下的、可以拿来改的正文。说明词不算。 */
export function posterLayerEditableCopy(extras: ImageEditorTextLayerExtras | undefined): string {
  const candidates = [extras?.decomposeText, extras?.decomposeName];
  for (const item of candidates) {
    const value = item?.trim() ?? "";
    if (!value || value === IMAGE_EDITOR_TEXT_PLACEHOLDER) continue;
    if (posterStoredCopyLooksLikeDescription(value)) continue;
    return value;
  }
  return "";
}

/** 名字本身是在说一张图。模型写了「图片:」「文字:」时以标记为准；「爆款封面」这种正文不算图。 */
export function posterLayerNameIsPicture(name: string | undefined): boolean {
  const value = name?.trim() ?? "";
  if (!value) return false;
  if (/^(?:文字|文本)\s*[:：]/.test(value)) return false;
  if (/^(?:图片|图像|照片)\s*[:：]/.test(value)) return true;
  if (POSTER_PHOTO_DESCRIPTION.test(value)) return true;
  if (/(主体|手持|人像|照片|半身|全身)/.test(value)) return true;
  if (/的/.test(value) && POSTER_IMAGE_LAYER_NAME.test(value)) return true;
  if (!POSTER_IMAGE_LAYER_NAME.test(value)) return false;
  const rest = value
    .replace(new RegExp(POSTER_IMAGE_LAYER_NAME.source, "g"), "")
    .replace(/[的和与及、，。\s图]/g, "");
  if (!/[\u4e00-\u9fffA-Za-z0-9]{2,}/.test(rest)) return true;
  return /^[白红粉黑蓝黄绿紫橙灰金银亮暗深浅大小新旧色]+$/.test(rest);
}

/** 右栏只看模型声明的类型：文字进文字栏，图片和背景进图片栏。 */
export function imageEditorLayerInspectorKind(
  extras: ImageEditorTextLayerExtras | undefined,
): "text" | "image" {
  if (!extras) return "text";
  if (extras.decomposeKind === "image" || extras.decomposeKind === "background") return "image";
  if (extras.decomposeKind === "text") return "text";
  const pictureName =
    posterLayerNameIsPicture(extras.decomposeName) || posterLayerNameIsPicture(extras.decomposeText);
  if (extras.decomposeRole === "background" || extras.assetKind === "sticker" || pictureName) return "image";
  if (extras.decomposeRole === "text") return "text";
  if (extras.decomposeRole === "mark") return "image";
  if (extras.decomposeRole === "block") return posterLayerEditableCopy(extras) ? "text" : "image";
  if (posterLayerEditableCopy(extras)) return "text";
  if (extras.posterSrc) return "image";
  return "text";
}

const POSTER_WARP_NAME: Record<string, string> = {
  none: "原来的排列",
  arc: "弧形",
  wave: "波浪",
  circle: "环形",
  "round-rect": "圆角矩形",
  triangle: "三角形",
  square: "方形",
  pentagon: "五边形",
  heart: "心形",
  arch: "拱形",
  smile: "微笑弧",
  flag: "旗帜",
  bowl: "碗形",
  dome: "穹顶",
  hex: "六边形",
  oval: "椭圆",
  "wedge-l": "左楔形",
  "wedge-r": "右楔形",
  trapezoid: "梯形",
};

function posterFontLabel(fontFamily: string | undefined): string {
  const id = normalizeCopyFontPresetId(fontFamily);
  return ECOM_COPY_FONT_PRESETS.find((item) => item.id === id)?.label ?? "当前字体";
}

/** 右栏改字体、颜色、特效时，说明要叠在原切图上。没改样式则返回空。形状单独标出。 */
export function posterRasterStyleInstruction(
  prevLayer: EcomCopyOverlayLayer,
  nextLayer: EcomCopyOverlayLayer,
  prevExtras: ImageEditorTextLayerExtras | undefined,
  nextExtras: ImageEditorTextLayerExtras | undefined,
): { instruction: string; keepShape: boolean } | null {
  if (!nextExtras?.posterSrc) return null;
  const changes: string[] = [];
  if ((prevLayer.fontFamily ?? "") !== (nextLayer.fontFamily ?? "")) {
    changes.push(`字体改为「${posterFontLabel(nextLayer.fontFamily)}」`);
  }
  if ((prevLayer.fontWeight ?? "") !== (nextLayer.fontWeight ?? "")) {
    changes.push(nextLayer.fontWeight === "normal" ? "取消粗体" : "改为粗体");
  }
  if ((prevLayer.color ?? "") !== (nextLayer.color ?? "")) {
    changes.push(`颜色改为 ${nextLayer.color || "原来的颜色"}`);
  }
  const flags: Array<[keyof ImageEditorTextLayerExtras, string, string]> = [
    ["italic", "改为斜体", "取消斜体"],
    ["underline", "加下划线", "去掉下划线"],
    ["strike", "加删除线", "去掉删除线"],
  ];
  for (const [key, on, off] of flags) {
    if (Boolean(prevExtras?.[key]) !== Boolean(nextExtras[key])) changes.push(nextExtras[key] ? on : off);
  }
  if ((prevExtras?.letterSpacing ?? 0) !== (nextExtras.letterSpacing ?? 0)) {
    changes.push(`字距改为 ${nextExtras.letterSpacing ?? 0}`);
  }
  if ((prevExtras?.lineHeight ?? 120) !== (nextExtras.lineHeight ?? 120)) {
    changes.push(`行距改为 ${nextExtras.lineHeight ?? 120}`);
  }
  if ((prevExtras?.effectId ?? "none") !== (nextExtras.effectId ?? "none")) {
    changes.push(
      nextExtras.effectId && nextExtras.effectId !== "none"
        ? "换上文字特效的颜色、描边和阴影"
        : "去掉文字特效",
    );
  }
  if ((prevExtras?.highlightId ?? "") !== (nextExtras.highlightId ?? "")) {
    changes.push(nextExtras.highlightId ? "加上高亮底" : "去掉高亮底");
  }
  if ((prevExtras?.flowerId ?? "") !== (nextExtras.flowerId ?? "")) {
    changes.push(nextExtras.flowerId ? "换上花字效果" : "去掉花字效果");
  }
  const prevAlign = prevExtras?.align ?? prevLayer.textAlign ?? "center";
  const nextAlign = nextExtras.align ?? nextLayer.textAlign ?? "center";
  if (prevAlign !== nextAlign) {
    const alignName: Record<string, string> = {
      left: "左对齐",
      center: "居中",
      right: "右对齐",
      justify: "分散对齐",
    };
    changes.push(`对齐改为${alignName[nextAlign] ?? "居中"}`);
  }
  if ((prevLayer.strokeWidth ?? 0) !== (nextLayer.strokeWidth ?? 0) || (prevLayer.strokeColor ?? "") !== (nextLayer.strokeColor ?? "")) {
    changes.push(
      (nextLayer.strokeWidth ?? 0) > 0
        ? `描边改为${nextLayer.strokeColor || "当前颜色"}、宽度 ${nextLayer.strokeWidth}`
        : "去掉描边",
    );
  }
  if (
    (prevLayer.shadowColor ?? "") !== (nextLayer.shadowColor ?? "") ||
    (prevLayer.shadowBlur ?? 0) !== (nextLayer.shadowBlur ?? 0) ||
    (prevLayer.shadowOpacity ?? 0) !== (nextLayer.shadowOpacity ?? 0)
  ) {
    changes.push((nextLayer.shadowOpacity ?? 0) > 0 || nextLayer.shadowColor ? `阴影改为${nextLayer.shadowColor || "当前阴影"}` : "去掉阴影");
  }
  if ((prevLayer.glowColor ?? "") !== (nextLayer.glowColor ?? "") || (prevLayer.glowOpacity ?? 0) !== (nextLayer.glowOpacity ?? 0)) {
    changes.push((nextLayer.glowOpacity ?? 0) > 0 ? `发光改为${nextLayer.glowColor || "当前发光"}` : "去掉发光");
  }
  const prevWarp = prevExtras?.warpId ?? "none";
  const nextWarp = nextExtras.warpId ?? "none";
  const shapeChanged = prevWarp !== nextWarp;
  if (!changes.length && !shapeChanged) return null;
  if (shapeChanged) {
    const shape = POSTER_WARP_NAME[nextWarp] ?? "新的形状";
    const rest = changes.length ? `同时${changes.join("，")}。` : "";
    return {
      keepShape: false,
      instruction: `把文字的排列形状改成${shape}。${rest}未提到的颜色和字体保持这一层原来的样子。`,
    };
  }
  return { keepShape: true, instruction: `${changes.join("，")}。` };
}

/** 同一张透明字图只记一次参数基线。换图之后才重新记，避免取消选中后把未应用的样式当成已应用。 */
export function rememberPosterTextBaseline(
  doc: ImageEditorTextDocument,
  id: string,
  cache: Map<string, { layer: EcomCopyOverlayLayer; extras: ImageEditorTextLayerExtras }>,
): { layer: EcomCopyOverlayLayer; extras: ImageEditorTextLayerExtras } | null {
  const layer = doc.overlay.layers.find((item) => item.id === id);
  const extras = doc.extras[id];
  const src = extras?.posterSrc?.trim();
  if (!layer || !src || imageEditorLayerInspectorKind(extras) !== "text") return null;
  const key = `${id}:${src}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const snapExtras = { ...extras };
  if (snapExtras.strokes) snapExtras.strokes = snapExtras.strokes.map((item) => ({ ...item }));
  const snap = { layer: { ...layer }, extras: snapExtras };
  cache.set(key, snap);
  return snap;
}

/** 右栏参数相对这一层上次应用的差异。字号、位置、尺寸、透明度和角度不在这里。 */
export function posterRasterApplyPrompt(
  prevLayer: EcomCopyOverlayLayer,
  nextLayer: EcomCopyOverlayLayer,
  prevExtras: ImageEditorTextLayerExtras | undefined,
  nextExtras: ImageEditorTextLayerExtras | undefined,
  nextCopy: string,
): { prompt: string; text?: string; keepShape: boolean } | null {
  if (!nextExtras?.posterSrc && !prevExtras?.posterSrc) return null;
  const style = posterRasterStyleInstruction(prevLayer, nextLayer, prevExtras, nextExtras);
  const prevCopy = posterLayerEditableCopy(prevExtras) ?? "";
  const text = nextCopy.replace(/[「」\r\n]+/g, "").trim();
  const textChanged =
    Boolean(text) &&
    text !== prevCopy &&
    text !== IMAGE_EDITOR_TEXT_PLACEHOLDER &&
    !posterStoredCopyLooksLikeDescription(text);
  if (!style && !textChanged) return null;
  const textLine = textChanged
    ? `把画面上的文字改成「${text}」，字符必须变成这句，不能保留原来的字。`
    : "不要改掉画面上的文字内容。";
  const styleLine = style
    ? style.instruction
    : "颜色、字体、字重、描边、阴影、字距、弧度和形状保持原图。";
  const shapeLine = !style || style.keepShape
    ? "形状、弧度、透视、字的轮廓弯曲和排列必须与原图完全一致，禁止拉直。"
    : "只按描述调整排列形状。";
  return {
    keepShape: !style || style.keepShape,
    text: textChanged ? text : undefined,
    prompt: `${textLine}${styleLine}${shapeLine}透明背景，不要加底板。未提到的颜色、字体、描边和阴影保持原图。`,
  };
}

/** 记下正文。不改切图，也不改颜色、字体、弧度和形状。 */
export function beginPosterTextEdit(
  doc: ImageEditorTextDocument,
  id: string,
  copy: string,
): ImageEditorTextDocument | null {
  const layer = doc.overlay.layers.find((item) => item.id === id);
  const extras = doc.extras[id];
  const text = copy.trim();
  if (!layer || !extras?.posterSrc || imageEditorLayerInspectorKind(extras) !== "text") return null;
  if (!text || text === IMAGE_EDITOR_TEXT_PLACEHOLDER || posterStoredCopyLooksLikeDescription(text)) return null;
  return {
    ...doc,
    overlay: {
      ...doc.overlay,
      layers: doc.overlay.layers.map((item) => (item.id === id ? { ...item, text } : item)),
    },
    extras: { ...doc.extras, [id]: { ...extras, decomposeRole: "text", decomposeText: text } },
  };
}

export function patchLayerPositionFromPx(
  doc: ImageEditorTextDocument,
  id: string,
  exportW: number,
  exportH: number,
  patch: Partial<{ x: number; y: number; w: number; h: number }>,
): ImageEditorTextDocument {
  const layer = doc.overlay.layers.find((l) => l.id === id);
  if (!layer) return doc;
  const next: Partial<EcomCopyOverlayLayer> = {};
  if (patch.x != null) next.nx = Math.max(0, Math.min(1, patch.x / Math.max(1, exportW)));
  if (patch.y != null) next.ny = Math.max(0, Math.min(1, patch.y / Math.max(1, exportH)));
  if (patch.w != null) next.maxWidthNorm = Math.max(0.08, Math.min(0.96, patch.w / Math.max(1, exportW)));
  if (patch.h != null) next.maxHeightNorm = Math.max(0.12, Math.min(0.92, patch.h / Math.max(1, exportH)));
  return patchImageEditorTextLayer(doc, id, next);
}