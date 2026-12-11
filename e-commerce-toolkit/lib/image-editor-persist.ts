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
/** 图片编辑跨页面恢复。session 同标签，local 刷新后仍在；内存快照保证路由切换不丢大图 */
export const IMAGE_EDITOR_IMAGE_LOCAL_KEY = "ecom-image-editor-image-local-v1";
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

/** 同标签内路由切换用。刷新后丢失，由 session / local 接上。 */
let imageEditorMemorySnap: ImageEditorSessionSnapshot | null = null;

function imageSnapMeaningful(snapshot: ImageEditorSessionSnapshot | null | undefined): boolean {
  if (!snapshot) return false;
  return Boolean(snapshot.imageUrl) || Boolean(snapshot.textOverlayJson);
}

function newerImageSnap(
  a: ImageEditorSessionSnapshot | null,
  b: ImageEditorSessionSnapshot | null,
): ImageEditorSessionSnapshot | null {
  if (!a) return b;
  if (!b) return a;
  return (a.savedAtMs ?? 0) >= (b.savedAtMs ?? 0) ? a : b;
}

function readStoredImageSession(key: string, storage: Storage): ImageEditorSessionSnapshot | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImageEditorSessionSnapshot;
    if (parsed?.v !== 1 || parsed.workspace === "poster") return null;
    return parsed;
  } catch {
    return null;
  }
}

/** 大图或 blob 不能进存储时只留标记；内存里仍保留可恢复的地址。 */
function storableImageSession(doc: ImageEditorSessionSnapshot): ImageEditorSessionSnapshot {
  const url = doc.imageUrl;
  const keep =
    Boolean(url) &&
    (url!.startsWith("http://") || url!.startsWith("https://") || url!.startsWith("data:")) &&
    url!.length <= IMAGE_EDITOR_SESSION_IMAGE_MAX;
  if (keep || !url) return doc;
  return { ...doc, imageUrl: null, imageOmitted: true };
}

function persistImageSessionDoc(doc: ImageEditorSessionSnapshot): void {
  const storable = storableImageSession(doc);
  const json = JSON.stringify(storable);
  try {
    sessionStorage.setItem(IMAGE_EDITOR_IMAGE_SESSION_KEY, json);
  } catch {
    try {
      sessionStorage.setItem(
        IMAGE_EDITOR_IMAGE_SESSION_KEY,
        JSON.stringify({ ...storable, imageUrl: null, imageOmitted: true }),
      );
    } catch {
      /* 配额不足时仍靠内存快照撑住本次切换 */
    }
  }
  try {
    if (json.length <= IMAGE_EDITOR_POSTER_LOCAL_MAX_BYTES) {
      localStorage.setItem(IMAGE_EDITOR_IMAGE_LOCAL_KEY, json);
    }
  } catch {
    /* local 只是刷新后的备份 */
  }
}

export function writeImageEditorImageSession(
  snapshot: ImageEditorSessionSnapshot,
  opts?: { replace?: boolean },
): void {
  const doc = imageSessionDoc({ ...snapshot, savedAtMs: snapshot.savedAtMs ?? Date.now() });
  if (!imageSnapMeaningful(doc) && imageSnapMeaningful(imageEditorMemorySnap) && !opts?.replace) return;
  imageEditorMemorySnap = doc;
  if (typeof sessionStorage === "undefined") return;
  persistImageSessionDoc(doc);
}

export function clearImageEditorImageSession(): void {
  imageEditorMemorySnap = null;
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(IMAGE_EDITOR_IMAGE_SESSION_KEY);
    localStorage.removeItem(IMAGE_EDITOR_IMAGE_LOCAL_KEY);
  } catch {
    /* ignore */
  }
}

/** 图片编辑 hydrate：内存（刚切走）优先，否则 session / local 里较新的一份。不读海报会话。 */
export function readImageEditorImageSession(): ImageEditorSessionSnapshot | null {
  if (typeof sessionStorage === "undefined") return imageEditorMemorySnap?.workspace === "poster" ? null : imageEditorMemorySnap;
  const stored = newerImageSnap(
    readStoredImageSession(IMAGE_EDITOR_IMAGE_SESSION_KEY, sessionStorage),
    readStoredImageSession(IMAGE_EDITOR_IMAGE_LOCAL_KEY, localStorage),
  );
  imageEditorMemorySnap = newerImageSnap(imageEditorMemorySnap, stored);
  const snap = imageEditorMemorySnap;
  if (!snap || snap.v !== 1 || snap.workspace === "poster") return null;
  return snap;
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