import type { ImageEditorTextDocument } from "@/lib/image-editor-text";
import { emptyImageEditorTextDocument } from "@/lib/image-editor-text";
import type { ImageEditorPosterPage } from "@/lib/image-editor-poster-pages";

export type ImageEditorPosterPageLive = {
  canvasW: number;
  canvasH: number;
  imageUrl: string | null;
  displayUrl: string | null;
  bgPreviewUrl: string | null;
  textDoc: ImageEditorTextDocument;
  selectedTextLayerId: string | null;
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
        }
      : p,
  );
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

/** 会话过大时去掉各页 data URL，保留排版与分层 JSON */
export function slimPosterPagesForSession(pages: ImageEditorPosterPage[]): ImageEditorPosterPage[] {
  return pages.map((p) => {
    const url = p.imageUrl;
    if (url && url.startsWith("data:") && url.length > 120_000) {
      return { ...p, imageUrl: null, imageOmitted: true };
    }
    if (url?.startsWith("blob:")) {
      return { ...p, imageUrl: null, imageOmitted: true };
    }
    return p;
  });
}