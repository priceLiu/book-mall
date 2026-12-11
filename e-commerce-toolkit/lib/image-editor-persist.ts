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
/** 图片编辑专用会话（与海报 session / local 隔离，避免切路由后仍显示海报成图） */
export const IMAGE_EDITOR_IMAGE_SESSION_KEY = "ecom-image-editor-image-session-v1";
/** 海报页卸载时置位；图片编辑下次 hydrate 跳过成图/文字层恢复（避免闪一下又带回海报） */
export const IMAGE_EDITOR_SKIP_IMAGE_HYDRATE_KEY = "ecom-image-editor-skip-image-hydrate-v1";
/** 关浏览器后再开：海报多页文档走 localStorage（会话仅保留同标签刷新） */
export const IMAGE_EDITOR_POSTER_LOCAL_KEY = "ecom-image-editor-poster-local-v1";
export const IMAGE_EDITOR_SESSION_IMAGE_MAX = 4 * 1024 * 1024;
export const IMAGE_EDITOR_POSTER_LOCAL_MAX_BYTES = 4 * 1024 * 1024;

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
  /** 写入时间戳，用于 session / local 取较新一份 */
  savedAtMs?: number;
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

function imageSessionDoc(snapshot: ImageEditorSessionSnapshot): ImageEditorSessionSnapshot {
  const {
    posterActivePageId: _a,
    posterPages: _p,
    posterProjectName: _n,
    ...rest
  } = snapshot;
  return { ...rest, workspace: "image", posterActivePageId: undefined, posterPages: undefined, posterProjectName: null };
}

export function writeImageEditorImageSession(snapshot: ImageEditorSessionSnapshot): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(
      IMAGE_EDITOR_IMAGE_SESSION_KEY,
      JSON.stringify(imageSessionDoc(snapshot)),
    );
  } catch {
    /* ignore */
  }
}

export function clearImageEditorImageSession(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(IMAGE_EDITOR_IMAGE_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function markSkipImageEditorCanvasHydration(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(IMAGE_EDITOR_SKIP_IMAGE_HYDRATE_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function consumeSkipImageEditorCanvasHydration(): boolean {
  if (typeof sessionStorage === "undefined") return false;
  try {
    const raw = sessionStorage.getItem(IMAGE_EDITOR_SKIP_IMAGE_HYDRATE_KEY);
    if (raw !== "1") return false;
    sessionStorage.removeItem(IMAGE_EDITOR_SKIP_IMAGE_HYDRATE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** 进入海报页时清掉残留标记（避免开发态 StrictMode 误标导致后续异常） */
export function clearSkipImageEditorCanvasHydrationMark(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(IMAGE_EDITOR_SKIP_IMAGE_HYDRATE_KEY);
  } catch {
    /* ignore */
  }
}

/** 图片编辑 hydrate：仅专用 key（不从 legacy 迁移，避免海报成图写入） */
export function readImageEditorImageSession(): ImageEditorSessionSnapshot | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(IMAGE_EDITOR_IMAGE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImageEditorSessionSnapshot;
    if (parsed?.v !== 1 || parsed.workspace === "poster") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeImageEditorSession(snapshot: ImageEditorSessionSnapshot): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    const json = JSON.stringify(snapshot);
    if (json.length > IMAGE_EDITOR_SESSION_IMAGE_MAX * 1.35) {
      const slim: ImageEditorSessionSnapshot =
        snapshot.workspace === "poster" && snapshot.posterPages?.length
          ? { ...snapshot, imageUrl: null, imageOmitted: undefined, compareBaseUrl: null }
          : {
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
      const slim: ImageEditorSessionSnapshot =
        snapshot.workspace === "poster" && snapshot.posterPages?.length
          ? { ...snapshot, imageUrl: null, imageOmitted: undefined, compareBaseUrl: null }
          : {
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

export function readImageEditorPosterLocal(): ImageEditorSessionSnapshot | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(IMAGE_EDITOR_POSTER_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImageEditorSessionSnapshot;
    if (parsed?.v !== 1 || parsed.workspace !== "poster") return null;
    if (!Array.isArray(parsed.posterPages) || parsed.posterPages.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** 海报文档：跨会话恢复（图层 JSON + 页内 http 图；过大扁平图由 fitPosterPagesForSession 先压） */
export function writeImageEditorPosterLocal(snapshot: ImageEditorSessionSnapshot): boolean {
  if (typeof localStorage === "undefined") return false;
  if (snapshot.workspace !== "poster" || !snapshot.posterPages?.length) return false;
  const doc: ImageEditorSessionSnapshot = {
    v: 1,
    workspace: "poster",
    savedAtMs: snapshot.savedAtMs ?? Date.now(),
    tool: snapshot.tool,
    adjustTab: snapshot.adjustTab,
    posterActivePageId: snapshot.posterActivePageId,
    posterPages: snapshot.posterPages,
    posterProjectName: snapshot.posterProjectName ?? null,
    canvasW: snapshot.canvasW,
    canvasH: snapshot.canvasH,
    rotateDeg: snapshot.rotateDeg,
    flipH: snapshot.flipH,
    flipV: snapshot.flipV,
    shapeMask: snapshot.shapeMask,
    losslessResize: snapshot.losslessResize,
    lockAspect: snapshot.lockAspect,
    correctionOpen: snapshot.correctionOpen,
    brightness: snapshot.brightness,
    contrast: snapshot.contrast,
    saturate: snapshot.saturate,
    erasePrompt: snapshot.erasePrompt,
    imageUrl: null,
    textOverlayJson: snapshot.textOverlayJson,
    textExtrasJson: snapshot.textExtrasJson,
    selectedTextLayerId: snapshot.selectedTextLayerId,
  };
  try {
    const json = JSON.stringify(doc);
    if (json.length > IMAGE_EDITOR_POSTER_LOCAL_MAX_BYTES) return false;
    localStorage.setItem(IMAGE_EDITOR_POSTER_LOCAL_KEY, json);
    return true;
  } catch {
    return false;
  }
}

export function pickImageEditorPosterHydrationSnap(): ImageEditorSessionSnapshot | null {
  const session =
    typeof sessionStorage !== "undefined" ? readImageEditorSession() : null;
  const local = readImageEditorPosterLocal();
  const sessionOk =
    session?.workspace === "poster" && Array.isArray(session.posterPages) && session.posterPages.length > 0;
  const localOk = Boolean(local);
  if (sessionOk && localOk) {
    const st = session!.savedAtMs ?? 0;
    const lt = local!.savedAtMs ?? 0;
    return lt > st ? local : session;
  }
  if (sessionOk) return session;
  if (localOk) return local;
  return session;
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