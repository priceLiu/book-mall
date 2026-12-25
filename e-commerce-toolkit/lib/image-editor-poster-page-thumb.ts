import { loadImageEditorImage } from "@/lib/image-editor-load-image";
import { parsePosterPageTextDocument } from "@/lib/image-editor-poster-page-snapshot";
import type { ImageEditorPosterPage } from "@/lib/image-editor-poster-pages";
import {
  estimateStickerBoxPx,
  resolveTextLayout,
  textLayoutSpec,
  type ImageEditorTextDocument,
} from "@/lib/image-editor-text";

const THUMB_MAX_EDGE = 360;

function layerBox(
  layer: ImageEditorTextDocument["overlay"]["layers"][number],
  extras: ImageEditorTextDocument["extras"][string] | undefined,
  exportW: number,
): { w: number; h: number } {
  if (extras?.posterSrc) return estimateStickerBoxPx(layer, extras);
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
  return {
    w: Math.min(Math.max(8, exportW), Math.max(8, layer.fontSize * longest)),
    h: Math.max(8, layer.fontSize * lh * lineCount),
  };
}

async function drawLayer(
  ctx: CanvasRenderingContext2D,
  doc: ImageEditorTextDocument,
  layerId: string,
  exportW: number,
  exportH: number,
  scale: number,
) {
  const layer = doc.overlay.layers.find((item) => item.id === layerId);
  if (!layer) return;
  const extras = doc.extras[layer.id];
  if (extras?.layerHidden) return;
  const box = layerBox(layer, extras, exportW);
  const layout = textLayoutSpec(resolveTextLayout(layer, extras));
  const x = (layer.nx * exportW - layout.ax * box.w) * scale;
  const y = (layer.ny * exportH - layout.ay * box.h) * scale;
  const w = box.w * scale;
  const h = box.h * scale;
  const opacity = extras?.opacity != null ? extras.opacity / 100 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  if (extras?.rotateDeg) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((extras.rotateDeg * Math.PI) / 180);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }

  const src = extras?.posterSrc?.trim();
  if (src) {
    try {
      const img = await loadImageEditorImage(src);
      const crop = extras.posterCropFromTemplate;
      if (crop) {
        ctx.drawImage(
          img,
          crop.x * img.naturalWidth,
          crop.y * img.naturalHeight,
          Math.max(1, crop.w * img.naturalWidth),
          Math.max(1, crop.h * img.naturalHeight),
          x,
          y,
          w,
          h,
        );
      } else {
        ctx.drawImage(img, x, y, w, h);
      }
    } catch {
      /* 单层失败时继续画其余层 */
    }
    ctx.restore();
    return;
  }

  const text = layer.text === "\u00a0" ? "" : layer.text;
  if (text) {
    ctx.fillStyle = layer.color || "#1d1d1f";
    ctx.font = `${layer.fontWeight === "bold" ? "700" : "400"} ${Math.max(8, layer.fontSize * scale)}px sans-serif`;
    ctx.textBaseline = "top";
    const lines = text.split("\n");
    const lineH = layer.fontSize * ((extras?.lineHeight ?? 120) / 100) * scale;
    lines.forEach((line, index) => {
      ctx.fillText(line, x, y + index * lineH, w);
    });
  }
  ctx.restore();
}

/** 把一页的底图和图层合成缩略图，供页面栏预览。 */
export async function renderImageEditorPosterPageThumb(
  page: ImageEditorPosterPage,
): Promise<string | null> {
  const exportW = Math.max(1, page.width);
  const exportH = Math.max(1, page.height);
  const maxEdge = Math.max(exportW, exportH);
  const scale = maxEdge > THUMB_MAX_EDGE ? THUMB_MAX_EDGE / maxEdge : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(exportW * scale));
  canvas.height = Math.max(1, Math.round(exportH * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const base = page.imageOmitted ? page.bgPreviewUrl : page.imageUrl || page.bgPreviewUrl;
  if (base?.trim()) {
    try {
      const img = await loadImageEditorImage(base);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    } catch {
      /* 底图失败时仍尝试画图层 */
    }
  }

  const doc = parsePosterPageTextDocument(page);
  const ordered = [...doc.overlay.layers].sort((a, b) => {
    const az = doc.extras[a.id]?.decomposePaintIndex ?? 0;
    const bz = doc.extras[b.id]?.decomposePaintIndex ?? 0;
    return az - bz;
  });
  for (const layer of ordered) {
    await drawLayer(ctx, doc, layer.id, exportW, exportH, scale);
  }
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function posterPageThumbCacheKey(page: ImageEditorPosterPage): string {
  return [
    page.id,
    page.width,
    page.height,
    page.imageUrl ?? "",
    page.bgPreviewUrl ?? "",
    page.textOverlayJson ?? "",
    page.textExtrasJson ?? "",
    page.imageOmitted ? "1" : "0",
  ].join("|");
}
