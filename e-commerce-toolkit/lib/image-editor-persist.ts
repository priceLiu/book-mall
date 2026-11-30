import { prepareGenerationRecordImageUrl } from "@/lib/image-editor-generation-records";
import type { ImageEditorOutpaintRatioId } from "@/lib/image-editor-outpaint-params";
import type { ImageEditorAdjustTab, ImageEditorToolId } from "@/lib/image-editor-types";
import type { ImageEditorPosterPage } from "@/lib/image-editor-poster-pages";
import type { ImageEditorShapeMaskId } from "@/lib/image-editor-shape-catalog";
import type { ImageLayerEditEntry, ImageLayerStack } from "@/lib/image-layer-types";

/** 图片编辑器内的分层结果。关栏、再打开时直接恢复，不重新拆层。 */
export type ImageEditorLayerSession = {
  stack: ImageLayerStack | null;
  editEntries: ImageLayerEditEntry[];
  selectedLayerId: string | null;
  mode: "layers" | "retouch";
  retouchPrompt: string;
  projectId: string | null;
};

export const IMAGE_EDITOR_SESSION_KEY = "ecom-image-editor-session-v1";
export const IMAGE_EDITOR_SESSION_IMAGE_MAX = 4 * 1024 * 1024;

export type ImageEditorSessionSnapshot = {
  v: 1;
  tool: ImageEditorToolId;
  adjustTab: ImageEditorAdjustTab;
  canvasW: number;
  canvasH: number;
  rotateDeg: number;
  flipH: boolean;
  flipV: boolean;
  shapeMask: ImageEditorShapeMaskId;
  losslessResize: boolean;
  frameOffsetX?: number;
  frameOffsetY?: number;
  lockAspect: boolean;
  correctionOpen: boolean;
  brightness: number;
  contrast: number;
  saturate: number;
  erasePrompt: string;
  correctVertical?: number;
  correctHorizontal?: number;
  correctCenter?: number;
  correctRotate?: number;
  imageUrl: string | null;
  imageOmitted?: boolean;
  textOverlayJson?: string | null;
  textExtrasJson?: string | null;
  selectedTextLayerId?: string | null;
  /** 抠图页是否开着。刷新后回到上次的抠图结果，不再重新请求。 */
  cutoutOpen?: boolean;
  cutoutSubject?: string;
  cutoutResultUrl?: string | null;
  outpaintOpen?: boolean;
  outpaintRatio?: ImageEditorOutpaintRatioId;
  outpaintScale?: number;
  /** 长按「对比」时显示的上一张图（扩图、重绘等生成前）。 */
  compareBaseUrl?: string | null;
  /** 图片分层是否开着，以及已拆出的图层（关左栏再打开不重新拆）。 */
  layerOpen?: boolean;
  layerSession?: ImageEditorLayerSession | null;
  /** 海报设计 · 与图片编辑会话隔离 */
  workspace?: "image" | "poster";
  posterActivePageId?: string | null;
  posterPages?: ImageEditorPosterPage[];
  posterProjectName?: string | null;
};

export function sessionCutoutResultUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("data:") && url.length <= IMAGE_EDITOR_SESSION_IMAGE_MAX) return url;
  return null;
}

export function readImageEditorSession(): ImageEditorSessionSnapshot | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(IMAGE_EDITOR_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImageEditorSessionSnapshot;
    return parsed?.v === 1 ? parsed : null;
  } catch {
    return null;
  }
}

export function writeImageEditorSession(snapshot: ImageEditorSessionSnapshot): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    const json = JSON.stringify(snapshot);
    if (json.length > IMAGE_EDITOR_SESSION_IMAGE_MAX * 1.35) {
      const slim: ImageEditorSessionSnapshot = {
        ...snapshot,
        imageUrl: null,
        imageOmitted: true,
      };
      sessionStorage.setItem(IMAGE_EDITOR_SESSION_KEY, JSON.stringify(slim));
      return;
    }
    sessionStorage.setItem(IMAGE_EDITOR_SESSION_KEY, json);
  } catch {
    try {
      const slim: ImageEditorSessionSnapshot = {
        ...snapshot,
        imageUrl: null,
        imageOmitted: true,
      };
      sessionStorage.setItem(IMAGE_EDITOR_SESSION_KEY, JSON.stringify(slim));
    } catch {
      /* ignore */
    }
  }
}

export async function persistableImageUrl(src: string): Promise<{
  url: string | null;
  omitted: boolean;
}> {
  if (src.startsWith("data:") || src.startsWith("http://") || src.startsWith("https://")) {
    if (src.length <= IMAGE_EDITOR_SESSION_IMAGE_MAX) {
      return { url: src, omitted: false };
    }
    if (src.startsWith("data:")) {
      const fitted = await prepareGenerationRecordImageUrl(
        src,
        Math.floor(IMAGE_EDITOR_SESSION_IMAGE_MAX * 0.85),
      );
      if (fitted) return { url: fitted, omitted: false };
    }
    return { url: null, omitted: true };
  }
  if (src.startsWith("blob:")) {
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("read failed"));
        reader.readAsDataURL(blob);
      });
      if (dataUrl.length <= IMAGE_EDITOR_SESSION_IMAGE_MAX) {
        return { url: dataUrl, omitted: false };
      }
      return { url: null, omitted: true };
    } catch {
      return { url: null, omitted: true };
    }
  }
  return { url: src, omitted: false };
}