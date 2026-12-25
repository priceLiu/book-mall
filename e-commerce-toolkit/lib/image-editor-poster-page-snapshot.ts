import type { ImageEditorTextDocument } from "@/lib/image-editor-text";
import { emptyImageEditorTextDocument } from "@/lib/image-editor-text";
import type { ImageEditorPosterPage } from "@/lib/image-editor-poster-pages";
import { prepareGenerationRecordImageUrl } from "@/lib/image-editor-generation-records";

export type ImageEditorPosterPageLive = {
  canvasW: number;
  canvasH: number;
  imageUrl: string | null;
  displayUrl: string | null;
  bgPreviewUrl: string | null;
  textDoc: ImageEditorTextDocument;
  selectedTextLayerId: string | null;
  projectName?: string | null;
};

export function mergeActivePosterPageSnapshot(
  pages: ImageEditorPosterPage[],
  activeId: string | null,
  live: ImageEditorPosterPageLive,
): ImageEditorPosterPage[] {
  if (!activeId) return pages;
  const url = live.imageUrl ?? live.displayUrl;
  const textOverlayJson = live.textDoc.overlay.layers.length ? JSON.stringify(live.textDoc.overlay) : null;
  const textExtrasJson = Object.keys(live.textDoc.extras).length ? JSON.stringify(live.textDoc.extras) : null;
  return pages.map((p) =>
    p.id === activeId
      ? {
          ...p,
          width: live.canvasW,
          height: live.canvasH,
          imageUrl: url,
          bgPreviewUrl: live.bgPreviewUrl,
          textOverlayJson,
          textExtrasJson,
          selectedTextLayerId: live.selectedTextLayerId,
          projectName: live.projectName ?? p.projectName,
          imageOmitted:
            url && (url.startsWith("http") || url.startsWith("data:") || url.startsWith("blob:"))
              ? undefined
              : posterPageHasRestorableLayers({ ...p, textOverlayJson, textExtrasJson }) ||
                  (live.bgPreviewUrl?.trim().startsWith("http") ?? false)
                ? undefined
                : p.imageOmitted,
        }
      : p,
  );
}

/** 把模板图层接到当前页已有图层后面，id 冲突时另起新 id。 */
export function appendImageEditorTextDocuments(
  base: ImageEditorTextDocument,
  incoming: ImageEditorTextDocument,
): ImageEditorTextDocument {
  const layers = [...base.overlay.layers];
  const extras = { ...base.extras };
  const used = new Set(layers.map((layer) => layer.id));
  for (const layer of incoming.overlay.layers) {
    let id = layer.id;
    if (used.has(id) || extras[id]) {
      id = `layer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    }
    used.add(id);
    layers.push({ ...layer, id });
    const extra = incoming.extras[layer.id];
    if (extra) extras[id] = extra;
  }
  return {
    overlay: { ...base.overlay, layers },
    extras,
  };
}

export function parsePosterPageTextDocument(page: ImageEditorPosterPage): ImageEditorTextDocument {
  const exportW = Math.max(320, page.width);
  if (!page.textOverlayJson) {
    return emptyImageEditorTextDocument(exportW);
  }
  try {
    const overlay = JSON.parse(page.textOverlayJson) as ImageEditorTextDocument["overlay"];
    const extras = page.textExtrasJson
      ? (JSON.parse(page.textExtrasJson) as ImageEditorTextDocument["extras"])
      : {};
    return { overlay, extras };
  } catch {
    return emptyImageEditorTextDocument(exportW);
  }
}

export function posterPagesJsonByteSize(pages: ImageEditorPosterPage[]): number {
  return new TextEncoder().encode(JSON.stringify(pages)).length;
}

function posterPageHasRestorableLayers(page: ImageEditorPosterPage): boolean {
  if (!page.textOverlayJson?.trim()) return false;
  try {
    const overlay = JSON.parse(page.textOverlayJson) as ImageEditorTextDocument["overlay"];
    return Array.isArray(overlay?.layers) && overlay.layers.length > 0;
  } catch {
    return false;
  }
}

/** 刷新后会话里略过大图，且无法靠分层 / 远程背景恢复时才需要用户补图 */
export function posterPageSessionImageMissing(page: ImageEditorPosterPage): boolean {
  if (!page.imageOmitted) return false;
  if (posterPageHasRestorableLayers(page)) return false;
  const bg = page.bgPreviewUrl?.trim() ?? "";
  if (bg.startsWith("http://") || bg.startsWith("https://")) return false;
  return true;
}

function slimPosterPageImageUrl(page: ImageEditorPosterPage): ImageEditorPosterPage {
  const url = page.imageUrl;
  const dropFlat =
    (url && url.startsWith("data:") && url.length > 120_000) || url?.startsWith("blob:");
  if (!dropFlat) {
    return { ...page, imageOmitted: page.imageOmitted && posterPageSessionImageMissing(page) ? true : undefined };
  }
  const next: ImageEditorPosterPage = { ...page, imageUrl: null };
  if (posterPageSessionImageMissing({ ...next, imageOmitted: true })) {
    next.imageOmitted = true;
  } else {
    delete next.imageOmitted;
  }
  return next;
}

const POSTER_SESSION_JSON_BUDGET = 3.2 * 1024 * 1024;

/** 会话超限时先把扁平大图压成 JPEG，压完仍放不下才丢掉成图。 */
export async function fitPosterPagesForSession(
  pages: ImageEditorPosterPage[],
): Promise<ImageEditorPosterPage[]> {
  if (posterPagesJsonByteSize(pages) <= POSTER_SESSION_JSON_BUDGET) return pages;
  const share = Math.floor((POSTER_SESSION_JSON_BUDGET * 0.8) / Math.max(1, pages.length));
  const perPage = Math.min(900_000, Math.max(160_000, share));
  const fitted = await Promise.all(
    pages.map(async (page) => {
      const url = page.imageUrl;
      if (!url?.startsWith("data:") || url.length <= perPage) return page;
      const nextUrl = await prepareGenerationRecordImageUrl(url, perPage);
      if (!nextUrl) return page;
      const { imageOmitted: _omit, ...rest } = page;
      return { ...rest, imageUrl: nextUrl };
    }),
  );
  if (posterPagesJsonByteSize(fitted) <= POSTER_SESSION_JSON_BUDGET) return fitted;
  return slimPosterPagesForSession(fitted);
}

/** 会话过大时去掉各页过大扁平图 data URL，保留排版与分层 JSON */
export function slimPosterPagesForSession(pages: ImageEditorPosterPage[]): ImageEditorPosterPage[] {
  let slimmed = pages.map(slimPosterPageImageUrl);
  if (posterPagesJsonByteSize(slimmed) <= 3.2 * 1024 * 1024) return slimmed;

  slimmed = slimmed.map((p) => {
    const bg = p.bgPreviewUrl;
    if (bg?.startsWith("data:") && bg.length > 80_000) {
      const { bgPreviewUrl: _drop, ...rest } = p;
      return rest;
    }
    return p;
  });
  return slimmed;
}