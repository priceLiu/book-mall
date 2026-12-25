"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2, RotateCcw, ChevronUp, ChevronDown } from "lucide-react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import { EcomAssetPickerDialog } from "@/components/media/ecom-asset-picker-dialog";
import { ImageEditorAddPanel } from "@/components/image-editor/image-editor-add-panel";
import { ImageEditorAdjustPanel } from "@/components/image-editor/image-editor-adjust-panel";
import { ImageEditorCanvasPanel } from "@/components/image-editor/image-editor-canvas-panel";
import { ImageEditorCanvasStage } from "@/components/image-editor/image-editor-canvas-stage";
import { ImageEditorPosterPageChrome } from "@/components/image-editor/image-editor-poster-page-chrome";
import { ImageEditorTaskProgressBar } from "@/components/image-editor/image-editor-task-progress-bar";
import { ImageEditorAiFlowerPanel } from "@/components/image-editor/image-editor-ai-flower-panel";
import { ImageEditorTextInspector } from "@/components/image-editor/image-editor-text-inspector";
import { ImageEditorTextPanel } from "@/components/image-editor/image-editor-text-panel";
import { ImageEditorHeader } from "@/components/image-editor/image-editor-header";
import { ImageEditorEraseLayer, type ImageEditorEraseLayerHandle } from "@/components/image-editor/image-editor-erase-layer";
import { ERASE_TARGETS, ImageEditorErasePanel, type EraseSelectTool, type EraseTargetId } from "@/components/image-editor/image-editor-erase-panel";
import {
  ImageEditorHdPanel,
  imageEditorHdModeLabel,
  imageEditorHdPrompt,
  type ImageEditorHdMode,
} from "@/components/image-editor/image-editor-hd-panel";
import {
  ImageEditorColorPanel,
  imageEditorColorGrade,
  type ImageEditorColorGroup,
} from "@/components/image-editor/image-editor-color-panel";
import { RecolorProtectLayer } from "@/components/image-editor/image-editor-color-controls";
import type { ColorAdjust, ColorAdjustStroke } from "@/lib/image-editor-color-adjust";
import { colorAdjustPreviewCss } from "@/lib/image-editor-color-adjust";
import { ImageEditorCutoutWorkspace } from "@/components/image-editor/image-editor-cutout-workspace";
import { ImageEditorAiGenWorkspace } from "@/components/image-editor/image-editor-ai-gen-workspace";
import { ImageEditorInpaintWorkspace } from "@/components/image-editor/image-editor-inpaint-workspace";
import { ImageEditorOutpaintWorkspace } from "@/components/image-editor/image-editor-outpaint-workspace";
import { ImageEditorLayerWorkspace } from "@/components/image-editor/image-editor-layer-workspace";
import {
  IMAGE_EDITOR_OUTPAINT_SCALE_DEFAULT,
  isImageEditorOutpaintRatioId,
  type ImageEditorOutpaintRatioId,
} from "@/lib/image-editor-outpaint-params";
import { ImageEditorBasicToolsPanel } from "@/components/image-editor/image-editor-basic-tools-panel";
import { ImageEditorBackgroundPickerDialog } from "@/components/image-editor/image-editor-background-picker-dialog";
import { ImageEditorGenerationRecordsPanel } from "@/components/image-editor/image-editor-generation-records-panel";
import { ImageEditorPosterCanvasRightPanel } from "@/components/image-editor/image-editor-poster-canvas-right-panel";
import { ImageEditorPosterIdleRightPanel } from "@/components/image-editor/image-editor-poster-idle-right-panel";
import { ImageEditorPosterPagesPanel } from "@/components/image-editor/image-editor-poster-pages-panel";
import { ImageEditorPosterTemplatePanel } from "@/components/image-editor/image-editor-poster-template-panel";
import { ImageEditorPosterTemplateReplaceDialog } from "@/components/image-editor/image-editor-poster-template-replace-dialog";
import { ImageEditorToolRail } from "@/components/image-editor/image-editor-tool-rail";
import type { PosterTemplateReplaceMode } from "@/components/image-editor/image-editor-poster-template-replace-dialog";
import {
  createImageEditorPosterPage,
  duplicatePosterPage,
  insertPosterPageAfter,
  removePosterPage,
  type ImageEditorPosterPage,
} from "@/lib/image-editor-poster-pages";
import {
  appendImageEditorTextDocuments,
  fitPosterPagesForSession,
  mergeActivePosterPageSnapshot,
  parsePosterPageTextDocument,
  posterPageSessionImageMissing,
  slimPosterPagesForSession,
  type ImageEditorPosterPageLive,
} from "@/lib/image-editor-poster-page-snapshot";
import {
  clampPosterCanvasDimension,
  createSolidCanvasDataUrl,
  fitImageContainToCanvasDataUrl,
  fitImageCoverToCanvasDataUrl,
} from "@/lib/image-editor-blank-canvas";
import { imageEditorPosterTemplateSrc } from "@/lib/image-editor-poster-template-assets";
import type { ImageEditorPosterTemplatePick } from "@/lib/image-editor-poster-template-pick";
import { IMAGE_EDITOR_POSTER_TOOL_RAIL } from "@/lib/image-editor-tool-rail-meta";
import "@/components/image-editor/image-editor-theme.css";
import { EcomWorkspaceLayout } from "@/components/layout/ecom-workspace-layout";
import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";
import { IMAGE_UPLOAD_ACCEPT } from "@/lib/image-upload-utils";
import { submitImageProcessingEdit } from "@/lib/ecom-image-processing-api";
import { submitImageEditorLocalGrade } from "@/lib/image-editor-clear-grade-client";
import { ecomMediaFetchUrl } from "@/lib/ecom-media-download";
import {
  readImageEditorCustomPresets,
  writeImageEditorCustomPresets,
} from "@/lib/image-editor-presets";
import {
  persistableImageUrl,
  pickImageEditorPosterHydrationSnap,
  readImageEditorImageSession,
  sessionCutoutResultUrl,
  writeImageEditorImageSession,
  writeImageEditorPosterLocal,
  writeImageEditorSession,
  type ImageEditorLayerSession,
  type ImageEditorSessionSnapshot,
} from "@/lib/image-editor-persist";
import { placeImageInCanvas } from "@/lib/image-editor-frame-resize";
import { exportImageEditorFrame, renderImageEditorCropRegion, renderImageEditorFrame } from "@/lib/image-editor-render";
import { cropRectForRatio, fullImageCropRect, type ImageEditorCropRect } from "@/lib/image-editor-crop-rect";
import { takeImageEditorImportUrl } from "@/lib/image-editor-session";
import { stepRotateDeg } from "@/lib/image-editor-transform";
import {
  IMAGE_EDITOR_CORRECTION_DEFAULT,
  imageEditorCorrectionCss,
  isImageEditorCorrectionNeutral,
  renderImageEditorCorrection,
  type ImageEditorCorrection,
} from "@/lib/image-editor-correction";
import { compositeImageEditorBackground } from "@/lib/image-editor-place-asset";
import { cn } from "@/lib/utils";
import { useImageDropPaste } from "@/hooks/use-image-drop-paste";
import type {
  ImageEditorAdjustTab,
  ImageEditorPresetSize,
  ImageEditorShapeMaskId,
  ImageEditorToolId,
} from "@/lib/image-editor-types";
import {
  beginPosterTextEdit,
  bringImageEditorLayersToFront,
  imageEditorLayerInspectorKind,
  imageEditorLayerStackIds,
  posterRasterApplyPrompt,
  rememberPosterTextBaseline,
  applyTextLayerStyle,
  createImageEditorStickerLayer,
  createQuickTextLayer,
  duplicateImageEditorTextSelection,
  emptyImageEditorTextDocument,
  extractTextLayerStyle,
  isTextGrouped,
  layersSharingGroup,
  reorderImageEditorLayersByVisualOrder,
  toggleImageEditorLayerHidden,
  patchImageEditorTextExtras,
  patchImageEditorTextLayer,
  removeImageEditorTextSelection,
  syncTextDocumentExportSize,
  updateImageEditorTextContent,
  type ImageEditorTextDocument,
  type ImageEditorTextQuickKind,
  type ImageEditorTextStyleClipboard,
} from "@/lib/image-editor-text";
import { applyImageEditorFlower } from "@/lib/image-editor-text-flower";
import { flattenImageEditorTextLayers } from "@/lib/image-editor-flatten-text";
import {
  backfillImageEditorGenerationRecords,
  posterPageLooksMergedFlat,
  prepareGenerationRecordImageUrl,
  commitImageEditorGenerationRecord,
  readImageEditorGenerationRecords,
  removeImageEditorGenerationRecord,
  type ImageEditorGenerationRecord,
} from "@/lib/image-editor-generation-records";
import {
  createImageEditorTextFromTemplate,
  expandLegacyDecorGroups,
  expandLegacySellingGroups,
  imageEditorTextTemplateById,
  placeOriginalSellingPoster,
  placePosterTemplateFlat,
  placePosterTemplateFromDecompose,
  replaceSellingGroupWithDecompose,
} from "@/lib/image-editor-text-templates";
import {
  IMAGE_EDITOR_POSTER_EM,
  posterDecomposeBackgroundUrl,
  posterDecomposePackViable,
} from "@/lib/image-editor-poster-pieces";
import {
  ensurePosterMergedImageDecompose,
  ensurePosterTemplateDecompose,
  ensureSellingPosterDecompose,
} from "@/lib/image-editor-selling-decompose-api";
import {
  posterMergedImageDecomposePosterId,
  posterTemplateDecomposePosterId,
} from "@/lib/image-editor-poster-template-decompose-id";
import {
  generateImageEditorPosterProjectName,
  normalizePosterProjectNameInput,
} from "@/lib/image-editor-poster-project-name";
import { posterOverlayLayerIsBackground } from "@/lib/image-editor-poster-layer-bbox";
import {
  buildPosterLayerEditJobs,
  retouchPosterLayerApply,
  runPosterLayerEdits,
} from "@/lib/image-editor-poster-layer-edit";
import {
  cloneImageEditorTextDocument,
  pushImageEditorTextHistory,
} from "@/lib/image-editor-text-history";
import { messageFromImageProcessingError } from "@/lib/ecom-image-processing-client-error";
import {
  IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE,
  imageEditorMergeLayerAlertMessage,
  posterBlocksSwitchToImageEdit,
} from "@/lib/image-editor-merge-layer-guard";
import { useImageEditorSimulatedProgress } from "@/lib/use-image-editor-simulated-progress";
import { imageEditorStickerSrc } from "@/lib/image-editor-sticker-assets";
import {
  downloadImageEditorExport,
  type ImageEditorExportFormat,
} from "@/lib/image-editor-export";

function resolvePosterLayerReplaceUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  return imageEditorStickerSrc(trimmed);
}

async function urlToDataUrl(url: string): Promise<string> {
  if (url.startsWith("data:")) return url;
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    res = await fetch(ecomMediaFetchUrl(url), { credentials: "include" });
  }
  if (!res.ok) throw new Error("读取图片失败");
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.readAsDataURL(blob);
  });
}

/** 云端地址直接交给模型。浏览器拉跨域图会 Failed to fetch，不能先转成 data URL。 */
function imageEditSource(url: string): Promise<string> {
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return Promise.resolve(url);
  }
  return urlToDataUrl(url);
}

async function sampleImage(url: string): Promise<Uint8ClampedArray | null> {
  try {
    const res = await fetch(ecomMediaFetchUrl(url));
    if (!res.ok) return null;
    const bitmap = await createImageBitmap(await res.blob());
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, 48, 48);
    bitmap.close();
    return ctx.getImageData(0, 0, 48, 48).data;
  } catch {
    return null;
  }
}

/** 结果和原图几乎一样，视为没有识别到要消除的内容。 */
async function imagesNearlyUnchanged(before: string, after: string): Promise<boolean> {
  const [a, b] = await Promise.all([sampleImage(before), sampleImage(after)]);
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    diff += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
    diff += Math.abs((a[i + 1] ?? 0) - (b[i + 1] ?? 0));
    diff += Math.abs((a[i + 2] ?? 0) - (b[i + 2] ?? 0));
    n += 3;
  }
  return n > 0 && diff / n < 6;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const once = (cors: boolean) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("图片加载失败"));
      img.src = src;
    });
  // 部分结果图没有跨域头。匿名加载失败时再按普通图片读尺寸，避免未处理的拒绝把页面打断。
  return once(true).catch(() => once(false));
}

/** 从当前画面往回，最多保留 5 步。 */
const IMAGE_EDITOR_UNDO_STEPS = 5;

type HistoryEntry = {
  url: string;
  canvasW: number;
  canvasH: number;
  rotateDeg: number;
  flipH: boolean;
  flipV: boolean;
  offsetX: number;
  offsetY: number;
  shapeMask: ImageEditorShapeMaskId;
  crop: ImageEditorCropRect | null;
  correction: ImageEditorCorrection;
};

function historyEntriesEqual(a: HistoryEntry, b: HistoryEntry): boolean {
  const sameCrop = (p: ImageEditorCropRect | null, q: ImageEditorCropRect | null) => {
    if (!p && !q) return true;
    if (!p || !q) return false;
    return (
      Math.abs(p.x - q.x) < 1 &&
      Math.abs(p.y - q.y) < 1 &&
      Math.abs(p.w - q.w) < 1 &&
      Math.abs(p.h - q.h) < 1
    );
  };
  return (
    a.url === b.url &&
    a.canvasW === b.canvasW &&
    a.canvasH === b.canvasH &&
    a.rotateDeg === b.rotateDeg &&
    a.flipH === b.flipH &&
    a.flipV === b.flipV &&
    a.offsetX === b.offsetX &&
    a.offsetY === b.offsetY &&
    a.shapeMask === b.shapeMask &&
    sameCrop(a.crop, b.crop) &&
    a.correction.vertical === b.correction.vertical &&
    a.correction.horizontal === b.correction.horizontal &&
    a.correction.center === b.correction.center &&
    a.correction.rotate === b.correction.rotate
  );
}

const DEFAULT_CANVAS = 2048;
const CUTOUT_SUBJECT_IDS = new Set(["off", "portrait", "product", "icon", "apparel"]);

export type ImageEditorWorkspace = "image" | "poster";

/** 开发态 StrictMode 会双挂载；同标签页只提示一次「缺图」 */
let posterSessionMissingImageToastShown = false;

export function ImageEditorStudio({ workspace = "image" }: { workspace?: ImageEditorWorkspace }) {
  const pathname = usePathname();
  const posterWorkspace =
    pathname != null
      ? pathname.startsWith("/ecom/poster-design")
      : workspace === "poster";
  const searchParams = useSearchParams();
  const { alert, confirm, doubleConfirm, toast } = useDialogs();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<ImageEditorToolId>(posterWorkspace ? "pages" : "add");
  const [posterPages, setPosterPages] = useState<ImageEditorPosterPage[]>([]);
  const [posterActivePageId, setPosterActivePageId] = useState<string | null>(null);
  const posterActivePageIdRef = useRef<string | null>(null);
  posterActivePageIdRef.current = posterActivePageId;
  const [posterReplacePreset, setPosterReplacePreset] = useState<ImageEditorPosterTemplatePick | null>(null);
  const posterInitRef = useRef(false);
  const posterLiveRef = useRef<ImageEditorPosterPageLive>({
    canvasW: 1242,
    canvasH: 1656,
    imageUrl: null,
    displayUrl: null,
    bgPreviewUrl: null,
    textDoc: emptyImageEditorTextDocument(1242),
    selectedTextLayerId: null,
  });
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [adjustTab, setAdjustTab] = useState<ImageEditorAdjustTab>("resize");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);
  const [posterBgPreviewUrl, setPosterBgPreviewUrl] = useState<string | null>(null);
  const [naturalW, setNaturalW] = useState(0);
  const [naturalH, setNaturalH] = useState(0);
  const [canvasW, setCanvasW] = useState(2048);
  const [canvasH, setCanvasH] = useState(2048);
  const [canvasFitNonce, setCanvasFitNonce] = useState(0);
  const refitCanvasPreview = useCallback(() => {
    setCanvasFitNonce((n) => n + 1);
  }, []);
  const [lockAspect, setLockAspect] = useState(true);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [busy, setBusy] = useState(false);
  const [assetOpen, setAssetOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const historyIdxRef = useRef(-1);
  const historyRef = useRef<HistoryEntry[]>([]);
  const liveRef = useRef<HistoryEntry | null>(null);
  const stepTimerRef = useRef(0);
  const [adjustSectionOpen, setAdjustSectionOpen] = useState(true);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const baselineRef = useRef<{
    canvasW: number;
    canvasH: number;
    rotateDeg: number;
    flipH: boolean;
    flipV: boolean;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [erasePrompt, setErasePrompt] = useState("移除画面中的干扰物体");
  const [eraseTab, setEraseTab] = useState<"manual" | "ai">("ai");
  const [eraseBrush, setEraseBrush] = useState(25);
  const [eraseSelectTool, setEraseSelectTool] = useState<EraseSelectTool>("brush");
  const [eraseTargets, setEraseTargets] = useState<Record<string, boolean>>({});
  const [eraseRunning, setEraseRunning] = useState(false);
  const [eraseProgress, setEraseProgress] = useState(0);
  const [posterDecomposeRunning, setPosterDecomposeRunning] = useState(false);
  const [posterSplitTemplate, setPosterSplitTemplate] = useState<{
    posterId: string;
    templateSrc: string;
    sample: string;
  } | null>(null);
  const [generationRecords, setGenerationRecords] = useState<ImageEditorGenerationRecord[]>([]);
  const [posterProjectName, setPosterProjectName] = useState("");
  const generationRecordsSyncRef = useRef(0);
  const posterPersistFlushRef = useRef<(() => void) | null>(null);
  const { progress: posterDecomposeProgress, markComplete: markPosterDecomposeComplete } =
    useImageEditorSimulatedProgress(posterDecomposeRunning);
  const [posterLayerPrompts, setPosterLayerPrompts] = useState<Record<string, string>>({});
  const [posterLayerEditBusy, setPosterLayerEditBusy] = useState(false);
  const [posterLayerEditingId, setPosterLayerEditingId] = useState<string | null>(null);
  const [posterAssetPickOpen, setPosterAssetPickOpen] = useState(false);
  const posterAssetPickLayerRef = useRef<string | null>(null);
  const openLocalPosterTemplateRef = useRef<
    (src: string, mode: PosterTemplateReplaceMode) => Promise<void>
  >(async () => {});
  const localPosterReplaceSrcRef = useRef<string | null>(null);
  const [localPosterReplaceOpen, setLocalPosterReplaceOpen] = useState(false);
  const [posterBgPickLayerId, setPosterBgPickLayerId] = useState<string | null>(null);
  const posterLayerProjectIdRef = useRef<string | null>(null);
  const posterTextBaselineRef = useRef(
    new Map<string, { layer: ImageEditorTextDocument["overlay"]["layers"][number]; extras: ImageEditorTextDocument["extras"][string] }>(),
  );
  const [posterTextCopyDrafts, setPosterTextCopyDrafts] = useState<Record<string, string>>({});
  const posterTextHistoryRef = useRef<ImageEditorTextDocument[]>([]);
  const posterTextHistoryIdxRef = useRef(-1);
  const posterTextHistorySkipRef = useRef(false);
  const [posterTextHistoryIdx, setPosterTextHistoryIdx] = useState(-1);
  const [textDoc, setTextDoc] = useState<ImageEditorTextDocument>(() =>
    emptyImageEditorTextDocument(DEFAULT_CANVAS),
  );
  const [selectedTextLayerId, setSelectedTextLayerId] = useState<string | null>(null);
  const [selectionIds, setSelectionIds] = useState<string[]>([]);
  const [aiFlowerOpen, setAiFlowerOpen] = useState(false);
  const [editingTextLayerId, setEditingTextLayerId] = useState<string | null>(null);

  const pushPosterTextHistory = useCallback(
    (doc: ImageEditorTextDocument) => {
      if (!posterWorkspace) return;
      const { stack, idx } = pushImageEditorTextHistory(
        posterTextHistoryRef.current,
        posterTextHistoryIdxRef.current,
        doc,
        IMAGE_EDITOR_UNDO_STEPS,
      );
      posterTextHistoryRef.current = stack;
      posterTextHistoryIdxRef.current = idx;
      setPosterTextHistoryIdx(idx);
    },
    [posterWorkspace],
  );

  const restorePosterTextHistory = useCallback((idx: number) => {
    const snap = posterTextHistoryRef.current[idx];
    if (!snap) return;
    posterTextHistorySkipRef.current = true;
    posterTextHistoryIdxRef.current = idx;
    setPosterTextHistoryIdx(idx);
    setTextDoc(cloneImageEditorTextDocument(snap));
    setSelectedTextLayerId(null);
    setSelectionIds([]);
    queueMicrotask(() => {
      posterTextHistorySkipRef.current = false;
    });
  }, []);

  const [colorRunning, setColorRunning] = useState(false);
  const [colorProgress, setColorProgress] = useState(0);
  const [eraseNotice, setEraseNotice] = useState<string | null>(null);
  const eraseLayerRef = useRef<ImageEditorEraseLayerHandle>(null);
  const [cutoutOpen, setCutoutOpen] = useState(false);
  const [inpaintOpen, setInpaintOpen] = useState(false);
  const [outpaintOpen, setOutpaintOpen] = useState(false);
  const [layerOpen, setLayerOpen] = useState(false);
  const [layerSession, setLayerSession] = useState<ImageEditorLayerSession | null>(null);
  const [outpaintRatio, setOutpaintRatio] = useState<ImageEditorOutpaintRatioId>("original");
  const [outpaintScale, setOutpaintScale] = useState(IMAGE_EDITOR_OUTPAINT_SCALE_DEFAULT);
  const [aiGenOpen, setAiGenOpen] = useState(false);
  const toolBeforeCutoutRef = useRef<ImageEditorToolId>("adjust");
  const [cutoutSubject, setCutoutSubject] = useState("portrait");
  const [cutoutResultUrl, setCutoutResultUrl] = useState<string | null>(null);
  const [cutoutSaveRequest, setCutoutSaveRequest] = useState(0);
  const imageEditorModel = "doubao-seedream-5-5";
  const [hdMode, setHdMode] = useState<ImageEditorHdMode>("hd");
  const [hdKeepSize, setHdKeepSize] = useState(false);
  const [colorGradeId, setColorGradeId] = useState<string | null>(null);
  /** 本轮调色的原图。后续预设都从这张重做，不在上一次结果上叠加。 */
  const [colorSourceUrl, setColorSourceUrl] = useState<string | null>(null);
  const [compareBaseUrl, setCompareBaseUrl] = useState<string | null>(null);
  const imageUrlRef = useRef<string | null>(null);
  imageUrlRef.current = imageUrl;
  const colorSourceRef = useRef<string | null>(null);
  const colorSourceHistoryIdxRef = useRef<number | null>(null);
  const [colorGroup, setColorGroup] = useState<ImageEditorColorGroup | null>(null);
  const [colorPreviewCss, setColorPreviewCss] = useState<string | null>(null);
  const colorAdjustSeq = useRef(0);
  const colorAdjustBusy = useRef(false);
  const pendingColorAdjust = useRef<{ adjust: ColorAdjust; label: string } | null>(null);
  const lastColorAdjust = useRef<{ adjust: ColorAdjust; label: string } | null>(null);
  const [recolorArmed, setRecolorArmed] = useState(false);
  const [recolorBrush, setRecolorBrush] = useState(25);
  const recolorStrokesRef = useRef<ColorAdjustStroke[]>([]);
  const [recolorStrokeVersion, setRecolorStrokeVersion] = useState(0);

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [losslessResize, setLosslessResize] = useState(true);
  const [frameOffset, setFrameOffset] = useState({ x: 0, y: 0 });
  const frameOffsetRef = useRef(frameOffset);
  frameOffsetRef.current = frameOffset;
  const [customPresets, setCustomPresets] = useState<ImageEditorPresetSize[]>([]);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correction, setCorrection] = useState<ImageEditorCorrection>(IMAGE_EDITOR_CORRECTION_DEFAULT);
  const [shapeMask, setShapeMask] = useState<ImageEditorShapeMaskId>("none");
  const [canvasFrameDragging, setCanvasFrameDragging] = useState(false);
  const [baseDisplayUrl, setBaseDisplayUrl] = useState<string | null>(null);
  const [cropPreviewUrl, setCropPreviewUrl] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<ImageEditorCropRect | null>(null);
  const cropRectRef = useRef<ImageEditorCropRect | null>(null);
  const cropDraftRef = useRef<ImageEditorCropRect | null>(null);
  /** 当前 naturalW/H 属于哪张图。换图后，旧尺寸不能再参与裁切框和底图绘制。 */
  const naturalSrcRef = useRef<string | null>(null);
  cropRectRef.current = cropRect;
  const cropAlignedUrlRef = useRef<string | null>(null);
  const keepCutoutRef = useRef(false);
  const persistImageUrlRef = useRef<string | null>(null);
  const [sessionPersistUrl, setSessionPersistUrl] = useState<string | null>(null);
  liveRef.current = imageUrl
    ? {
        url: imageUrl,
        canvasW,
        canvasH,
        rotateDeg,
        flipH,
        flipV,
        offsetX: frameOffset.x,
        offsetY: frameOffset.y,
        shapeMask,
        crop: cropRect,
        correction,
      }
    : null;
  const hydratedWorkspaceRef = useRef<ImageEditorWorkspace | null>(null);
  const adjustDraftRef = useRef<{
    w: number;
    h: number;
    rotateDeg: number;
    flipH: boolean;
    flipV: boolean;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const textStyleClipboardRef = useRef<ImageEditorTextStyleClipboard | null>(null);
  const shapeDraftRef = useRef<{
    w: number;
    h: number;
    shape: ImageEditorShapeMaskId;
    rotateDeg: number;
    flipH: boolean;
    flipV: boolean;
  } | null>(null);
  useEffect(() => {
    if (!posterWorkspace || !imageUrl || posterTextHistorySkipRef.current) return;
    if (textDoc.overlay.layers.length === 0) return;
    const timer = window.setTimeout(() => pushPosterTextHistory(textDoc), 450);
    return () => window.clearTimeout(timer);
  }, [textDoc, imageUrl, posterWorkspace, pushPosterTextHistory]);

  const filterStyle = useMemo(
    () =>
      `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`,
    [brightness, contrast, saturate],
  );

  const rememberStep = useCallback((patch?: Partial<HistoryEntry>) => {
    window.clearTimeout(stepTimerRef.current);
    const live = liveRef.current;
    const url = patch?.url ?? live?.url;
    if (!url) return;
    const entry: HistoryEntry = {
      url,
      canvasW: patch?.canvasW ?? live?.canvasW ?? 0,
      canvasH: patch?.canvasH ?? live?.canvasH ?? 0,
      rotateDeg: patch?.rotateDeg ?? live?.rotateDeg ?? 0,
      flipH: patch?.flipH ?? live?.flipH ?? false,
      flipV: patch?.flipV ?? live?.flipV ?? false,
      offsetX: patch?.offsetX ?? live?.offsetX ?? 0,
      offsetY: patch?.offsetY ?? live?.offsetY ?? 0,
      shapeMask: patch?.shapeMask ?? live?.shapeMask ?? "none",
      crop: patch && Object.prototype.hasOwnProperty.call(patch, "crop") ? (patch.crop ?? null) : (live?.crop ?? null),
      correction: patch?.correction ?? live?.correction ?? IMAGE_EDITOR_CORRECTION_DEFAULT,
    };
    const head = historyRef.current[historyIdxRef.current];
    if (head && historyEntriesEqual(head, entry)) return;
    let nextIdx = historyIdxRef.current + 1;
    let next = [...historyRef.current.slice(0, nextIdx), entry];
    const maxEntries = IMAGE_EDITOR_UNDO_STEPS + 1;
    if (next.length > maxEntries) {
      const drop = next.length - maxEntries;
      next = next.slice(drop);
      nextIdx -= drop;
      if (colorSourceHistoryIdxRef.current != null) {
        colorSourceHistoryIdxRef.current -= drop;
      }
    }
    historyRef.current = next;
    historyIdxRef.current = nextIdx;
    setHistory(next);
    setHistoryIdx(nextIdx);
  }, []);

  const scheduleStep = useCallback(() => {
    window.clearTimeout(stepTimerRef.current);
    stepTimerRef.current = window.setTimeout(() => rememberStep(), 400);
  }, [rememberStep]);

  const blankCanvasUrlsRef = useRef(new Set<string>());
  const rememberBlankCanvas = useCallback((url: string) => {
    if (url) blankCanvasUrlsRef.current.add(url);
  }, []);

  const overlayPlacementReady =
    Boolean(imageUrl) || (posterWorkspace && canvasW >= 200 && canvasH >= 200);

  const ensureOverlayCanvasForPlacement = useCallback((): boolean => {
    if (imageUrl) return true;
    if (!posterWorkspace || canvasW < 200 || canvasH < 200) return false;
    const white = createSolidCanvasDataUrl(canvasW, canvasH);
    rememberBlankCanvas(white);
    setImageUrl(white);
    setDisplayUrl(white);
    setNaturalW(canvasW);
    setNaturalH(canvasH);
    persistImageUrlRef.current = white;
    setSessionPersistUrl(white);
    return true;
  }, [canvasH, canvasW, imageUrl, posterWorkspace, rememberBlankCanvas]);

  const applyUrl = useCallback(
    (url: string, w?: number, h?: number, opts?: { keepColorSource?: boolean; replaceSource?: boolean; keepLayer?: boolean }) => {
      const prev = imageUrlRef.current;
      const prevIsBlank = Boolean(prev && blankCanvasUrlsRef.current.has(prev));
      if (opts?.replaceSource) {
        setCompareBaseUrl(null);
        if (!opts.keepLayer) {
          setLayerOpen(false);
          setLayerSession(null);
        }
      } else if (!opts?.keepColorSource && prev && prev !== url && !prevIsBlank) {
        setCompareBaseUrl(prev);
      }
      if (!opts?.keepColorSource) {
        colorSourceRef.current = null;
        colorSourceHistoryIdxRef.current = null;
        setColorSourceUrl(null);
        setColorGradeId(null);
      }
      if (!keepCutoutRef.current) {
        setCutoutOpen(false);
        setCutoutResultUrl(null);
        setCutoutSubject("portrait");
      }
      setImageUrl(url);
      setDisplayUrl(url);
      setFrameOffset({ x: 0, y: 0 });
      setBaseDisplayUrl(null);
      setCropPreviewUrl(null);
      naturalSrcRef.current = null;
      setNaturalW(0);
      setNaturalH(0);
      void loadImage(url).then((img) => {
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        naturalSrcRef.current = url;
        setNaturalW(nw);
        setNaturalH(nh);
        const cw = w ?? nw;
        const ch = h ?? nh;
        setCanvasW(cw);
        setCanvasH(ch);
        refitCanvasPreview();
        baselineRef.current = {
          canvasW: cw,
          canvasH: ch,
          rotateDeg: 0,
          flipH: false,
          flipV: false,
          offsetX: 0,
          offsetY: 0,
        };
        cropAlignedUrlRef.current = url;
        const full = { x: 0, y: 0, w: nw, h: nh };
        cropRectRef.current = full;
        setCropRect(full);
        setRotateDeg(0);
        setFlipH(false);
        setFlipV(false);
        setShapeMask("none");
        setCorrection(IMAGE_EDITOR_CORRECTION_DEFAULT);
        rememberStep({
          url,
          canvasW: cw,
          canvasH: ch,
          rotateDeg: 0,
          flipH: false,
          flipV: false,
          offsetX: 0,
          offsetY: 0,
          shapeMask: "none",
          crop: { x: 0, y: 0, w: nw, h: nh },
          correction: IMAGE_EDITOR_CORRECTION_DEFAULT,
        });
      }).catch(() => {
        naturalSrcRef.current = url;
      });
      void persistableImageUrl(url).then(({ url: persisted, omitted }) => {
        if (omitted) {
          persistImageUrlRef.current = null;
          setSessionPersistUrl(null);
          return;
        }
        const next = persisted ?? url;
        persistImageUrlRef.current = next;
        setSessionPersistUrl(next);
      });
    },
    [rememberStep, refitCanvasPreview],
  );

  useEffect(() => {
    setCustomPresets(readImageEditorCustomPresets());
  }, []);

  const readPosterLive = useCallback((): ImageEditorPosterPageLive => {
    const live: ImageEditorPosterPageLive = {
      canvasW,
      canvasH,
      imageUrl,
      displayUrl,
      bgPreviewUrl: posterBgPreviewUrl,
      textDoc,
      selectedTextLayerId,
      projectName: posterProjectName || null,
    };
    posterLiveRef.current = live;
    return live;
  }, [canvasH, canvasW, displayUrl, imageUrl, posterBgPreviewUrl, posterProjectName, selectedTextLayerId, textDoc]);

  useEffect(() => {
    readPosterLive();
  }, [readPosterLive]);

  const restorePosterPageToStudio = useCallback(
    (page: ImageEditorPosterPage) => {
      setCanvasW(page.width);
      setCanvasH(page.height);
      let url = page.imageOmitted ? null : page.imageUrl;
      if (!url && page.width >= 200 && page.height >= 200) {
        const white = createSolidCanvasDataUrl(page.width, page.height);
        rememberBlankCanvas(white);
        url = white;
      }
      setImageUrl(url);
      setDisplayUrl(url);
      setPosterBgPreviewUrl(page.bgPreviewUrl ?? url);
      setPosterProjectName(page.projectName?.trim() ?? "");
      setTextDoc(parsePosterPageTextDocument(page));
      const sel = page.selectedTextLayerId ?? null;
      setSelectedTextLayerId(sel);
      setSelectionIds(sel ? [sel] : []);
      setEditingTextLayerId(null);
      setRotateDeg(0);
      setFlipH(false);
      setFlipV(false);
      setFrameOffset({ x: 0, y: 0 });
      setCropRect(null);
      setHistory([]);
      setHistoryIdx(-1);
      historyRef.current = [];
      historyIdxRef.current = -1;
      if (url) {
        void loadImage(url)
          .then((img) => {
            setNaturalW(img.naturalWidth);
            setNaturalH(img.naturalHeight);
          })
          .catch(() => {
            setNaturalW(page.width);
            setNaturalH(page.height);
          });
      } else {
        setNaturalW(page.width);
        setNaturalH(page.height);
      }
      refitCanvasPreview();
    },
    [refitCanvasPreview, rememberBlankCanvas],
  );

  useEffect(() => {
    const mode: ImageEditorWorkspace = posterWorkspace ? "poster" : "image";
    if (hydratedWorkspaceRef.current === mode) return;
    hydratedWorkspaceRef.current = mode;

    if (!posterWorkspace) {
      posterInitRef.current = false;
      setPosterPages([]);
      setPosterActivePageId(null);
      setPosterReplacePreset(null);
      setPosterSplitTemplate(null);
      setImageUrl(null);
      setDisplayUrl(null);
      setPosterBgPreviewUrl(null);
      setNaturalW(0);
      setNaturalH(0);
      setCompareBaseUrl(null);
      setSessionPersistUrl(null);
      persistImageUrlRef.current = null;
      setCutoutOpen(false);
      setLayerOpen(false);
      setLayerSession(null);
      setTextDoc(emptyImageEditorTextDocument(DEFAULT_CANVAS));
      setSelectedTextLayerId(null);
      setEditingTextLayerId(null);
    }

    const snap = posterWorkspace
      ? pickImageEditorPosterHydrationSnap()
      : readImageEditorImageSession();
    if (snap) {
      const posterToolIds = new Set(IMAGE_EDITOR_POSTER_TOOL_RAIL.map((t) => t.id));
      const panelAdd = !posterWorkspace && searchParams.get("panel") === "add";
      const posterOnlyTool = snap.tool === "pages" || snap.tool === "templates";
      const snapTool = !posterWorkspace && posterOnlyTool ? ("add" as const) : snap.tool;
      setTool(
        panelAdd ? "add" : posterWorkspace && !posterToolIds.has(snap.tool) ? "pages" : snapTool,
      );
      setAdjustTab(snap.adjustTab);
      const snapCanvasOk = snap.canvasW >= 200 && snap.canvasH >= 200;
      if (snapCanvasOk) {
        setCanvasW(snap.canvasW);
        setCanvasH(snap.canvasH);
      }
      setRotateDeg(snap.rotateDeg);
      setFlipH(snap.flipH);
      setFlipV(snap.flipV);
      setShapeMask(snap.shapeMask);
      setLosslessResize(snap.losslessResize);
      setLockAspect(snap.lockAspect);
      setCorrectionOpen(snap.correctionOpen);
      setCorrection({
        vertical: snap.correctVertical ?? 50,
        horizontal: snap.correctHorizontal ?? 50,
        center: snap.correctCenter ?? 50,
        rotate: snap.correctRotate ?? 0,
      });
      setBrightness(snap.brightness);
      setContrast(snap.contrast);
      setSaturate(snap.saturate);
      setErasePrompt(snap.erasePrompt);
      const cutoutSubjectOk = CUTOUT_SUBJECT_IDS.has(snap.cutoutSubject ?? "");
      setCutoutSubject(cutoutSubjectOk ? snap.cutoutSubject! : "portrait");
      setCutoutResultUrl(cutoutSubjectOk ? sessionCutoutResultUrl(snap.cutoutResultUrl) : null);
      if (snap.cutoutOpen && snap.imageUrl) setCutoutOpen(true);
      if (snap.outpaintRatio && isImageEditorOutpaintRatioId(snap.outpaintRatio)) {
        setOutpaintRatio(snap.outpaintRatio);
      }
      if (typeof snap.outpaintScale === "number") setOutpaintScale(snap.outpaintScale);
      if (snap.outpaintOpen && snap.imageUrl) setOutpaintOpen(true);
      const restoredCompare = sessionCutoutResultUrl(snap.compareBaseUrl);
      if (restoredCompare) setCompareBaseUrl(restoredCompare);
      if (
        posterWorkspace &&
        snap.workspace === "poster" &&
        Array.isArray(snap.posterPages) &&
        snap.posterPages.length > 0
      ) {
        posterInitRef.current = true;
        const records = readImageEditorGenerationRecords();
        const restoredPages = snap.posterPages.map((page) => {
          if (!posterPageSessionImageMissing(page)) return page;
          const record =
            records.find((row) => row.label && page.projectName && row.label === page.projectName) ??
            records[0];
          if (!record?.imageUrl) return page;
          const { imageOmitted: _omit, ...rest } = page;
          return { ...rest, imageUrl: record.imageUrl, width: record.width || page.width, height: record.height || page.height };
        });
        setPosterPages(restoredPages);
        const activeId = snap.posterActivePageId ?? restoredPages[0]!.id;
        setPosterActivePageId(activeId);
        const active = restoredPages.find((p) => p.id === activeId) ?? restoredPages[0]!;
        restorePosterPageToStudio(active);
        const missingPages = restoredPages.filter(posterPageSessionImageMissing);
        if (missingPages.length > 0 && !posterSessionMissingImageToastShown) {
          posterSessionMissingImageToastShown = true;
          toast({
            title: "部分页面大图未写入会话",
            message:
              missingPages.length === 1
                ? "该页成图没有留在本机会话里。可以在「我的 → 生成记录」里打开，或重新合并。"
                : `${missingPages.length} 页成图没有留在本机会话里。可以在「我的 → 生成记录」里打开，或重新合并。`,
          });
        }
        return;
      }

      if (!posterWorkspace && snap.textOverlayJson) {
        try {
          const overlay = JSON.parse(snap.textOverlayJson) as ImageEditorTextDocument["overlay"];
          const extras = snap.textExtrasJson
            ? (JSON.parse(snap.textExtrasJson) as ImageEditorTextDocument["extras"])
            : {};
          setTextDoc({ overlay, extras });
          setSelectedTextLayerId(snap.selectedTextLayerId ?? null);
          setEditingTextLayerId(null);
        } catch {
          setTextDoc(emptyImageEditorTextDocument(snapCanvasOk ? snap.canvasW : DEFAULT_CANVAS));
        }
      }
      if (snap.imageOmitted) {
        toast({
          title: "会话图片未保存",
          message: "图片过大未写入会话，请重新上传或粘贴。",
        });
      } else if (snap.imageUrl && !posterWorkspace) {
        persistImageUrlRef.current = snap.imageUrl;
        setSessionPersistUrl(snap.imageUrl);
        keepCutoutRef.current = true;
        applyUrl(
          snap.imageUrl,
          snapCanvasOk ? snap.canvasW : undefined,
          snapCanvasOk ? snap.canvasH : undefined,
          { replaceSource: !restoredCompare, keepLayer: true },
        );
        if (snap.layerSession?.stack?.background?.url) setLayerSession(snap.layerSession);
        if (snap.layerOpen && snap.layerSession?.stack?.background?.url) {
          setLayerOpen(true);
          setTool("more");
        }
        setFrameOffset({
          x: Number.isFinite(snap.frameOffsetX) ? snap.frameOffsetX! : 0,
          y: Number.isFinite(snap.frameOffsetY) ? snap.frameOffsetY! : 0,
        });
        keepCutoutRef.current = false;
      }
      return;
    }
    const imported = takeImageEditorImportUrl();
    if (imported && !posterWorkspace) applyUrl(imported, undefined, undefined, { replaceSource: true });
    if (!snap && !posterWorkspace) {
      setTool(searchParams.get("panel") === "add" ? "add" : "add");
    }
  }, [applyUrl, posterWorkspace, restorePosterPageToStudio, searchParams, toast]);

  useEffect(() => {
    if (posterWorkspace) return;
    if (tool === "pages" || tool === "templates") setTool("add");
  }, [posterWorkspace, tool]);

  const panelParam = searchParams.get("panel");
  const panelAddAppliedRef = useRef(false);
  useEffect(() => {
    if (posterWorkspace) {
      panelAddAppliedRef.current = false;
      return;
    }
    if (panelParam !== "add" || panelAddAppliedRef.current) return;
    panelAddAppliedRef.current = true;
    setLeftPanelOpen(true);
    setTool("add");
  }, [posterWorkspace, panelParam]);

  useEffect(() => {
    if (!posterWorkspace) return;
    setGenerationRecords(readImageEditorGenerationRecords());
  }, [posterWorkspace]);

  useEffect(() => {
    if (!posterWorkspace || posterInitRef.current) return;
    posterInitRef.current = true;
    const page = createImageEditorPosterPage();
    setPosterPages([page]);
    setPosterActivePageId(page.id);
    setCanvasW(page.width);
    setCanvasH(page.height);
    setImageUrl(null);
    setDisplayUrl(null);
    setNaturalW(0);
    setNaturalH(0);
    setTool("pages");
  }, [posterWorkspace]);

  useEffect(() => {
    if (tool !== "adjust") {
      adjustDraftRef.current = null;
      return;
    }
    if (!imageUrl || naturalW < 1 || naturalH < 1 || adjustDraftRef.current) return;
    adjustDraftRef.current = {
      w: naturalW,
      h: naturalH,
      rotateDeg,
      flipH,
      flipV,
      offsetX: frameOffsetRef.current.x,
      offsetY: frameOffsetRef.current.y,
    };
  }, [tool, imageUrl, naturalW, naturalH, rotateDeg, flipH, flipV]);

  const shapeOverlay =
    tool === "adjust" && Boolean(imageUrl) && shapeMask !== "none";

  /** 比例裁剪与尺寸调整只在「裁剪/旋转/尺寸」展开时生效 */
  const cropSectionActive =
    tool === "adjust" && Boolean(imageUrl) && adjustSectionOpen && !correctionOpen;

  const canvasCropInteract = cropSectionActive && adjustTab === "ratio";

  const resizeInteract =
    cropSectionActive && (adjustTab === "resize" || adjustTab === "shape");

  const correctionInteract = tool === "adjust" && Boolean(imageUrl) && correctionOpen;

  const canvasFrameInteract = canvasCropInteract;

  const previewShapeMask = cropSectionActive && shapeOverlay ? shapeMask : "none";

  /** 编辑中只叠蒙版压暗，确定时再写入裁切 */
  const previewClipInRender = "none" as const;

  const activeFilterStyle =
    brightness !== 100 || contrast !== 100 || saturate !== 100 ? filterStyle : undefined;
  const stageFilterStyle = [activeFilterStyle, colorPreviewCss].filter(Boolean).join(" ") || undefined;
  const colorFrameUrl = colorPreviewCss && colorSourceUrl ? colorSourceUrl : imageUrl;

  useEffect(() => {
    if (!colorFrameUrl) {
      setDisplayUrl(null);
      setBaseDisplayUrl(null);
      setCropPreviewUrl(null);
      return;
    }
    if (canvasFrameInteract) return;

    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      void renderImageEditorFrame(colorFrameUrl, {
        canvasW,
        canvasH,
        rotateDeg,
        flipH,
        flipV,
        shapeMask: previewClipInRender,
        fitInside: losslessResize,
        stretch: false,
        filterStyle: activeFilterStyle,
        previewMaxEdge: 1600,
      })
        .then((url) => {
          if (!cancelled) setDisplayUrl(url);
        })
        .catch(() => {
          if (!cancelled) setDisplayUrl(colorFrameUrl);
        });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [
    colorFrameUrl,
    canvasW,
    canvasH,
    rotateDeg,
    flipH,
    flipV,
    previewClipInRender,
    losslessResize,
    activeFilterStyle,
    canvasFrameInteract,
    adjustTab,
  ]);

  const textInteract =
    overlayPlacementReady &&
    !canvasFrameInteract &&
    !resizeInteract &&
    (tool === "text" ||
      tool === "add" ||
      tool === "templates" ||
      textDoc.overlay.layers.length > 0);
  const textExportW = naturalW > 0 ? naturalW : canvasW;
  const textExportH = naturalH > 0 ? naturalH : canvasH;
  const selectedTextLayer = textDoc.overlay.layers.find((l) => l.id === selectedTextLayerId);
  const resolvedCompareUrl = useMemo(() => {
    const blankCanvas = (url: string | null | undefined) =>
      Boolean(
        url &&
          canvasW > 0 &&
          canvasH > 0 &&
          url.startsWith("data:image/png") &&
          url === createSolidCanvasDataUrl(canvasW, canvasH),
      );
    if (colorSourceUrl && colorSourceUrl !== imageUrl && !blankCanvas(colorSourceUrl)) return colorSourceUrl;
    if (compareBaseUrl && compareBaseUrl !== imageUrl && !blankCanvas(compareBaseUrl)) return compareBaseUrl;
    if (
      posterWorkspace &&
      posterSplitTemplate?.templateSrc &&
      posterSplitTemplate.templateSrc !== (displayUrl ?? imageUrl)
    ) {
      return posterSplitTemplate.templateSrc;
    }
    return null;
  }, [canvasH, canvasW, colorSourceUrl, compareBaseUrl, displayUrl, imageUrl, posterSplitTemplate, posterWorkspace]);
  const compareDisabled =
    !resolvedCompareUrl || (!posterWorkspace && textDoc.overlay.layers.length > 0);

  useEffect(() => {
    setTextDoc((d) => syncTextDocumentExportSize(d, textExportW));
  }, [textExportW]);

  const legacySellingIds = textDoc.overlay.layers
    .filter((layer) => layer.text.includes("\n") && textDoc.extras[layer.id]?.templateId?.startsWith("selling-") && !textDoc.extras[layer.id]?.groupId)
    .map((layer) => layer.id)
    .join(",");
  useEffect(() => {
    if (!legacySellingIds) return;
    const result = expandLegacySellingGroups(textDoc, textExportH);
    if (result.doc === textDoc) return;
    setTextDoc(result.doc);
    setSelectedTextLayerId((id) => (id && result.replaced[id]) || id);
  }, [legacySellingIds, textDoc, textExportH]);

  const legacyDecorIds = textDoc.overlay.layers
    .filter((layer) => {
      const extras = textDoc.extras[layer.id];
      return Boolean(extras?.templateId) && !extras?.groupId && !extras?.role && !extras?.mark;
    })
    .map((layer) => layer.id)
    .join(",");
  useEffect(() => {
    if (!legacyDecorIds) return;
    const result = expandLegacyDecorGroups(textDoc);
    if (result.doc === textDoc) return;
    setTextDoc(result.doc);
    setSelectedTextLayerId((id) => (id && result.replaced[id]) || id);
  }, [legacyDecorIds, textDoc]);

  useEffect(() => {
    if (tool !== "text") setEditingTextLayerId(null);
  }, [tool]);

  const membersOf = useCallback(
    (id: string) => {
      const extras = textDoc.extras[id];
      if (isTextGrouped(extras) && extras?.groupId) {
        return layersSharingGroup(textDoc.overlay.layers, textDoc.extras, extras.groupId).map((layer) => layer.id);
      }
      return [id];
    },
    [textDoc],
  );

  const handleSelectTextLayer = useCallback(
    (id: string | null, extra?: { additive?: boolean }) => {
      const prev = selectedTextLayerId;
      if (id && id !== prev && textStyleClipboardRef.current && !extra?.additive) {
        const clip = textStyleClipboardRef.current;
        setTextDoc((d) => applyTextLayerStyle(d, id, clip));
        textStyleClipboardRef.current = null;
        toast({ title: "已套用样式", variant: "success" });
      }
      if (!id) {
        setSelectedTextLayerId(null);
        setSelectionIds([]);
        setEditingTextLayerId(null);
        return;
      }
      const members = membersOf(id);
      if (extra?.additive) {
        setSelectionIds((current) => {
          const base = current.length ? current : prev ? membersOf(prev) : [];
          const hasAll = members.every((member) => base.includes(member));
          const next = hasAll ? base.filter((member) => !members.includes(member)) : [...base, ...members.filter((member) => !base.includes(member))];
          return next.length ? next : members;
        });
      } else {
        setSelectionIds(members);
      }
      setSelectedTextLayerId(id);
      if (!extra?.additive) setEditingTextLayerId(null);
    },
    [membersOf, selectedTextLayerId, toast],
  );

  const handleEditTextLayer = useCallback(
    (id: string | null) => {
      if (id) {
        const extras = textDoc.extras[id];
        if (extras?.posterSrc && imageEditorLayerInspectorKind(extras) === "text") {
          setSelectedTextLayerId(id);
          setSelectionIds(membersOf(id));
          setEditingTextLayerId(null);
          return;
        }
      }
      setEditingTextLayerId(id);
      if (id) {
        setSelectedTextLayerId(id);
        setSelectionIds(membersOf(id));
      }
    },
    [membersOf, textDoc.extras],
  );

  const applyPosterTextParams = useCallback(
    async (
      id: string,
      text: string,
      baseline: { layer: ImageEditorTextDocument["overlay"]["layers"][number]; extras: ImageEditorTextDocument["extras"][string] },
    ) => {
      const layer = textDoc.overlay.layers.find((item) => item.id === id);
      const extras = textDoc.extras[id];
      const src = extras?.posterSrc?.trim();
      if (!layer || !src) return;
      const plan = posterRasterApplyPrompt(baseline.layer, layer, baseline.extras, extras, text);
      if (!plan) return;
      setPosterLayerEditBusy(true);
      setPosterLayerEditingId(id);
      try {
        const { posterSrc, projectId } = await retouchPosterLayerApply({
          posterSrc: src,
          prompt: plan.prompt,
          keepShape: plan.keepShape,
          projectId: posterLayerProjectIdRef.current,
        });
        posterLayerProjectIdRef.current = projectId;
        const live = posterLiveRef.current.textDoc;
        if (!live.overlay.layers.some((item) => item.id === id)) return;
        let next = live;
        if (plan.text) next = beginPosterTextEdit(next, id, plan.text) ?? next;
        next = patchImageEditorTextExtras(next, id, { posterSrc, sellingDecomposed: true });
        posterTextHistorySkipRef.current = true;
        setTextDoc(next);
        pushPosterTextHistory(next);
        queueMicrotask(() => {
          posterTextHistorySkipRef.current = false;
        });
        toast({ title: "已重绘文字", message: "这一层已按右栏参数换成新的透明字图。", variant: "success" });
      } catch (error) {
        await alert({
          title: "没有改成",
          message: messageFromImageProcessingError(error),
          variant: "error",
        });
      } finally {
        setPosterLayerEditBusy(false);
        setPosterLayerEditingId(null);
      }
    },
    [alert, pushPosterTextHistory, textDoc, toast],
  );

  const onCopyTextStyle = useCallback(
    (id: string) => {
      const layer = textDoc.overlay.layers.find((l) => l.id === id);
      if (!layer) return;
      textStyleClipboardRef.current = extractTextLayerStyle(layer, textDoc.extras[id]);
      toast({ title: "已复制样式", message: "选中其他文字块即可套用" });
    },
    [textDoc, toast],
  );

  const deleteTextSelection = useCallback((id: string) => {
    setTextDoc((d) => removeImageEditorTextSelection(d, id));
    setSelectedTextLayerId((cur) => (cur === id ? null : cur));
    setEditingTextLayerId((cur) => (cur === id ? null : cur));
  }, []);

  const mergeTextSelection = useCallback(async () => {
    const id = selectedTextLayerId;
    const src = displayUrl ?? imageUrl;
    if (!id || !src || naturalW < 1 || naturalH < 1) throw new Error("当前没有可合并的图片");
    const extras = textDoc.extras[id];
    const ids = selectionIds.length
      ? selectionIds
      : isTextGrouped(extras) && extras?.groupId
        ? layersSharingGroup(textDoc.overlay.layers, textDoc.extras, extras.groupId).map((layer) => layer.id)
        : [id];
    const url = await flattenImageEditorTextLayers(src, naturalW, naturalH, ids);
    applyUrl(url, naturalW, naturalH);
    setTextDoc((d) => ids.reduce((doc, layerId) => removeImageEditorTextSelection(doc, layerId), d));
    setSelectedTextLayerId(null);
    setSelectionIds([]);
    setEditingTextLayerId(null);
    const saved = await commitImageEditorGenerationRecord({
      imageUrl: url,
      width: naturalW,
      height: naturalH,
      label: normalizePosterProjectNameInput(posterProjectName) || "合并图层",
    });
    if (saved) setGenerationRecords(saved);
  }, [applyUrl, displayUrl, imageUrl, naturalH, naturalW, posterProjectName, selectedTextLayerId, selectionIds, textDoc]);

  const mergeAllOverlayLayers = useCallback(async () => {
    const src = displayUrl ?? imageUrl;
    const ids = textDoc.overlay.layers
      .filter((layer) => !textDoc.extras[layer.id]?.layerHidden)
      .map((layer) => layer.id);
    if (!src || ids.length === 0) {
      await alert({ title: "无需合并", message: "当前没有可合并的叠层。" });
      return;
    }
    const ok = await confirm({
      title: "合并图层",
      message: "将全部叠层合并为一张图。合并后不能再单独编辑各图层。",
      confirmLabel: "合并",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const url = await flattenImageEditorTextLayers(src, textExportW, textExportH, ids);
      applyUrl(url, textExportW, textExportH);
      const cleared = syncTextDocumentExportSize(emptyImageEditorTextDocument(textExportW), textExportW);
      posterTextHistorySkipRef.current = true;
      setTextDoc(cleared);
      pushPosterTextHistory(cleared);
      queueMicrotask(() => {
        posterTextHistorySkipRef.current = false;
      });
      setPosterBgPreviewUrl(null);
      setSelectedTextLayerId(null);
      setSelectionIds([]);
      setEditingTextLayerId(null);
      const saved = await commitImageEditorGenerationRecord({
        imageUrl: url,
        width: textExportW,
        height: textExportH,
        label: normalizePosterProjectNameInput(posterProjectName) || "合并图层",
      });
      if (saved) setGenerationRecords(saved);
      toast({
        title: "已合并图层",
        message: saved
          ? "成图已放进「我的 → 生成记录」。"
          : "叠层已写入画布，生成记录没有写入。",
        variant: "success",
      });
    } catch (error) {
      await alert({
        title: "合并失败",
        message: error instanceof Error ? error.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }, [
    alert,
    applyUrl,
    confirm,
    displayUrl,
    imageUrl,
    pushPosterTextHistory,
    textDoc.overlay.layers,
    textExportH,
    textExportW,
    posterProjectName,
    toast,
  ]);

  const onPosterProjectNameChange = useCallback(
    (value: string) => {
      const normalized = normalizePosterProjectNameInput(value);
      setPosterProjectName(normalized);
      setPosterPages((pages) => {
        const activeId = posterActivePageId ?? pages[0]?.id ?? null;
        if (!activeId) return pages;
        return pages.map((p) => (p.id === activeId ? { ...p, projectName: normalized || null } : p));
      });
    },
    [posterActivePageId],
  );

  const splitAllOverlayLayers = useCallback(async () => {
    if (!posterWorkspace || !imageUrl) return;
    if (textDoc.overlay.layers.length > 0) {
      await alert({
        title: "请先合并",
        message: "拆分用于把已合并的成图恢复为可编辑分层；当前仍有叠层时请使用右侧图层列表。",
      });
      return;
    }
    const canvasSrc = displayUrl ?? imageUrl;
    if (!canvasSrc) {
      await alert({ title: "无法拆分", message: "当前没有可拆分的成图。", variant: "error" });
      return;
    }
    const ok = await confirm({
      title: "拆分为图层",
      message:
        "将按当前画布上的合并成图重新 AI 拆层；图层结构可能与首次套用模板时不同，但画面内容与当前成图一致。",
      confirmLabel: "拆分",
    });
    if (!ok) return;
    setBusy(true);
    setPosterDecomposeRunning(true);
    try {
      const decomposePosterId = posterMergedImageDecomposePosterId();
      const pack = await ensurePosterMergedImageDecompose(decomposePosterId, canvasSrc);
      markPosterDecomposeComplete();
      if (!posterDecomposePackViable(pack)) {
        throw new Error("拆层结果不完整，请换模板或稍后重试");
      }
      const w = canvasW;
      const h = canvasH;
      const synced = syncTextDocumentExportSize(emptyImageEditorTextDocument(w), w);
      const placed = placePosterTemplateFromDecompose(synced, {
        sample: posterSplitTemplate?.sample || posterProjectName || "海报",
        posterId: decomposePosterId,
        imgW: pack.imgW,
        imgH: pack.imgH,
        layers: pack.layers,
        exportW: w,
        exportH: h,
        layersOnlyCanvas: true,
        templateFallbackSrc: posterSplitTemplate?.templateSrc || canvasSrc,
      });
      if (!placed.layerIds.length) throw new Error("未生成可编辑图层");
      const whiteCanvas = createSolidCanvasDataUrl(w, h);
      rememberBlankCanvas(whiteCanvas);
      setImageUrl(whiteCanvas);
      setDisplayUrl(whiteCanvas);
      persistImageUrlRef.current = whiteCanvas;
      setSessionPersistUrl(whiteCanvas);
      setNaturalW(w);
      setNaturalH(h);
      posterTextHistorySkipRef.current = true;
      setTextDoc(placed.doc);
      pushPosterTextHistory(placed.doc);
      queueMicrotask(() => {
        posterTextHistorySkipRef.current = false;
      });
      setPosterBgPreviewUrl(posterDecomposeBackgroundUrl(pack, canvasSrc));
      setSelectedTextLayerId(null);
      setSelectionIds([]);
      setEditingTextLayerId(null);
      toast({
        title: "已拆分为图层",
        message: "可继续在画布与右侧图层中编辑；也可再次合并。",
        variant: "success",
      });
    } catch (error) {
      await alert({
        title: "拆分失败",
        message: error instanceof Error ? error.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setPosterDecomposeRunning(false);
      setBusy(false);
    }
  }, [
    alert,
    canvasH,
    canvasW,
    confirm,
    displayUrl,
    imageUrl,
    markPosterDecomposeComplete,
    posterSplitTemplate,
    posterWorkspace,
    pushPosterTextHistory,
    textDoc.overlay.layers.length,
    toast,
  ]);

  const loadGenerationRecord = useCallback(
    (record: ImageEditorGenerationRecord) => {
      applyUrl(record.imageUrl, record.width, record.height);
      const cleared = syncTextDocumentExportSize(emptyImageEditorTextDocument(record.width), record.width);
      posterTextHistorySkipRef.current = true;
      setTextDoc(cleared);
      pushPosterTextHistory(cleared);
      queueMicrotask(() => {
        posterTextHistorySkipRef.current = false;
      });
      setPosterBgPreviewUrl(null);
      setSelectedTextLayerId(null);
      setSelectionIds([]);
      setEditingTextLayerId(null);
      toast({ title: "已载入生成记录", variant: "success" });
    },
    [applyUrl, pushPosterTextHistory, toast],
  );

  const removeGenerationRecord = useCallback(
    async (id: string) => {
      const ok = await confirm({
        title: "移除生成记录",
        message: "仅从「生成记录」列表中移除，不影响当前画布。",
        confirmLabel: "移除",
      });
      if (!ok) return;
      setGenerationRecords(removeImageEditorGenerationRecord(id));
    },
    [confirm],
  );

  useEffect(() => {
    if (!posterWorkspace) return;
    const runId = (generationRecordsSyncRef.current += 1);
    const run = async () => {
      const candidates: Array<{
        imageUrl: string;
        width: number;
        height: number;
        label?: string;
      }> = [];
      const pushCandidate = async (
        raw: string | null | undefined,
        width: number,
        height: number,
        label: string,
      ) => {
        if (!raw?.trim()) return;
        const prepared =
          raw.length > 2_800_000 ? await prepareGenerationRecordImageUrl(raw) : raw;
        if (!prepared) return;
        candidates.push({ imageUrl: prepared, width, height, label });
      };
      if (imageUrl && textDoc.overlay.layers.length === 0) {
        await pushCandidate(
          displayUrl ?? imageUrl ?? sessionPersistUrl,
          canvasW,
          canvasH,
          normalizePosterProjectNameInput(posterProjectName) || "当前画布",
        );
      }
      for (const page of posterPages) {
        if (!posterPageLooksMergedFlat(page)) continue;
        await pushCandidate(
          page.imageUrl,
          page.width,
          page.height,
          normalizePosterProjectNameInput(page.projectName ?? "") || "海报页面",
        );
      }
      if (runId !== generationRecordsSyncRef.current) return;
      const synced = backfillImageEditorGenerationRecords(candidates);
      setGenerationRecords(synced.length ? synced : readImageEditorGenerationRecords());
    };
    void run();
  }, [
    canvasH,
    canvasW,
    displayUrl,
    imageUrl,
    posterPages,
    posterProjectName,
    posterWorkspace,
    sessionPersistUrl,
    textDoc.overlay.layers.length,
  ]);

  const exportImageEditor = useCallback(
    async (format: ImageEditorExportFormat, intent: "save" | "download") => {
      if (cutoutOpen) {
        setCutoutSaveRequest((n) => n + 1);
        return;
      }
      if (!imageUrl) return;
      setBusy(true);
      try {
        await downloadImageEditorExport({
          imageUrl,
          displayUrl,
          exportW: textExportW,
          exportH: textExportH,
          textDoc,
          format,
          filenamePrefix: intent === "save" ? "ecom-save" : "ecom-edit",
        });
        toast({
          title: intent === "save" ? "已保存到本机" : "已开始下载",
          message:
            format === "psd"
              ? "PSD 含分层，可用 Photoshop 打开继续编辑。"
              : `已导出 ${format.toUpperCase()} 文件。`,
          variant: "success",
        });
      } catch (error) {
        await alert({
          title: "导出失败",
          message: error instanceof Error ? error.message : "请稍后重试",
          variant: "error",
        });
      } finally {
        setBusy(false);
      }
    },
    [alert, cutoutOpen, displayUrl, imageUrl, textDoc, textExportH, textExportW, toast],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      if (!textInteract || !selectedTextLayerId || editingTextLayerId) return;
      if (document.querySelector("[role='dialog']")) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      deleteTextSelection(selectedTextLayerId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleteTextSelection, editingTextLayerId, selectedTextLayerId, textInteract]);

  const onTextAiFlower = useCallback((id: string) => {
    setSelectedTextLayerId(id);
    setTool("text");
    setAiFlowerOpen(true);
  }, []);

  const onPickTextTemplate = useCallback(
    (templateId: string) => {
      if (!ensureOverlayCanvasForPlacement()) {
        void alert({
          title: "无法添加文字",
          message: posterWorkspace ? "请先确认画布尺寸，或从「模板」套用一页。" : "请先打开或上传一张图片。",
          variant: "error",
        });
        return;
      }
      setTool("text");
      setAiFlowerOpen(false);
      const template = imageEditorTextTemplateById(templateId);
      if (template?.poster) {
        const posterSrc = template.poster;
        const posterId = posterSrc.match(/(\d{10})\.png$/)?.[1];
        const img = new Image();
        img.onload = () => {
          let primary = "";
          let ids: string[] = [];
          setTextDoc((prev) => {
            const synced = syncTextDocumentExportSize(prev, textExportW);
            const placed = placeOriginalSellingPoster(synced, {
              src: posterSrc,
              imgW: img.naturalWidth,
              imgH: img.naturalHeight,
              exportW: textExportW,
              exportH: textExportH,
              posterId,
            });
            primary = placed.layerId;
            ids = placed.layerIds;
            return bringImageEditorLayersToFront(placed.doc, placed.layerIds);
          });
          setSelectedTextLayerId(primary || null);
          setSelectionIds(ids);
          setEditingTextLayerId(null);
          toast({ title: "已添加文字", message: "可在中栏画布拖动与编辑。", variant: "success" });
        };
        img.onerror = () => {
          void alert({ title: "无法添加卖点", message: "这张卖点图没有加载成功。", variant: "error" });
        };
        img.src = posterSrc;
        return;
      }
      setTextDoc((prev) => {
        const synced = syncTextDocumentExportSize(prev, textExportW);
        const { doc, layerId } = createImageEditorTextFromTemplate(synced, templateId, textExportW, textExportH);
        const stackIds = imageEditorLayerStackIds(doc, layerId);
        setSelectedTextLayerId(layerId);
        setSelectionIds(stackIds);
        setEditingTextLayerId(null);
        return bringImageEditorLayersToFront(doc, stackIds);
      });
      toast({ title: "已添加文字", message: "可在中栏画布拖动与编辑。", variant: "success" });
    },
    [alert, ensureOverlayCanvasForPlacement, posterWorkspace, textExportH, textExportW, toast],
  );

  const onUngroupSelling = useCallback(
    async (posterId: string, groupId: string) => {
      try {
        const pack = await ensureSellingPosterDecompose(posterId);
        let primary = "";
        let ids: string[] = [];
        setTextDoc((prev) => {
          const placed = replaceSellingGroupWithDecompose(prev, {
            groupId,
            sample: "商品卖点",
            imgW: pack.imgW,
            imgH: pack.imgH,
            layers: pack.layers,
            exportW: textExportW,
            exportH: textExportH,
          });
          primary = placed.layerId;
          ids = placed.layerIds;
          return placed.layerIds.length ? placed.doc : prev;
        });
        if (primary) {
          setSelectedTextLayerId(primary);
          setSelectionIds(ids);
          setEditingTextLayerId(null);
        }
      } catch (e) {
        const message = e instanceof Error ? e.message : "这张卖点没有拆开";
        await alert({ title: "无法取消组合", message, variant: "error" });
      }
    },
    [alert, textExportH, textExportW],
  );

  const onAddQuickText = useCallback(
    (kind: ImageEditorTextQuickKind) => {
      if (!ensureOverlayCanvasForPlacement()) {
        void alert({
          title: "无法添加文字",
          message: posterWorkspace ? "请先确认画布尺寸，或从「模板」套用一页。" : "请先打开或上传一张图片。",
          variant: "error",
        });
        return;
      }
      setTextDoc((prev) => {
        const synced = syncTextDocumentExportSize(prev, textExportW);
        const { doc, layerId } = createQuickTextLayer(synced, kind, textExportW, textExportH);
        const stackIds = imageEditorLayerStackIds(doc, layerId);
        setSelectedTextLayerId(layerId);
        setSelectionIds(stackIds);
        setEditingTextLayerId(layerId);
        return bringImageEditorLayersToFront(doc, stackIds);
      });
    },
    [alert, ensureOverlayCanvasForPlacement, posterWorkspace, textExportH, textExportW],
  );

  /** 裁切交互：底图固定在原图档（仅旋转/滤镜），不随裁切框缩放 */
  useEffect(() => {
    if (!imageUrl || !canvasFrameInteract || naturalW < 1 || naturalSrcRef.current !== imageUrl) {
      setBaseDisplayUrl(null);
      return;
    }
    let cancelled = false;
    void renderImageEditorFrame(imageUrl, {
      canvasW: naturalW,
      canvasH: naturalH,
      rotateDeg,
      flipH,
      flipV,
      shapeMask: "none",
      fitInside: true,
      filterStyle: activeFilterStyle,
      previewMaxEdge: 1600,
    })
      .then((url) => {
        if (!cancelled) setBaseDisplayUrl(url);
      })
      .catch(() => {
        if (!cancelled) setBaseDisplayUrl(imageUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [
    imageUrl,
    canvasFrameInteract,
    naturalW,
    naturalH,
    rotateDeg,
    flipH,
    flipV,
    activeFilterStyle,
  ]);

  /** 拖拽中清掉裁切预览，避免白底结果盖住原图。 */
  useEffect(() => {
    if (!canvasFrameInteract) setCropPreviewUrl(null);
  }, [canvasFrameInteract]);

  useEffect(() => {
    if (!canvasCropInteract) {
      cropDraftRef.current = null;
      return;
    }
    if (!cropDraftRef.current && cropRect) {
      cropDraftRef.current = { ...cropRect };
    }
  }, [canvasCropInteract, cropRect]);

  useEffect(() => {
    if (naturalW < 1 || naturalH < 1) return;
    setFrameOffset((prev) => {
      const next = placeImageInCanvas({
        canvasW,
        canvasH,
        imageW: naturalW,
        imageH: naturalH,
        fitInside: losslessResize,
        offsetX: prev.x,
        offsetY: prev.y,
      });
      if (next.offsetX === prev.x && next.offsetY === prev.y) return prev;
      return { x: next.offsetX, y: next.offsetY };
    });
  }, [canvasH, canvasW, losslessResize, naturalH, naturalW]);

  const onCanvasFrameResize = useCallback((w: number, h: number) => {
    setCanvasW(w);
    setCanvasH(h);
  }, []);

  const onCanvasDragActiveChange = useCallback((active: boolean) => {
    setCanvasFrameDragging(active);
    if (active) setCropPreviewUrl(null);
  }, []);

  useEffect(() => {
    if (!imageUrl || naturalSrcRef.current !== imageUrl || naturalW < 1 || naturalH < 1) return;
    if (cropAlignedUrlRef.current === imageUrl) return;
    cropAlignedUrlRef.current = imageUrl;
    const next = fullImageCropRect(naturalW, naturalH);
    setCropRect(next);
    cropRectRef.current = next;
  }, [imageUrl, naturalH, naturalW]);

  const clearImage = useCallback(async () => {
    if (!imageUrl) return;
    const confirmed = await confirm({
      title: "移除当前图片",
      message: "将清空中栏图片并回到初始上传状态，可重新打开或粘贴。",
      confirmLabel: "移除",
      cancelLabel: "取消",
    });
    if (!confirmed) return;
    colorSourceRef.current = null;
    colorSourceHistoryIdxRef.current = null;
    setColorSourceUrl(null);
    setColorGradeId(null);
    setCompareBaseUrl(null);
    setImageUrl(null);
    setDisplayUrl(null);
    setBaseDisplayUrl(null);
    setCropPreviewUrl(null);
    naturalSrcRef.current = null;
    setNaturalW(0);
    setNaturalH(0);
    setCanvasW(DEFAULT_CANVAS);
    setCanvasH(DEFAULT_CANVAS);
    setRotateDeg(0);
    setFlipH(false);
    setFlipV(false);
    setShapeMask("none");
    setFrameOffset({ x: 0, y: 0 });
    setHistory([]);
    historyRef.current = [];
    historyIdxRef.current = -1;
    setHistoryIdx(-1);
    window.clearTimeout(stepTimerRef.current);
    baselineRef.current = null;
    adjustDraftRef.current = null;
    shapeDraftRef.current = null;
    setTextDoc(emptyImageEditorTextDocument(DEFAULT_CANVAS));
    setSelectedTextLayerId(null);
    setEditingTextLayerId(null);
    persistImageUrlRef.current = null;
    setSessionPersistUrl(null);
    setCutoutOpen(false);
    setCutoutSubject("portrait");
    setCutoutResultUrl(null);
    setOutpaintOpen(false);
    setOutpaintRatio("original");
    setOutpaintScale(IMAGE_EDITOR_OUTPAINT_SCALE_DEFAULT);
    setLayerOpen(false);
    setLayerSession(null);
    writeImageEditorImageSession(
      {
      v: 1,
      workspace: "image",
      tool,
      adjustTab,
      canvasW: DEFAULT_CANVAS,
      canvasH: DEFAULT_CANVAS,
      rotateDeg: 0,
      flipH: false,
      flipV: false,
      shapeMask: "none",
      losslessResize,
      frameOffsetX: 0,
      frameOffsetY: 0,
      lockAspect,
      correctionOpen,
      brightness,
      contrast,
      saturate,
      erasePrompt,
      correctVertical: correction.vertical,
      correctHorizontal: correction.horizontal,
      correctCenter: correction.center,
      correctRotate: correction.rotate,
      imageUrl: null,
      cutoutOpen: false,
      cutoutSubject: "portrait",
      cutoutResultUrl: null,
      outpaintOpen: false,
      outpaintRatio: "original",
      outpaintScale: IMAGE_EDITOR_OUTPAINT_SCALE_DEFAULT,
      compareBaseUrl: null,
      layerOpen: false,
      layerSession: null,
    },
      { replace: true },
    );
    toast({ title: "已移除图片", variant: "success" });
  }, [
    adjustTab,
    brightness,
    confirm,
    contrast,
    correctionOpen,
    erasePrompt,
    imageUrl,
    lockAspect,
    losslessResize,
    saturate,
    toast,
    tool,
    correction,
  ]);

  useEffect(() => {
    let cancelled = false;
    const posterPagesLive =
      posterWorkspace && posterPages.length > 0
        ? mergeActivePosterPageSnapshot(posterPages, posterActivePageId, posterLiveRef.current)
        : undefined;

    const buildSnapshot = (
      pages: ImageEditorPosterPage[] | undefined,
      savedAtMs: number,
    ): ImageEditorSessionSnapshot => ({
      v: 1,
      savedAtMs,
      workspace: posterWorkspace ? "poster" : "image",
      posterActivePageId: posterWorkspace ? posterActivePageId : undefined,
      posterPages: pages,
      tool,
      adjustTab,
      canvasW,
      canvasH,
      rotateDeg,
      flipH,
      flipV,
      shapeMask,
      losslessResize,
      frameOffsetX: frameOffset.x,
      frameOffsetY: frameOffset.y,
      lockAspect,
      correctionOpen,
      brightness,
      contrast,
      saturate,
      erasePrompt,
      correctVertical: correction.vertical,
      correctHorizontal: correction.horizontal,
      correctCenter: correction.center,
      correctRotate: correction.rotate,
      textOverlayJson: textDoc.overlay.layers.length ? JSON.stringify(textDoc.overlay) : null,
      textExtrasJson: Object.keys(textDoc.extras).length ? JSON.stringify(textDoc.extras) : null,
      selectedTextLayerId,
      imageUrl: sessionPersistUrl ?? imageUrl ?? null,
      cutoutOpen,
      cutoutSubject,
      cutoutResultUrl: sessionCutoutResultUrl(cutoutResultUrl),
      outpaintOpen,
      outpaintRatio,
      outpaintScale,
      compareBaseUrl: sessionCutoutResultUrl(compareBaseUrl),
      layerOpen,
      layerSession,
      posterProjectName: posterWorkspace ? posterProjectName || null : undefined,
    });
    posterPersistFlushRef.current = () => {
      const pages = posterPagesLive
        ? slimPosterPagesForSession(posterPagesLive)
        : undefined;
      const savedAtMs = Date.now();
      const snap = buildSnapshot(pages, savedAtMs);
      if (posterWorkspace) {
        writeImageEditorSession(snap);
        writeImageEditorPosterLocal(snap);
      } else {
        writeImageEditorImageSession(snap);
      }
    };

    const t = window.setTimeout(() => {
      void (async () => {
        const pages = posterPagesLive ? await fitPosterPagesForSession(posterPagesLive) : undefined;
        if (cancelled) return;
        const savedAtMs = Date.now();
        let snap = buildSnapshot(pages, savedAtMs);
        if (posterWorkspace) {
          writeImageEditorSession(snap);
          if (!writeImageEditorPosterLocal(snap) && pages?.length) {
            snap = buildSnapshot(slimPosterPagesForSession(pages), savedAtMs);
            writeImageEditorPosterLocal(snap);
          }
        } else {
          writeImageEditorImageSession(snap);
        }
        setSavedAt(new Date());
      })();
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
      if (!posterWorkspace) posterPersistFlushRef.current?.();
    };
  }, [
    tool,
    adjustTab,
    canvasW,
    canvasH,
    rotateDeg,
    flipH,
    flipV,
    shapeMask,
    losslessResize,
    frameOffset,
    lockAspect,
    correctionOpen,
    brightness,
    contrast,
    saturate,
    erasePrompt,
    imageUrl,
    sessionPersistUrl,
    correction,
    textDoc,
    selectedTextLayerId,
    cutoutOpen,
    cutoutSubject,
    cutoutResultUrl,
    outpaintOpen,
    outpaintRatio,
    outpaintScale,
    compareBaseUrl,
    layerOpen,
    layerSession,
    posterWorkspace,
    posterPages,
    posterActivePageId,
    posterProjectName,
  ]);

  useEffect(() => {
    const flush = () => posterPersistFlushRef.current?.();
    window.addEventListener("pagehide", flush);
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  const onCutoutSession = useCallback((subject: string, resultUrl: string | null) => {
    setCutoutSubject(subject);
    setCutoutResultUrl(resultUrl);
  }, []);

  const applyPosterLayerImage = useCallback(
    async (layerId: string, raw: string) => {
      const source = resolvePosterLayerReplaceUrl(raw.trim());
      if (!source) return;
      const layer = textDoc.overlay.layers.find((l) => l.id === layerId);
      const extras = textDoc.extras[layerId];
      if (!layer || !extras) return;
      const boxW = Math.max(
        8,
        Math.round(layer.fontSize * (extras.posterWidthEm ?? IMAGE_EDITOR_POSTER_EM)),
      );
      const boxH = Math.max(
        8,
        Math.round(layer.fontSize * (extras.posterHeightEm ?? extras.posterWidthEm ?? IMAGE_EDITOR_POSTER_EM)),
      );
      let posterSrc = source;
      try {
        const img = await loadImage(source);
        const fitted = fitImageCoverToCanvasDataUrl(img, boxW, boxH);
        if (fitted) posterSrc = fitted;
      } catch {
        posterSrc = source;
      }
      const rest = { ...extras };
      delete rest.posterCropFromTemplate;
      const next: ImageEditorTextDocument = {
        ...textDoc,
        extras: { ...textDoc.extras, [layerId]: { ...rest, posterSrc } },
      };
      const isBg = posterOverlayLayerIsBackground(layer, extras, textExportW, textExportH);
      posterTextHistorySkipRef.current = true;
      setTextDoc(next);
      pushPosterTextHistory(next);
      queueMicrotask(() => {
        posterTextHistorySkipRef.current = false;
      });
      if (isBg) setPosterBgPreviewUrl(posterSrc);
      setSelectedTextLayerId(layerId);
      setSelectionIds([layerId]);
      setEditingTextLayerId(null);
      toast({ title: "已替换", message: "已换上这张图，模板里的位置和装饰保持不变。", variant: "success" });
    },
    [pushPosterTextHistory, textDoc, textExportH, textExportW, toast],
  );

  const posterStudioHasContent = useCallback(() => {
    if (textDoc.overlay.layers.length > 0) return true;
    if (!imageUrl) return false;
    const blank =
      canvasW > 0 &&
      canvasH > 0 &&
      imageUrl.startsWith("data:image/png") &&
      imageUrl === createSolidCanvasDataUrl(canvasW, canvasH);
    return !blank;
  }, [canvasH, canvasW, imageUrl, textDoc.overlay.layers.length]);

  const placeOpenedImage = useCallback(
    async (src: string) => {
      if (posterWorkspace) {
        if (posterStudioHasContent()) {
          localPosterReplaceSrcRef.current = src;
          setLocalPosterReplaceOpen(true);
          return;
        }
        await openLocalPosterTemplateRef.current(src, "current");
        return;
      }
      applyUrl(src, undefined, undefined, { replaceSource: true });
    },
    [applyUrl, posterStudioHasContent, posterWorkspace],
  );

  const onFile = async (file: File) => {
    const blobUrl = URL.createObjectURL(file);
    const persisted = await persistableImageUrl(blobUrl);
    await placeOpenedImage(persisted.url ?? blobUrl);
  };

  const ingestCanvasFile = useCallback(
    async (file: File, via?: "paste" | "drop") => {
      const blobUrl = URL.createObjectURL(file);
      const persisted = await persistableImageUrl(blobUrl);
      await placeOpenedImage(persisted.url ?? blobUrl);
      if (via === "paste") {
        toast({ title: "已粘贴图片", variant: "success" });
      }
    },
    [placeOpenedImage, toast],
  );

  const canvasPaste = useImageDropPaste({
    enabled: !busy,
    onFiles: (files, via) => {
      const file = files[0];
      if (file) void ingestCanvasFile(file, via);
    },
    onError: async (title, message) => {
      await alert({ title, message, variant: "error" });
    },
  });

  const pickRatioPreset = useCallback(
    (rw: number, rh: number) => {
      if (naturalW < 1 || naturalH < 1) return;
      const next = cropRectForRatio(naturalW, naturalH, rw, rh);
      cropRectRef.current = next;
      setCropRect(next);
      setLockAspect(true);
      setCropPreviewUrl(null);
      const nextW = Math.max(1, Math.round(next.w));
      const nextH = Math.max(1, Math.round(next.h));
      setCanvasW(nextW);
      setCanvasH(nextH);
      rememberStep({
        crop: next,
        canvasW: nextW,
        canvasH: nextH,
      });
    },
    [naturalH, naturalW, rememberStep],
  );

  const captureShapeDraft = useCallback(() => {
    shapeDraftRef.current = {
      w: canvasW,
      h: canvasH,
      shape: shapeMask,
      rotateDeg,
      flipH,
      flipV,
    };
  }, [canvasH, canvasW, flipH, flipV, rotateDeg, shapeMask]);

  useEffect(() => {
    if (tool === "adjust" && adjustTab === "shape" && imageUrl) {
      captureShapeDraft();
    }
  }, [adjustTab, captureShapeDraft, imageUrl, tool]);

  const onShapeMaskChange = useCallback(
    (id: ImageEditorShapeMaskId) => {
      captureShapeDraft();
      setShapeMask(id);
      const nextW = id !== "none" && naturalW > 0 && naturalH > 0 && (canvasW < 200 || canvasH < 200) ? naturalW : canvasW;
      const nextH = id !== "none" && naturalW > 0 && naturalH > 0 && (canvasW < 200 || canvasH < 200) ? naturalH : canvasH;
      if (nextW !== canvasW) setCanvasW(nextW);
      if (nextH !== canvasH) setCanvasH(nextH);
      rememberStep({ shapeMask: id, canvasW: nextW, canvasH: nextH });
    },
    [canvasH, canvasW, captureShapeDraft, naturalH, naturalW, rememberStep],
  );

  const setTargetWidth = (w: number) => {
    const next = Math.min(8192, Math.max(1, Math.round(w)));
    if (lockAspect && canvasW > 0 && canvasH > 0) {
      const aspect = canvasH / canvasW;
      setCanvasW(next);
      setCanvasH(Math.round(next * aspect));
    } else {
      setCanvasW(next);
    }
    refitCanvasPreview();
    scheduleStep();
  };

  const setTargetHeight = (h: number) => {
    const next = Math.min(8192, Math.max(1, Math.round(h)));
    if (lockAspect && canvasW > 0 && canvasH > 0) {
      const aspect = canvasW / canvasH;
      setCanvasH(next);
      setCanvasW(Math.round(next * aspect));
    } else {
      setCanvasH(next);
    }
    refitCanvasPreview();
    scheduleStep();
  };

  const commitExport = async () => {
    if (!imageUrl) return;
    setBusy(true);
    try {
      if (correctionOpen) {
        if (isImageEditorCorrectionNeutral(correction)) {
          toast({ title: "校正未改动", message: "垂直、水平、中心和旋转都还是初始值" });
          return;
        }
        const out = await renderImageEditorCorrection(imageUrl, correction);
        const outW = Math.max(1, naturalW);
        const outH = Math.max(1, naturalH);
        setCorrection(IMAGE_EDITOR_CORRECTION_DEFAULT);
        colorSourceRef.current = null;
        colorSourceHistoryIdxRef.current = null;
        setColorSourceUrl(null);
        setColorGradeId(null);
        setImageUrl(out);
        setDisplayUrl(out);
        naturalSrcRef.current = out;
        persistImageUrlRef.current = out;
        setSessionPersistUrl(out);
        baselineRef.current = {
          canvasW,
          canvasH,
          rotateDeg,
          flipH,
          flipV,
          offsetX: frameOffset.x,
          offsetY: frameOffset.y,
        };
        cropAlignedUrlRef.current = out;
        rememberStep({
          url: out,
          canvasW,
          canvasH,
          rotateDeg,
          flipH,
          flipV,
          offsetX: frameOffset.x,
          offsetY: frameOffset.y,
          correction: IMAGE_EDITOR_CORRECTION_DEFAULT,
          crop: naturalW > 0 && naturalH > 0 ? { x: 0, y: 0, w: naturalW, h: naturalH } : null,
        });
        toast({ title: "已应用", message: "图片校正已写入", variant: "success" });
        return;
      }
      if (adjustTab === "resize" || adjustTab === "shape") {
        const outW = Math.max(1, Math.round(canvasW));
        const outH = Math.max(1, Math.round(canvasH));
        const out = await renderImageEditorFrame(imageUrl, {
          canvasW: outW,
          canvasH: outH,
          rotateDeg,
          flipH,
          flipV,
          shapeMask: shapeMask,
          fitInside: losslessResize,
          stretch: false,
          offsetX: frameOffset.x,
          offsetY: frameOffset.y,
          filterStyle: activeFilterStyle,
        });
        colorSourceRef.current = null;
        colorSourceHistoryIdxRef.current = null;
        setColorSourceUrl(null);
        setColorGradeId(null);
        setImageUrl(out);
        setDisplayUrl(out);
        naturalSrcRef.current = out;
        setNaturalW(outW);
        setNaturalH(outH);
        setCanvasW(outW);
        setCanvasH(outH);
        setFrameOffset({ x: 0, y: 0 });
        refitCanvasPreview();
        persistImageUrlRef.current = out;
        setSessionPersistUrl(out);
        setRotateDeg(0);
        setFlipH(false);
        setFlipV(false);
        baselineRef.current = {
          canvasW: outW,
          canvasH: outH,
          rotateDeg: 0,
          flipH: false,
          flipV: false,
          offsetX: 0,
          offsetY: 0,
        };
        cropAlignedUrlRef.current = out;
        rememberStep({
          url: out,
          canvasW: outW,
          canvasH: outH,
          rotateDeg: 0,
          flipH: false,
          flipV: false,
          offsetX: 0,
          offsetY: 0,
          shapeMask: "none",
          crop: { x: 0, y: 0, w: outW, h: outH },
          correction: IMAGE_EDITOR_CORRECTION_DEFAULT,
        });
        adjustDraftRef.current = {
          w: outW,
          h: outH,
          rotateDeg: 0,
          flipH: false,
          flipV: false,
          offsetX: 0,
          offsetY: 0,
        };
        if (shapeMask !== "none") setShapeMask("none");
        toast({ title: "已应用", message: "图片尺寸已更新", variant: "success" });
        return;
      }
      const rect = cropRectRef.current ?? {
        x: 0,
        y: 0,
        w: naturalW || canvasW,
        h: naturalH || canvasH,
      };
      const shape = shapeMask;
      const outW = Math.max(1, Math.round(rect.w));
      const outH = Math.max(1, Math.round(rect.h));
      const out = await renderImageEditorCropRegion(imageUrl, rect, 8192, shape);
      if (shape !== "none") {
        setShapeMask("none");
      }
      colorSourceRef.current = null;
      colorSourceHistoryIdxRef.current = null;
      setColorSourceUrl(null);
      setColorGradeId(null);
      setImageUrl(out);
      setDisplayUrl(out);
      setCropPreviewUrl(null);
      naturalSrcRef.current = out;
      setNaturalW(outW);
      setNaturalH(outH);
      setCanvasW(outW);
      setCanvasH(outH);
      refitCanvasPreview();
      persistImageUrlRef.current = out;
      setSessionPersistUrl(out);
      setRotateDeg(0);
      setFlipH(false);
      setFlipV(false);
      baselineRef.current = {
        canvasW: outW,
        canvasH: outH,
        rotateDeg: 0,
        flipH: false,
        flipV: false,
        offsetX: 0,
        offsetY: 0,
      };
      cropAlignedUrlRef.current = out;
      rememberStep({
        url: out,
        canvasW: outW,
        canvasH: outH,
        rotateDeg: 0,
        flipH: false,
        flipV: false,
        offsetX: 0,
        offsetY: 0,
        shapeMask: "none",
        crop: { x: 0, y: 0, w: outW, h: outH },
        correction: IMAGE_EDITOR_CORRECTION_DEFAULT,
      });
      cropDraftRef.current = null;
      toast({ title: "已应用", message: "画布修改已写入当前图", variant: "success" });
    } catch (e) {
      await alert({
        title: "应用失败",
        message: e instanceof Error ? e.message : "请换一张图重试",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const runBgRemove = async () => {
    if (!imageUrl) return;
    setBusy(true);
    try {
      const dataUrl = await imageEditSource(imageUrl);
      const res = await submitImageProcessingEdit({
        mode: "bg-remove",
        model: imageEditorModel,
        generativeModel: imageEditorModel,
        sourceImageDataUrl: dataUrl,
      });
      const next = res.imageUrls[0];
      if (!next) throw new Error("未返回结果");
      applyUrl(next, canvasW, canvasH);
      toast({ title: "抠图完成", variant: "success" });
    } catch (e) {
      await alert({
        title: "抠图失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const runEnhance = async () => {
    if (!imageUrl) {
      await alert({ title: "无法变清晰", message: "请先打开一张图片。" });
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await imageEditSource(imageUrl);
      const res = await submitImageProcessingEdit({
        mode: "enhancer",
        prompt: imageEditorHdPrompt(hdMode, hdKeepSize),
        model: imageEditorModel,
        generativeModel: imageEditorModel,
        sourceImageDataUrl: dataUrl,
      });
      const next = res.imageUrls[0];
      if (!next) throw new Error("未返回结果");
      applyUrl(next, canvasW, canvasH);
      toast({ title: `${imageEditorHdModeLabel(hdMode)}完成`, variant: "success" });
    } catch (e) {
      await alert({
        title: "处理失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const lockColorSource = () => {
    if (!imageUrl || colorSourceRef.current) return;
    colorSourceRef.current = imageUrl;
    colorSourceHistoryIdxRef.current = historyIdxRef.current;
    setColorSourceUrl(imageUrl);
  };

  const restoreColorSource = () => {
    setColorPreviewCss(null);
    setColorGradeId(null);
    const source = colorSourceRef.current;
    if (source && source !== imageUrl) applyUrl(source, canvasW, canvasH, { keepColorSource: true });
  };

  const clearRecolorStrokes = () => {
    recolorStrokesRef.current = [];
    setRecolorStrokeVersion((value) => value + 1);
    const last = lastColorAdjust.current;
    if (last?.adjust.recolorSource && last.adjust.recolorTarget) {
      void runColorAdjust({ ...last.adjust, protect: undefined }, last.label);
    }
  };

  const runColorAdjust = async (adjust: ColorAdjust, label: string) => {
    if (!imageUrl) {
      await alert({ title: "无法调色", message: "请先打开一张图片。" });
      return;
    }
    const payload: ColorAdjust = adjust.recolorSource
      ? { ...adjust, protect: recolorStrokesRef.current.length > 0 ? recolorStrokesRef.current.slice(-80) : undefined }
      : adjust;
    lastColorAdjust.current = { adjust: payload, label };
    if (colorAdjustBusy.current) {
      pendingColorAdjust.current = { adjust: payload, label };
      setColorPreviewCss(colorAdjustPreviewCss(payload));
      return;
    }
    lockColorSource();
    const source = colorSourceRef.current ?? imageUrl;
    const seq = ++colorAdjustSeq.current;
    colorAdjustBusy.current = true;
    setColorPreviewCss(colorAdjustPreviewCss(payload));
    setColorGradeId(null);
    setColorRunning(true);
    setColorProgress(8);
    try {
      const next = await submitImageEditorLocalGrade(source, "adjust", payload);
      if (seq !== colorAdjustSeq.current) return;
      setColorPreviewCss(null);
      setBrightness(100);
      setContrast(100);
      setSaturate(100);
      applyUrl(next, canvasW, canvasH, { keepColorSource: true });
      setColorProgress(100);
      toast({ title: `${label}完成`, variant: "success" });
    } catch (e) {
      if (seq !== colorAdjustSeq.current) return;
      setColorPreviewCss(null);
      await alert({
        title: "调色失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      if (seq === colorAdjustSeq.current) {
        colorAdjustBusy.current = false;
        setColorRunning(false);
        const pending = pendingColorAdjust.current;
        pendingColorAdjust.current = null;
        if (pending) void runColorAdjust(pending.adjust, pending.label);
      }
    }
  };

  const runColorGrade = async (id: string) => {
    const grade = imageEditorColorGrade(id);
    if (!grade) return;
    if (!imageUrl) {
      await alert({ title: "无法调色", message: "请先打开一张图片。" });
      return;
    }
    if (busy || colorRunning) return;
    const source = colorSourceRef.current ?? imageUrl;
    if (!colorSourceRef.current) {
      colorSourceRef.current = source;
      colorSourceHistoryIdxRef.current = historyIdxRef.current;
      setColorSourceUrl(source);
    }
    setColorPreviewCss(null);
    setColorGradeId(id);
    setColorRunning(true);
    setColorProgress(8);
    try {
      const next = await submitImageEditorLocalGrade(source, grade.id);
      setBrightness(100);
      setContrast(100);
      setSaturate(100);
      applyUrl(next, canvasW, canvasH, { keepColorSource: true });
      setColorProgress(100);
      toast({ title: `${grade.label}完成`, variant: "success" });
    } catch (e) {
      await alert({
        title: "调色失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setColorRunning(false);
    }
  };

  useEffect(() => {
    if (!eraseRunning) return;
    setEraseProgress(8);
    const timer = window.setInterval(() => {
      setEraseProgress((value) => (value >= 92 ? value : value + Math.max(1, Math.round((92 - value) * 0.12))));
    }, 450);
    return () => window.clearInterval(timer);
  }, [eraseRunning]);

  useEffect(() => {
    if (!colorRunning) return;
    const timer = window.setInterval(() => {
      setColorProgress((value) => (value >= 92 ? value : value + Math.max(1, Math.round((92 - value) * 0.12))));
    }, 450);
    return () => window.clearInterval(timer);
  }, [colorRunning]);

  useEffect(() => {
    if (!eraseNotice) return;
    const timer = window.setTimeout(() => setEraseNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [eraseNotice]);

  const runManualErase = async () => {
    if (eraseRunning) return;
    if (!imageUrl) {
      await alert({ title: "无法消除", message: "请先打开一张图片。" });
      return;
    }
    const hasMarks = Boolean(eraseLayerRef.current?.hasMarks());
    const mask = hasMarks
      ? eraseLayerRef.current?.toMaskDataUrl(naturalW || canvasW, naturalH || canvasH) ?? null
      : null;
    eraseLayerRef.current?.clear();
    if (!mask) {
      await alert({
        title: hasMarks ? "选区无效" : "请先选择区域",
        message: hasMarks
          ? "这次选区几乎盖住了整张图，已取消，图片没有改动。"
          : "用涂抹、框选或圈选标出要消除的地方，再开始消除。",
      });
      return;
    }
    setEraseNotice(null);
    setEraseRunning(true);
    try {
      const sourceImageUrl = await imageEditSource(imageUrl);
      const res = await submitImageProcessingEdit({
        mode: "editor",
        prompt:
          "第一张是原图，第二张白色区域是要消除的部分。只去掉白色标出的内容，用周围画面自然补上，其余主体、构图和颜色保持不变。",
        model: imageEditorModel,
        generativeModel: imageEditorModel,
        sourceImageDataUrls: [sourceImageUrl, mask],
      });
      const next = res.imageUrls[0];
      if (!next) throw new Error("未返回结果");
      setEraseProgress(100);
      applyUrl(next, canvasW, canvasH);
    } catch (e) {
      await alert({
        title: "消除失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setEraseRunning(false);
    }
  };

  const runAutoErase = async (id: EraseTargetId) => {
    const item = ERASE_TARGETS.find((row) => row.id === id);
    if (!item) return;
    if (!imageUrl) {
      setEraseTargets((prev) => ({ ...prev, [id]: false }));
      await alert({ title: "无法消除", message: "请先打开一张图片。" });
      return;
    }
    if (eraseRunning) return;
    setEraseNotice(null);
    setEraseTargets((prev) => ({ ...prev, [id]: true }));
    setEraseRunning(true);
    try {
      const dataUrl = await imageEditSource(imageUrl);
      const res = await submitImageProcessingEdit({
        mode: "editor",
        prompt: `如果画面中有${item.prompt}，只去掉${item.prompt}，用周围画面自然补上，其余物体、构图和颜色都保持不变。如果画面中没有${item.prompt}，请原样返回，不要做任何修改。`,
        model: imageEditorModel,
        generativeModel: imageEditorModel,
        sourceImageDataUrl: dataUrl,
      });
      const next = res.imageUrls[0];
      if (!next) throw new Error("未返回结果");
      if (await imagesNearlyUnchanged(imageUrl, next)) {
        setEraseNotice(`未识别到${item.notice}，请尝试手动选择需要消除的区域。`);
        return;
      }
      setEraseProgress(100);
      applyUrl(next, canvasW, canvasH);
    } catch (e) {
      await alert({
        title: "消除失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setEraseTargets((prev) => ({ ...prev, [id]: false }));
      setEraseRunning(false);
    }
  };

  const historyLoadRef = useRef(0);
  const restoreHistoryEntry = (entry: HistoryEntry, historyIdx: number) => {
    const token = ++historyLoadRef.current;
    naturalSrcRef.current = null;
    cropDraftRef.current = null;
    const sourceIdx = colorSourceHistoryIdxRef.current;
    if (sourceIdx != null && historyIdx < sourceIdx) {
      colorSourceRef.current = null;
      colorSourceHistoryIdxRef.current = null;
      setColorSourceUrl(null);
      setColorGradeId(null);
    }
    setImageUrl(entry.url);
    setDisplayUrl(entry.url);
    setBaseDisplayUrl(null);
    setCropPreviewUrl(null);
    setNaturalW(0);
    setNaturalH(0);
    setCanvasW(entry.canvasW);
    setCanvasH(entry.canvasH);
    refitCanvasPreview();
    setRotateDeg(entry.rotateDeg);
    setFlipH(entry.flipH);
    setFlipV(entry.flipV);
    setShapeMask(entry.shapeMask);
    setCorrection(entry.correction);
    setFrameOffset({ x: entry.offsetX, y: entry.offsetY });
    cropAlignedUrlRef.current = entry.url;
    if (entry.crop) {
      cropRectRef.current = entry.crop;
      setCropRect(entry.crop);
    }
    baselineRef.current = {
      canvasW: entry.canvasW,
      canvasH: entry.canvasH,
      rotateDeg: entry.rotateDeg,
      flipH: entry.flipH,
      flipV: entry.flipV,
      offsetX: entry.offsetX,
      offsetY: entry.offsetY,
    };
    void loadImage(entry.url).then((img) => {
      if (historyLoadRef.current !== token) return;
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      naturalSrcRef.current = entry.url;
      setNaturalW(nw);
      setNaturalH(nh);
      if (!entry.crop) {
        const next = fullImageCropRect(nw, nh);
        cropRectRef.current = next;
        setCropRect(next);
      }
    }).catch(() => {
      if (historyLoadRef.current !== token) return;
      naturalSrcRef.current = entry.url;
    });
  };

  const historyHead = historyIdx >= 0 ? history[historyIdx] : undefined;
  const viewDirty = Boolean(
    imageUrl &&
      historyHead &&
      !historyEntriesEqual(historyHead, {
        url: imageUrl,
        canvasW,
        canvasH,
        rotateDeg,
        flipH,
        flipV,
        offsetX: frameOffset.x,
        offsetY: frameOffset.y,
        shapeMask,
        crop: cropRect,
        correction,
      }),
  );

  const revertUncommitted = () => {
    window.clearTimeout(stepTimerRef.current);
    setRotateDeg(0);
    setFlipH(false);
    setFlipV(false);
    setFrameOffset({ x: 0, y: 0 });
    setShapeMask("none");
    setCorrection(IMAGE_EDITOR_CORRECTION_DEFAULT);
    setCropPreviewUrl(null);
    setBaseDisplayUrl(null);
    if (imageUrl) setDisplayUrl(imageUrl);
    if (naturalW > 0 && naturalH > 0) {
      setCanvasW(naturalW);
      setCanvasH(naturalH);
      refitCanvasPreview();
      const next = fullImageCropRect(naturalW, naturalH);
      cropRectRef.current = next;
      setCropRect(next);
      baselineRef.current = {
        canvasW: naturalW,
        canvasH: naturalH,
        rotateDeg: 0,
        flipH: false,
        flipV: false,
        offsetX: 0,
        offsetY: 0,
      };
    }
    adjustDraftRef.current = null;
    cropDraftRef.current = null;
  };

  const cancelAdjustInteraction = () => {
    revertUncommitted();
    setAdjustSectionOpen(false);
    setCorrectionOpen(false);
  };

  const undo = () => {
    window.clearTimeout(stepTimerRef.current);
    if (posterWorkspace && posterTextHistoryIdxRef.current > 0) {
      restorePosterTextHistory(posterTextHistoryIdxRef.current - 1);
      return;
    }
    const stack = historyRef.current;
    const idx = historyIdxRef.current;
    if (viewDirty && stack[idx]) {
      restoreHistoryEntry(stack[idx], idx);
      return;
    }
    if (idx <= 0) return;
    const entry = stack[idx - 1];
    if (!entry) return;
    historyIdxRef.current = idx - 1;
    setHistoryIdx(idx - 1);
    restoreHistoryEntry(entry, idx - 1);
  };

  const redo = () => {
    window.clearTimeout(stepTimerRef.current);
    if (
      posterWorkspace &&
      posterTextHistoryIdxRef.current < posterTextHistoryRef.current.length - 1
    ) {
      restorePosterTextHistory(posterTextHistoryIdxRef.current + 1);
      return;
    }
    if (viewDirty) return;
    const stack = historyRef.current;
    const idx = historyIdxRef.current;
    if (idx >= stack.length - 1) return;
    const entry = stack[idx + 1];
    if (!entry) return;
    historyIdxRef.current = idx + 1;
    setHistoryIdx(idx + 1);
    restoreHistoryEntry(entry, idx + 1);
  };

  const download = () => {
    if (cutoutOpen) {
      setCutoutSaveRequest((n) => n + 1);
      return;
    }
    const src = displayUrl ?? imageUrl;
    if (!src) return;
    const a = document.createElement("a");
    a.href = src;
    a.download = `ecom-edit-${canvasW}x${canvasH}.png`;
    a.rel = "noopener";
    a.click();
  };

  const openInNewTab = () => {
    if (typeof window === "undefined") return;
    window.open("/ecom/image-editor", "_blank", "noopener,noreferrer");
  };

  const closeCutoutWorkspace = useCallback(() => {
    setCutoutOpen(false);
    setCutoutResultUrl(null);
    setCutoutSubject("portrait");
  }, []);

  const closeInpaintWorkspace = useCallback(() => {
    setInpaintOpen(false);
  }, []);

  const closeAiGenWorkspace = useCallback(() => {
    setAiGenOpen(false);
  }, []);

  const closeOutpaintWorkspace = useCallback(() => {
    setOutpaintOpen(false);
  }, []);

  const closeLayerWorkspace = useCallback(() => {
    setLayerOpen(false);
  }, []);

  const openAiGen = useCallback(() => {
    if (cutoutOpen) closeCutoutWorkspace();
    if (inpaintOpen) closeInpaintWorkspace();
    if (outpaintOpen) closeOutpaintWorkspace();
    if (layerOpen) closeLayerWorkspace();
    setAiGenOpen(true);
  }, [closeCutoutWorkspace, closeInpaintWorkspace, closeLayerWorkspace, closeOutpaintWorkspace, cutoutOpen, inpaintOpen, layerOpen, outpaintOpen]);

  const openOutpaint = useCallback(async () => {
    if (!imageUrl) {
      await alert({ title: "无法扩图", message: "请先打开一张图片。" });
      return;
    }
    if (textDoc.overlay.layers.length > 0) {
      await alert({
        title: IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE,
        message: imageEditorMergeLayerAlertMessage("使用 AI 扩图"),
      });
      return;
    }
    if (cutoutOpen) closeCutoutWorkspace();
    if (inpaintOpen) closeInpaintWorkspace();
    if (aiGenOpen) closeAiGenWorkspace();
    if (layerOpen) closeLayerWorkspace();
    setOutpaintOpen(true);
  }, [
    aiGenOpen,
    alert,
    closeAiGenWorkspace,
    closeCutoutWorkspace,
    closeInpaintWorkspace,
    closeLayerWorkspace,
    cutoutOpen,
    imageUrl,
    inpaintOpen,
    layerOpen,
    textDoc.overlay.layers.length,
  ]);

  const openInpaint = useCallback(async () => {
    if (!imageUrl) {
      await alert({ title: "无法重绘", message: "请先打开一张图片。" });
      return;
    }
    if (textDoc.overlay.layers.length > 0) {
      await alert({
        title: IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE,
        message: imageEditorMergeLayerAlertMessage("局部重绘"),
      });
      return;
    }
    if (cutoutOpen) closeCutoutWorkspace();
    if (aiGenOpen) closeAiGenWorkspace();
    if (outpaintOpen) closeOutpaintWorkspace();
    if (layerOpen) closeLayerWorkspace();
    setInpaintOpen(true);
  }, [
    aiGenOpen,
    alert,
    closeAiGenWorkspace,
    closeCutoutWorkspace,
    closeLayerWorkspace,
    closeOutpaintWorkspace,
    cutoutOpen,
    imageUrl,
    layerOpen,
    outpaintOpen,
    textDoc.overlay.layers.length,
  ]);

  const openCutout = useCallback(async () => {
    if (!imageUrl) {
      await alert({ title: "无法抠图", message: "请先打开一张图片。" });
      return;
    }
    if (textDoc.overlay.layers.length > 0) {
      await alert({
        title: IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE,
        message: imageEditorMergeLayerAlertMessage("抠图"),
      });
      return;
    }
    if (inpaintOpen) closeInpaintWorkspace();
    if (aiGenOpen) closeAiGenWorkspace();
    if (outpaintOpen) closeOutpaintWorkspace();
    if (layerOpen) closeLayerWorkspace();
    if (tool !== "cutout") {
      toolBeforeCutoutRef.current = tool;
    }
    setCutoutOpen(true);
    if (tool === "cutout") {
      setTool(toolBeforeCutoutRef.current);
    }
  }, [
    aiGenOpen,
    alert,
    closeAiGenWorkspace,
    closeInpaintWorkspace,
    closeLayerWorkspace,
    closeOutpaintWorkspace,
    imageUrl,
    inpaintOpen,
    layerOpen,
    outpaintOpen,
    textDoc.overlay.layers.length,
    tool,
  ]);

  useEffect(() => {
    if (tool !== "cutout" || cutoutOpen || !imageUrl || busy) return;
    void openCutout();
  }, [tool, cutoutOpen, imageUrl, busy, openCutout]);

  const posterBackgroundLayerId = useMemo(() => {
    for (const layer of textDoc.overlay.layers) {
      const extras = textDoc.extras[layer.id];
      if (posterOverlayLayerIsBackground(layer, extras, textExportW, textExportH)) return layer.id;
    }
    return null;
  }, [textDoc.extras, textDoc.overlay.layers, textExportH, textExportW]);

  const posterLayerSubmitCount = useMemo(
    () => buildPosterLayerEditJobs(textDoc, posterLayerPrompts, textExportW, textExportH).length,
    [posterLayerPrompts, textDoc, textExportH, textExportW],
  );

  const onPosterLayerPromptChange = useCallback((layerId: string, value: string) => {
    setPosterLayerPrompts((prev) => ({ ...prev, [layerId]: value }));
  }, []);

  const submitPosterLayerEdits = useCallback(async () => {
    const jobs = buildPosterLayerEditJobs(textDoc, posterLayerPrompts, textExportW, textExportH);
    if (!jobs.length) {
      await alert({
        title: "请先填写修改描述",
        message: "在至少一个图层卡片中输入描述后再提交。",
      });
      return;
    }
    setPosterLayerEditBusy(true);
    setPosterLayerEditingId(jobs[0]?.layerId ?? null);
    try {
      const { doc, projectId } = await runPosterLayerEdits({
        doc: textDoc,
        imageUrl: imageUrl ?? "",
        displayUrl,
        exportW: textExportW,
        exportH: textExportH,
        jobs,
        projectId: posterLayerProjectIdRef.current,
      });
      posterLayerProjectIdRef.current = projectId;
      posterTextHistorySkipRef.current = true;
      setTextDoc(doc);
      pushPosterTextHistory(doc);
      queueMicrotask(() => {
        posterTextHistorySkipRef.current = false;
      });
      const cleared: Record<string, string> = { ...posterLayerPrompts };
      for (const job of jobs) delete cleared[job.layerId];
      setPosterLayerPrompts(cleared);
      toast({
        variant: "success",
        title: "图层修改完成",
        message: "已更新选中图层，可继续编辑或导出。",
      });
    } catch (error) {
      await alert({
        title: "改层失败",
        message: messageFromImageProcessingError(error),
        variant: "error",
      });
    } finally {
      setPosterLayerEditBusy(false);
      setPosterLayerEditingId(null);
    }
  }, [
    alert,
    displayUrl,
    imageUrl,
    posterLayerPrompts,
    pushPosterTextHistory,
    textDoc,
    textExportH,
    textExportW,
    toast,
  ]);

  const onBeforeWorkspaceSwitch = useCallback(
    async (target: "image" | "poster") => {
      if (target !== "image" || !posterWorkspace) return true;
      if (!posterBlocksSwitchToImageEdit(Boolean(imageUrl), textDoc.overlay.layers.length)) return true;
      await alert({
        title: IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE,
        message: imageEditorMergeLayerAlertMessage("使用图片编辑"),
      });
      return false;
    },
    [alert, imageUrl, posterWorkspace, textDoc.overlay.layers.length],
  );

  const openLayer = useCallback(async () => {
    if (!imageUrl) {
      await alert({ title: "无法分层", message: "请先打开一张图片。" });
      return;
    }
    if (textDoc.overlay.layers.length > 0) {
      await alert({
        title: IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE,
        message: imageEditorMergeLayerAlertMessage("图片分层"),
      });
      return;
    }
    if (cutoutOpen) closeCutoutWorkspace();
    if (inpaintOpen) closeInpaintWorkspace();
    if (aiGenOpen) closeAiGenWorkspace();
    if (outpaintOpen) closeOutpaintWorkspace();
    setTool("more");
    setLeftPanelOpen(true);
    setLayerOpen(true);
  }, [
    aiGenOpen,
    alert,
    closeAiGenWorkspace,
    closeCutoutWorkspace,
    closeInpaintWorkspace,
    closeOutpaintWorkspace,
    cutoutOpen,
    imageUrl,
    inpaintOpen,
    outpaintOpen,
    textDoc.overlay.layers.length,
  ]);

  const goToInEditorTool = useCallback((id: ImageEditorToolId) => {
    setLeftPanelOpen(true);
    setTool(id);
  }, []);

  /** 添加页「文字 · 更多」或左轨「文字」：展开左栏并打开文字模板面板 */
  const openTextToolPanel = useCallback(() => {
    setLeftPanelOpen(true);
    setAiFlowerOpen(false);
    setTool("text");
  }, []);

  const commitPosterCanvas = useCallback(
    async (w: number, h: number, label: string, thumbSrc?: string) => {
      const cw = clampPosterCanvasDimension(w);
      const ch = clampPosterCanvasDimension(h);
      if (cw !== w || ch !== h) {
        toast({
          title: "画布尺寸已适配",
          message: `「${label}」标称 ${w}×${h}px，当前浏览器画布已调整为 ${cw}×${ch}px。`,
        });
      }
      let url: string;
      if (thumbSrc?.trim()) {
        const resolved = imageEditorPosterTemplateSrc(thumbSrc);
        const data = await urlToDataUrl(resolved);
        const img = await loadImage(data);
        url = fitImageContainToCanvasDataUrl(img, cw, ch);
        if (!url) throw new Error("套用模板图失败");
      } else {
        url = createSolidCanvasDataUrl(cw, ch);
        rememberBlankCanvas(url);
      }
      if (!url) throw new Error("生成画布失败");
      setImageUrl(url);
      setDisplayUrl(url);
      setNaturalW(cw);
      setNaturalH(ch);
      setCanvasW(cw);
      setCanvasH(ch);
      setFrameOffset({ x: 0, y: 0 });
      setRotateDeg(0);
      setFlipH(false);
      setFlipV(false);
      setCropRect(null);
      setTextDoc(emptyImageEditorTextDocument(cw));
      setSelectedTextLayerId(null);
      setEditingTextLayerId(null);
      refitCanvasPreview();
      setHistory([]);
      setHistoryIdx(-1);
      return { url, w: cw, h: ch };
    },
    [refitCanvasPreview, rememberBlankCanvas, toast],
  );

  const applyPosterTemplate = useCallback(
    async (preset: ImageEditorPosterTemplatePick, mode: PosterTemplateReplaceMode) => {
      if (mode === "new-page") {
        const live = readPosterLive();
        const activeId = posterActivePageIdRef.current;
        const blank = createImageEditorPosterPage({
          width: live.canvasW || preset.width,
          height: live.canvasH || preset.height,
          imageUrl: null,
        });
        setPosterPages((pages) => {
          const withSnapshot = mergeActivePosterPageSnapshot(pages, activeId, live);
          return insertPosterPageAfter(withSnapshot, activeId, blank);
        });
        posterActivePageIdRef.current = blank.id;
        setPosterActivePageId(blank.id);
        restorePosterPageToStudio(blank);
        await applyPosterTemplate(preset, "current");
        return;
      }

      const layered = Boolean(preset.trackId?.trim() && preset.thumbSrc?.trim());
      const rollback =
        mode === "append"
          ? null
          : { id: posterActivePageIdRef.current, live: readPosterLive() };
      try {
        if (layered) {
          setBusy(true);
          setPosterDecomposeRunning(true);
        }

        if (mode === "append") {
          const live = readPosterLive();
          const w = Math.max(200, live.canvasW || preset.width);
          const h = Math.max(200, live.canvasH || preset.height);
          let canvasUrl = live.imageUrl ?? live.displayUrl;
          if (!canvasUrl) {
            canvasUrl = createSolidCanvasDataUrl(w, h);
            rememberBlankCanvas(canvasUrl);
            setImageUrl(canvasUrl);
            setDisplayUrl(canvasUrl);
            setNaturalW(w);
            setNaturalH(h);
            setCanvasW(w);
            setCanvasH(h);
          }
          const baseDoc = syncTextDocumentExportSize(live.textDoc, w);
          let placedDoc = baseDoc;
          if (layered && preset.trackId && preset.thumbSrc) {
            const posterId = posterTemplateDecomposePosterId(preset.trackId);
            const src = imageEditorPosterTemplateSrc(preset.thumbSrc);
            const pack = await ensurePosterTemplateDecompose(posterId, src);
            markPosterDecomposeComplete();
            if (posterDecomposePackViable(pack)) {
              const placed = placePosterTemplateFromDecompose(emptyImageEditorTextDocument(w), {
                sample: preset.label,
                posterId,
                imgW: pack.imgW,
                imgH: pack.imgH,
                layers: pack.layers,
                exportW: w,
                exportH: h,
                layersOnlyCanvas: true,
                templateFallbackSrc: src,
              });
              placedDoc = appendImageEditorTextDocuments(baseDoc, placed.doc);
              setPosterSplitTemplate({ posterId, templateSrc: src, sample: preset.label });
            } else {
              const flat = placePosterTemplateFlat(emptyImageEditorTextDocument(w), {
                sample: preset.label,
                posterId,
                src,
                exportW: w,
                exportH: h,
              });
              placedDoc = appendImageEditorTextDocuments(baseDoc, flat.doc);
            }
          } else if (preset.thumbSrc) {
            const src = imageEditorPosterTemplateSrc(preset.thumbSrc);
            const flat = placePosterTemplateFlat(emptyImageEditorTextDocument(w), {
              sample: preset.label,
              posterId: preset.id,
              src,
              exportW: w,
              exportH: h,
            });
            placedDoc = appendImageEditorTextDocuments(baseDoc, flat.doc);
          }
          posterTextHistorySkipRef.current = true;
          setTextDoc(placedDoc);
          pushPosterTextHistory(placedDoc);
          queueMicrotask(() => {
            posterTextHistorySkipRef.current = false;
          });
          setSelectedTextLayerId(null);
          setSelectionIds([]);
          setEditingTextLayerId(null);
          const overlayJson = placedDoc.overlay.layers.length ? JSON.stringify(placedDoc.overlay) : null;
          const extrasJson = Object.keys(placedDoc.extras).length ? JSON.stringify(placedDoc.extras) : null;
          const activeId = posterActivePageIdRef.current;
          setPosterPages((pages) => {
            const merged = mergeActivePosterPageSnapshot(pages, activeId, {
              ...live,
              canvasW: w,
              canvasH: h,
              imageUrl: canvasUrl,
              displayUrl: canvasUrl,
              textDoc: placedDoc,
            });
            if (!activeId) return merged;
            return merged.map((p) =>
              p.id === activeId
                ? {
                    ...p,
                    width: w,
                    height: h,
                    imageUrl: canvasUrl,
                    textOverlayJson: overlayJson,
                    textExtrasJson: extrasJson,
                    selectedTextLayerId: null,
                    imageOmitted: false,
                  }
                : p,
            );
          });
          setTool("templates");
          toast({
            title: "已添加到当前页",
            message: `${preset.label} · ${w}×${h}px`,
            variant: "success",
          });
          return;
        }

        const { url, w, h } = await commitPosterCanvas(
          preset.width,
          preset.height,
          preset.label,
          layered ? undefined : preset.thumbSrc,
        );

        const nextProjectName = generateImageEditorPosterProjectName(preset.label);
        setPosterProjectName(nextProjectName);

        let placedDoc: ImageEditorTextDocument | null = null;
        let canvasUrl = url;
        let bgPreview: string | null = layered ? null : preset.thumbSrc ? imageEditorPosterTemplateSrc(preset.thumbSrc) : url;

        if (layered && preset.trackId && preset.thumbSrc) {
          const posterId = posterTemplateDecomposePosterId(preset.trackId);
          const src = imageEditorPosterTemplateSrc(preset.thumbSrc);
          const pack = await ensurePosterTemplateDecompose(posterId, src);
          markPosterDecomposeComplete();
          const synced = syncTextDocumentExportSize(emptyImageEditorTextDocument(w), w);

          if (posterDecomposePackViable(pack)) {
            bgPreview = posterDecomposeBackgroundUrl(pack, src);
            canvasUrl = url;
            setImageUrl(url);
            setDisplayUrl(url);
            setNaturalW(w);
            setNaturalH(h);

            const placed = placePosterTemplateFromDecompose(synced, {
              sample: preset.label,
              posterId,
              imgW: pack.imgW,
              imgH: pack.imgH,
              layers: pack.layers,
              exportW: w,
              exportH: h,
              layersOnlyCanvas: true,
              templateFallbackSrc: src,
            });
            if (placed.placementIncomplete) {
              toast({
                title: "部分图层未识别",
                message: "已自动垫入「参考底图」补全缺口，可在图层列表隐藏或删除该底图。",
                variant: "default",
              });
            }
            if (placed.layerIds.length) {
              placedDoc = placed.doc;
              setTextDoc(placed.doc);
              posterTextHistoryRef.current = [];
              posterTextHistoryIdxRef.current = -1;
              posterTextHistorySkipRef.current = true;
              pushPosterTextHistory(placed.doc);
              queueMicrotask(() => {
                posterTextHistorySkipRef.current = false;
              });
              setSelectedTextLayerId(null);
              setSelectionIds([]);
              setEditingTextLayerId(null);
              setPosterSplitTemplate({ posterId, templateSrc: src, sample: preset.label });
              setCompareBaseUrl(src);
            }
          } else {
            toast({
              title: "分层不完整",
              message: "已按整张模板显示，可稍后再试或换一张。",
            });
            const thumbData = await urlToDataUrl(src);
            const thumbImg = await loadImage(thumbData);
            const fittedThumb = fitImageCoverToCanvasDataUrl(thumbImg, w, h);
            if (fittedThumb) {
              canvasUrl = fittedThumb;
              setImageUrl(fittedThumb);
              setDisplayUrl(fittedThumb);
            }
            setNaturalW(w);
            setNaturalH(h);
            setTextDoc(emptyImageEditorTextDocument(w));
            setSelectedTextLayerId(null);
            setSelectionIds([]);
            setEditingTextLayerId(null);
            bgPreview = src;
            setPosterSplitTemplate(null);
          }
        } else {
          setPosterSplitTemplate(null);
        }

        setPosterBgPreviewUrl(bgPreview);
        refitCanvasPreview();

        const overlayJson = placedDoc ? JSON.stringify(placedDoc.overlay) : null;
        const extrasJson =
          placedDoc && Object.keys(placedDoc.extras).length ? JSON.stringify(placedDoc.extras) : null;

        setPosterPages((pages) => {
          const activeId = posterActivePageIdRef.current ?? pages[0]?.id ?? null;
          const merged = mergeActivePosterPageSnapshot(pages, activeId, {
            ...posterLiveRef.current,
            canvasW: w,
            canvasH: h,
            imageUrl: canvasUrl,
            displayUrl: canvasUrl,
            bgPreviewUrl: bgPreview,
            textDoc: placedDoc ?? posterLiveRef.current.textDoc,
          });
          const pagePatch = {
            width: w,
            height: h,
            imageUrl: canvasUrl,
            bgPreviewUrl: bgPreview,
            imageOmitted: false,
            textOverlayJson: overlayJson,
            textExtrasJson: extrasJson,
            selectedTextLayerId: null,
            projectName: nextProjectName,
          };
          if (mode === "all") {
            return merged.map((p) => ({ ...p, ...pagePatch }));
          }
          if (!activeId) return merged;
          return merged.map((p) => (p.id === activeId ? { ...p, ...pagePatch } : p));
        });
        setTool("templates");
        toast({
          title: layered ? "模板已分层" : "已应用模板",
          message: layered
            ? `${preset.label} · ${w}×${h}px，左栏仍在模板；点画布图层可编辑`
            : `${preset.label} · ${w}×${h}px`,
          variant: "success",
        });
      } catch (e) {
        if (rollback?.id) {
          restorePosterPageToStudio({
            id: rollback.id,
            width: rollback.live.canvasW,
            height: rollback.live.canvasH,
            imageUrl: rollback.live.imageUrl ?? rollback.live.displayUrl,
            bgPreviewUrl: rollback.live.bgPreviewUrl,
            textOverlayJson: rollback.live.textDoc.overlay.layers.length
              ? JSON.stringify(rollback.live.textDoc.overlay)
              : null,
            textExtrasJson: Object.keys(rollback.live.textDoc.extras).length
              ? JSON.stringify(rollback.live.textDoc.extras)
              : null,
            selectedTextLayerId: rollback.live.selectedTextLayerId,
            projectName: rollback.live.projectName,
          });
        }
        void alert({
          title: layered ? "无法完成分层" : "无法应用模板",
          message: e instanceof Error ? e.message : "请换较小尺寸或稍后重试",
          variant: "error",
        });
      } finally {
        if (layered) {
          setPosterDecomposeRunning(false);
          setBusy(false);
        }
      }
    },
    [
      alert,
      commitPosterCanvas,
      markPosterDecomposeComplete,
      pushPosterTextHistory,
      readPosterLive,
      rememberBlankCanvas,
      restorePosterPageToStudio,
      toast,
    ],
  );

  const openLocalPosterTemplate = useCallback(
    async (src: string, mode: PosterTemplateReplaceMode) => {
      const source = src.trim();
      if (!source) return;
      if (mode === "new-page") {
        const live = readPosterLive();
        const activeId = posterActivePageIdRef.current;
        const blank = createImageEditorPosterPage({
          width: live.canvasW,
          height: live.canvasH,
          imageUrl: null,
        });
        setPosterPages((pages) => {
          const withSnapshot = mergeActivePosterPageSnapshot(pages, activeId, live);
          return insertPosterPageAfter(withSnapshot, activeId, blank);
        });
        posterActivePageIdRef.current = blank.id;
        setPosterActivePageId(blank.id);
        restorePosterPageToStudio(blank);
        await openLocalPosterTemplateRef.current(source, "current");
        return;
      }
      setBusy(true);
      setPosterDecomposeRunning(true);
      try {
        if (mode === "append") {
          const live = readPosterLive();
          const img = await loadImage(source);
          const w = Math.max(200, live.canvasW || clampPosterCanvasDimension(img.naturalWidth));
          const h = Math.max(200, live.canvasH || clampPosterCanvasDimension(img.naturalHeight));
          let canvasUrl = live.imageUrl ?? live.displayUrl;
          if (!canvasUrl) {
            canvasUrl = createSolidCanvasDataUrl(w, h);
            rememberBlankCanvas(canvasUrl);
            setImageUrl(canvasUrl);
            setDisplayUrl(canvasUrl);
            setNaturalW(w);
            setNaturalH(h);
            setCanvasW(w);
            setCanvasH(h);
          }
          const posterId = posterMergedImageDecomposePosterId();
          const pack = await ensurePosterMergedImageDecompose(posterId, source);
          markPosterDecomposeComplete();
          if (!posterDecomposePackViable(pack)) {
            throw new Error("拆层结果不完整，请换一张或稍后重试");
          }
          const placed = placePosterTemplateFromDecompose(emptyImageEditorTextDocument(w), {
            sample: "本地上传",
            posterId,
            imgW: pack.imgW,
            imgH: pack.imgH,
            layers: pack.layers,
            exportW: w,
            exportH: h,
            layersOnlyCanvas: true,
            templateFallbackSrc: source,
          });
          if (!placed.layerIds.length) throw new Error("未生成可编辑图层");
          const placedDoc = appendImageEditorTextDocuments(
            syncTextDocumentExportSize(live.textDoc, w),
            placed.doc,
          );
          posterTextHistorySkipRef.current = true;
          setTextDoc(placedDoc);
          pushPosterTextHistory(placedDoc);
          queueMicrotask(() => {
            posterTextHistorySkipRef.current = false;
          });
          setSelectedTextLayerId(null);
          setSelectionIds([]);
          setEditingTextLayerId(null);
          const overlayJson = JSON.stringify(placedDoc.overlay);
          const extrasJson = Object.keys(placedDoc.extras).length ? JSON.stringify(placedDoc.extras) : null;
          const activeId = posterActivePageIdRef.current;
          setPosterPages((pages) => {
            const merged = mergeActivePosterPageSnapshot(pages, activeId, {
              ...live,
              canvasW: w,
              canvasH: h,
              imageUrl: canvasUrl,
              displayUrl: canvasUrl,
              textDoc: placedDoc,
            });
            if (!activeId) return merged;
            return merged.map((p) =>
              p.id === activeId
                ? {
                    ...p,
                    textOverlayJson: overlayJson,
                    textExtrasJson: extrasJson,
                    selectedTextLayerId: null,
                    imageOmitted: false,
                  }
                : p,
            );
          });
          toast({
            title: "已添加到当前页",
            message: "本地上传图层已加到当前页",
            variant: "success",
          });
          return;
        }
        const img = await loadImage(source);
        const w = clampPosterCanvasDimension(img.naturalWidth);
        const h = clampPosterCanvasDimension(img.naturalHeight);
        const { url, w: cw, h: ch } = await commitPosterCanvas(w, h, "本地上传");
        const nextProjectName = generateImageEditorPosterProjectName("本地上传");
        setPosterProjectName(nextProjectName);
        const posterId = posterMergedImageDecomposePosterId();
        const pack = await ensurePosterMergedImageDecompose(posterId, source);
        markPosterDecomposeComplete();
        if (!posterDecomposePackViable(pack)) {
          throw new Error("拆层结果不完整，请换一张或稍后重试");
        }
        const synced = syncTextDocumentExportSize(emptyImageEditorTextDocument(cw), cw);
        const placed = placePosterTemplateFromDecompose(synced, {
          sample: "本地上传",
          posterId,
          imgW: pack.imgW,
          imgH: pack.imgH,
          layers: pack.layers,
          exportW: cw,
          exportH: ch,
          layersOnlyCanvas: true,
          templateFallbackSrc: source,
        });
        if (!placed.layerIds.length) throw new Error("未生成可编辑图层");
        if (placed.placementIncomplete) {
          toast({
            title: "部分图层未识别",
            message: "已自动垫入「参考底图」补全缺口，可在图层列表隐藏或删除该底图。",
          });
        }
        setImageUrl(url);
        setDisplayUrl(url);
        persistImageUrlRef.current = url;
        setSessionPersistUrl(url);
        setNaturalW(cw);
        setNaturalH(ch);
        posterTextHistorySkipRef.current = true;
        setTextDoc(placed.doc);
        posterTextHistoryRef.current = [];
        posterTextHistoryIdxRef.current = -1;
        pushPosterTextHistory(placed.doc);
        queueMicrotask(() => {
          posterTextHistorySkipRef.current = false;
        });
        setSelectedTextLayerId(null);
        setSelectionIds([]);
        setEditingTextLayerId(null);
        setPosterSplitTemplate({ posterId, templateSrc: source, sample: "本地上传" });
        setCompareBaseUrl(source);
        setPosterBgPreviewUrl(posterDecomposeBackgroundUrl(pack, source));
        const overlayJson = JSON.stringify(placed.doc.overlay);
        const extrasJson = Object.keys(placed.doc.extras).length ? JSON.stringify(placed.doc.extras) : null;
        setPosterPages((pages) => {
          const activeId = posterActivePageIdRef.current ?? pages[0]?.id ?? null;
          const merged = mergeActivePosterPageSnapshot(pages, activeId, {
            ...posterLiveRef.current,
            canvasW: cw,
            canvasH: ch,
            imageUrl: url,
            displayUrl: url,
            bgPreviewUrl: posterDecomposeBackgroundUrl(pack, source),
            textDoc: placed.doc,
          });
          const pagePatch = {
            width: cw,
            height: ch,
            imageUrl: url,
            bgPreviewUrl: posterDecomposeBackgroundUrl(pack, source),
            imageOmitted: false,
            textOverlayJson: overlayJson,
            textExtrasJson: extrasJson,
            selectedTextLayerId: null,
            projectName: nextProjectName,
          };
          if (mode === "all") return merged.map((p) => ({ ...p, ...pagePatch }));
          if (!activeId) return merged;
          return merged.map((p) => (p.id === activeId ? { ...p, ...pagePatch } : p));
        });
        toast({
          title: "模板已分层",
          message: `本地上传 · ${cw}×${ch}px，已按模板拆成图层`,
          variant: "success",
        });
      } catch (error) {
        try {
          const img = await loadImage(source);
          const w = clampPosterCanvasDimension(img.naturalWidth);
          const h = clampPosterCanvasDimension(img.naturalHeight);
          const fitted = fitImageCoverToCanvasDataUrl(img, w, h);
          if (fitted) {
            setImageUrl(fitted);
            setDisplayUrl(fitted);
            setNaturalW(w);
            setNaturalH(h);
            setCanvasW(w);
            setCanvasH(h);
            setTextDoc(emptyImageEditorTextDocument(w));
          }
        } catch {
          /* 成图也放不回去时，保留前面的空白画布 */
        }
        await alert({
          title: "无法完成分层",
          message: error instanceof Error ? error.message : "请换较小尺寸或稍后重试",
          variant: "error",
        });
      } finally {
        setPosterDecomposeRunning(false);
        setBusy(false);
      }
    },
    [
      alert,
      commitPosterCanvas,
      markPosterDecomposeComplete,
      pushPosterTextHistory,
      readPosterLive,
      rememberBlankCanvas,
      restorePosterPageToStudio,
      toast,
    ],
  );
  openLocalPosterTemplateRef.current = openLocalPosterTemplate;

  const selectPosterPage = useCallback(
    (id: string) => {
      if (id === posterActivePageId) return;
      const live = readPosterLive();
      const next = mergeActivePosterPageSnapshot(posterPages, posterActivePageId, live);
      const target = next.find((p) => p.id === id);
      if (!target) return;
      setPosterPages(next);
      setPosterActivePageId(id);
      posterActivePageIdRef.current = id;
      restorePosterPageToStudio(target);
    },
    [posterActivePageId, posterPages, readPosterLive, restorePosterPageToStudio],
  );

  const addPosterPageBelow = useCallback(
    (page: ImageEditorPosterPage) => {
      const live = readPosterLive();
      const withSnapshot = mergeActivePosterPageSnapshot(posterPages, posterActivePageId, live);
      setPosterPages(insertPosterPageAfter(withSnapshot, posterActivePageId, page));
      setPosterActivePageId(page.id);
      posterActivePageIdRef.current = page.id;
      restorePosterPageToStudio(page);
    },
    [posterActivePageId, posterPages, readPosterLive, restorePosterPageToStudio],
  );

  const posterPageIndex = posterPages.findIndex((p) => p.id === posterActivePageId);
  const posterPageCurrent = posterPageIndex >= 0 ? posterPageIndex + 1 : 1;

  const openPosterPagesPanel = useCallback(() => {
    setPosterPages((pages) => mergeActivePosterPageSnapshot(pages, posterActivePageId, readPosterLive()));
    setLeftPanelOpen(true);
    setTool("pages");
  }, [posterActivePageId, readPosterLive]);

  const goPosterPageByOffset = useCallback(
    (offset: number) => {
      const idx = posterPages.findIndex((p) => p.id === posterActivePageId);
      const next = posterPages[idx + offset];
      if (!next) return;
      selectPosterPage(next.id);
    },
    [posterActivePageId, posterPages, selectPosterPage],
  );

  const addBlankPosterPage = useCallback(() => {
    const active = posterPages.find((p) => p.id === posterActivePageId) ?? posterPages[0];
    addPosterPageBelow(
      createImageEditorPosterPage({
        width: active?.width,
        height: active?.height,
        imageUrl: null,
      }),
    );
  }, [addPosterPageBelow, posterActivePageId, posterPages]);

  const duplicateActivePosterPage = useCallback(() => {
    const snapshotPages = mergeActivePosterPageSnapshot(
      posterPages,
      posterActivePageId,
      readPosterLive(),
    );
    const active = snapshotPages.find((p) => p.id === posterActivePageId) ?? snapshotPages[0];
    if (!active) return;
    addPosterPageBelow(duplicatePosterPage(active));
  }, [addPosterPageBelow, posterActivePageId, posterPages, readPosterLive]);

  const deletePosterPage = useCallback(
    async (id: string) => {
      const snapshotPages = mergeActivePosterPageSnapshot(
        posterPages,
        posterActivePageId,
        readPosterLive(),
      );
      if (snapshotPages.length <= 1) {
        await alert({
          title: "无法删除",
          message: "至少需要保留 1 页。",
          variant: "error",
        });
        return;
      }
      const index = snapshotPages.findIndex((p) => p.id === id);
      if (index < 0) return;
      const ok = await doubleConfirm({
        title: `删除第 ${index + 1} 页`,
        message: "将删除该页画布与图层。",
        secondTitle: "不可恢复",
        secondMessage: "删除后该页内容不可恢复。",
        confirmLabel: "删除",
      });
      if (!ok) return;
      const { pages: next, nextActiveId } = removePosterPage(
        snapshotPages,
        id,
        posterActivePageId,
      );
      setPosterPages(next);
      if (nextActiveId && nextActiveId !== posterActivePageId) {
        const target = next.find((p) => p.id === nextActiveId);
        setPosterActivePageId(nextActiveId);
        if (target) restorePosterPageToStudio(target);
      }
    },
    [alert, doubleConfirm, posterActivePageId, posterPages, readPosterLive, restorePosterPageToStudio],
  );

  const placeSticker = useCallback(
    async (src: string) => {
      if (!imageUrl) {
        await alert({ title: "请先打开图片", message: "打开或上传一张图片后，素材会叠到画面上。" });
        return false;
      }
      try {
        const synced = syncTextDocumentExportSize(textDoc, textExportW);
        const { doc, layerId } = await createImageEditorStickerLayer(synced, src, textExportW, textExportH);
        setTextDoc(bringImageEditorLayersToFront(doc, [layerId]));
        setSelectedTextLayerId(layerId);
        setSelectionIds([layerId]);
        setEditingTextLayerId(null);
        toast({ title: "已添加素材", message: "可在画布上拖动、拉伸，右栏调整属性。", variant: "success" });
        return true;
      } catch (e) {
        await alert({
          title: "无法添加素材",
          message: e instanceof Error ? e.message : "加载失败",
          variant: "error",
        });
        return false;
      }
    },
    [alert, imageUrl, textDoc, textExportH, textExportW, toast],
  );

  const placeBackground = useCallback(
    async (src: string) => {
      try {
        const url = await compositeImageEditorBackground(imageUrl, src);
        applyUrl(url);
        toast({ title: imageUrl ? "已添加背景" : "已使用背景", variant: "success" });
        return true;
      } catch (e) {
        await alert({
          title: "无法添加背景",
          message: e instanceof Error ? e.message : "合成失败",
          variant: "error",
        });
        return false;
      }
    },
    [alert, applyUrl, imageUrl, toast],
  );

  const addWarpedTitle = useCallback(() => {
    if (!imageUrl) {
      void alert({ title: "请先打开图片", message: "打开图片后可以添加变形文字。" });
      return;
    }
    openTextToolPanel();
    setTextDoc((prev) => {
      const synced = syncTextDocumentExportSize(prev, textExportW);
      const { doc, layerId } = createQuickTextLayer(synced, "title", textExportW, textExportH);
      setSelectedTextLayerId(layerId);
      setEditingTextLayerId(null);
      return patchImageEditorTextExtras(doc, layerId, { warpId: "arc" });
    });
  }, [alert, imageUrl, openTextToolPanel, textExportH, textExportW]);

  const addEffectText = useCallback(() => {
    if (!imageUrl) {
      void alert({ title: "请先打开图片", message: "打开图片后可以添加特效文字。" });
      return;
    }
    setLeftPanelOpen(true);
    setTool("text");
    setTextDoc((prev) => {
      const synced = syncTextDocumentExportSize(prev, textExportW);
      const { doc, layerId } = createQuickTextLayer(synced, "title", textExportW, textExportH);
      setSelectedTextLayerId(layerId);
      setEditingTextLayerId(null);
      return doc;
    });
    setAiFlowerOpen(true);
  }, [alert, imageUrl, textExportH, textExportW]);

  const toolPanel = (() => {
    switch (tool) {
      case "pages":
        return (
          <ImageEditorPosterPagesPanel
            pages={mergeActivePosterPageSnapshot(posterPages, posterActivePageId, readPosterLive())}
            activeId={posterActivePageId}
            disabled={busy}
            onSelect={selectPosterPage}
            onAddBelow={addPosterPageBelow}
            onDelete={(id) => {
              void deletePosterPage(id);
            }}
          />
        );
      case "templates":
        return (
          <ImageEditorPosterTemplatePanel
            disabled={busy}
            onRequestTemplate={(p) => {
              if (!posterStudioHasContent()) {
                void applyPosterTemplate(p, "current");
                return;
              }
              setPosterReplacePreset(p);
            }}
          />
        );
      case "add":
        return (
          <ImageEditorAddPanel
            disabled={busy}
            onUpload={() => fileInputRef.current?.click()}
            onMyImages={() => setAssetOpen(true)}
            onLibrary={() => setAssetOpen(true)}
            onAddText={(kind) => {
              if (!imageUrl) {
                void alert({ title: "请先打开图片", message: "打开图片后可以添加文字。" });
                return;
              }
              onAddQuickText(kind);
            }}
            onWarpText={addWarpedTitle}
            onEffectText={addEffectText}
            onMoreText={openTextToolPanel}
            onPlace={placeSticker}
            onBackground={placeBackground}
          />
        );
      case "adjust":
        return (
          <ImageEditorAdjustPanel
            tab={adjustTab}
            onTab={(tab) => {
              setAdjustTab(tab);
              if (tab === "ratio") setLosslessResize(false);
            }}
            targetWidth={canvasW}
            targetHeight={canvasH}
            naturalWidth={naturalW}
            naturalHeight={naturalH}
            lockAspect={lockAspect}
            losslessResize={losslessResize}
            onLosslessResize={setLosslessResize}
            customPresets={customPresets}
            onAddCustomPreset={() => {
              const id = `custom-${canvasW}x${canvasH}-${Date.now()}`;
              const next = [
                ...customPresets.filter((p) => p.width !== canvasW || p.height !== canvasH),
                { id, label: `自定义 ${canvasW}×${canvasH}`, width: canvasW, height: canvasH },
              ];
              setCustomPresets(next);
              writeImageEditorCustomPresets(next);
              toast({ title: "已添加自定义尺寸", variant: "success" });
            }}
            onWidth={setTargetWidth}
            onHeight={setTargetHeight}
            onToggleLock={() => setLockAspect((v) => !v)}
            onPreset={(w, h) => {
              setCanvasW(w);
              setCanvasH(h);
              setFrameOffset({ x: 0, y: 0 });
              refitCanvasPreview();
              rememberStep({ canvasW: w, canvasH: h, offsetX: 0, offsetY: 0 });
            }}
            onFreeCrop={() => {
              if (naturalW < 1 || naturalH < 1) return;
              if (adjustTab === "resize") {
                setCanvasW(naturalW);
                setCanvasH(naturalH);
                setFrameOffset({ x: 0, y: 0 });
                refitCanvasPreview();
                rememberStep({ canvasW: naturalW, canvasH: naturalH, offsetX: 0, offsetY: 0 });
                return;
              }
              const next = fullImageCropRect(naturalW, naturalH);
              cropRectRef.current = next;
              setCropRect(next);
              setCanvasW(naturalW);
              setCanvasH(naturalH);
              rememberStep({ canvasW: naturalW, canvasH: naturalH, crop: next });
            }}
            onRotateCw={() => {
              const next = stepRotateDeg(rotateDeg, 45);
              setRotateDeg(next);
              rememberStep({ rotateDeg: next });
            }}
            onRotateCcw={() => {
              const next = stepRotateDeg(rotateDeg, -45);
              setRotateDeg(next);
              rememberStep({ rotateDeg: next });
            }}
            onFlipH={() => {
              setFlipH((v) => !v);
              rememberStep({ flipH: !flipH });
            }}
            onFlipV={() => {
              setFlipV((v) => !v);
              rememberStep({ flipV: !flipV });
            }}
            onCancel={cancelAdjustInteraction}
            sectionOpen={adjustSectionOpen}
            onSectionOpenChange={(open) => {
              setAdjustSectionOpen(open);
              if (open) setCorrectionOpen(false);
            }}
            onApply={() => void commitExport()}
            busy={busy}
            hasImage={Boolean(imageUrl)}
            correctionOpen={correctionOpen}
            onToggleCorrection={() => {
              if (correctionOpen) {
                setCorrectionOpen(false);
                return;
              }
              setAdjustSectionOpen(false);
              setCorrectionOpen(true);
            }}
            onCloseCorrection={() => setCorrectionOpen(false)}
            correctionPanel={
              <ImageCorrectionPanel
                value={correction}
                disabled={!imageUrl || busy}
                onChange={(next) => {
                  setCorrection(next);
                  scheduleStep();
                }}
                onReset={() => setCorrection(IMAGE_EDITOR_CORRECTION_DEFAULT)}
              />
            }
            shapeMask={shapeMask}
            onShapeMask={onShapeMaskChange}
            onRatioPreset={pickRatioPreset}
          />
        );
      case "text":
        if (aiFlowerOpen && selectedTextLayer) {
          const flowerExtras = textDoc.extras[selectedTextLayer.id] ?? {};
          return (
            <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] px-3 py-3 shadow-sm">
              <ImageEditorAiFlowerPanel
                layer={selectedTextLayer}
                extras={flowerExtras}
                disabled={!imageUrl || busy}
                onBack={() => setAiFlowerOpen(false)}
                onContent={(text) => setTextDoc((d) => updateImageEditorTextContent(d, selectedTextLayer.id, text))}
                onFont={(fontFamily) => setTextDoc((d) => patchImageEditorTextLayer(d, selectedTextLayer.id, { fontFamily }))}
                onBold={() =>
                  setTextDoc((d) =>
                    patchImageEditorTextLayer(d, selectedTextLayer.id, {
                      fontWeight: selectedTextLayer.fontWeight === "normal" ? "bold" : "normal",
                    }),
                  )
                }
                onItalic={() =>
                  setTextDoc((d) =>
                    patchImageEditorTextExtras(d, selectedTextLayer.id, { italic: !flowerExtras.italic }),
                  )
                }
                onGenerate={(flowerId) => {
                  setTextDoc((d) => applyImageEditorFlower(d, selectedTextLayer.id, flowerId));
                  toast({ title: "已套用花字", message: "样式已写到当前文字" });
                }}
              />
            </div>
          );
        }
        return (
          <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] px-3 py-3 shadow-sm">
            <ImageEditorTextPanel
              disabled={!overlayPlacementReady || busy}
              onAdd={onAddQuickText}
              onPickTemplate={onPickTextTemplate}
              materialsEntry={posterWorkspace}
              onPlaceMaterial={placeSticker}
            />
          </div>
        );
      case "erase":
        return (
          <ImageEditorErasePanel
            tab={eraseTab}
            onTab={setEraseTab}
            targets={eraseTargets}
            onToggleTarget={(id) => {
              if (eraseRunning) return;
              if (eraseTargets[id]) {
                setEraseTargets((prev) => ({ ...prev, [id]: false }));
                return;
              }
              void runAutoErase(id);
            }}
            selectTool={eraseSelectTool}
            onSelectTool={setEraseSelectTool}
            brushSize={eraseBrush}
            onBrushSize={setEraseBrush}
            busy={eraseRunning}
            onClear={() => eraseLayerRef.current?.clear()}
            onReset={() => {
              setEraseTargets({});
              setEraseBrush(25);
              setEraseSelectTool("brush");
              setEraseNotice(null);
              eraseLayerRef.current?.clear();
            }}
            onStart={() => void runManualErase()}
          />
        );
      case "cutout":
        return (
          <ToolPanelCard title="抠图">
          <div className="space-y-3">
            <p className="text-[11px] text-[var(--ie-subtle)]">智能抠图，移除背景保留主体（走 Gateway 图像处理）。</p>
            {!modelsLoaded ? <p className="text-[10px] text-[var(--ie-subtle)]">加载模型…</p> : null}
            <EcomButtonPrimary type="button" className="w-full" disabled={!imageUrl || busy} onClick={() => void openCutout()}>
              一键抠图
            </EcomButtonPrimary>
          </div>
          </ToolPanelCard>
        );
      case "hd":
        return (
          <ImageEditorHdPanel
            mode={hdMode}
            keepOriginalSize={hdKeepSize}
            busy={busy}
            disabled={!imageUrl || busy}
            onMode={setHdMode}
            onKeepOriginalSize={setHdKeepSize}
            onStart={() => void runEnhance()}
          />
        );
      case "color":
        return (
          <ImageEditorColorPanel
            imageUrl={colorSourceUrl ?? imageUrl}
            selectedId={colorGradeId}
            openGroup={colorGroup}
            busy={colorRunning}
            eraseArmed={recolorArmed}
            eraseBrush={recolorBrush}
            onOpenGroup={(group) => {
              setColorGroup(group);
              if (group !== "recolor") setRecolorArmed(false);
            }}
            onResetSelection={() => {
              setColorGradeId(null);
              setColorGroup(null);
              setRecolorArmed(false);
            }}
            onPick={(id) => void runColorGrade(id)}
            onAdjust={(adjust, label) => void runColorAdjust(adjust, label)}
            onPreview={(css) => {
              if (css) lockColorSource();
              setColorPreviewCss(css);
            }}
            onRestore={restoreColorSource}
            onEraseArm={setRecolorArmed}
            onEraseBrush={setRecolorBrush}
            onEraseClear={clearRecolorStrokes}
          />
        );
      case "assets":
        return (
          <div className="space-y-3">
            <ToolPanelCard title="我的">
              <EcomButtonSecondary type="button" className="w-full" onClick={() => setAssetOpen(true)}>
                打开资产库
              </EcomButtonSecondary>
            </ToolPanelCard>
            {posterWorkspace ? (
              <ImageEditorGenerationRecordsPanel
                records={generationRecords}
                disabled={busy}
                onSelect={loadGenerationRecord}
                onRemove={(id) => void removeGenerationRecord(id)}
              />
            ) : null}
          </div>
        );
      case "more":
        return (
          <ImageEditorBasicToolsPanel
            disabled={busy}
            onCutout={() => {
              void openCutout();
            }}
            onEnhance={() => goToInEditorTool("hd")}
            onInpaint={() => {
              void openInpaint();
            }}
            onAiGenerate={openAiGen}
            onOutpaint={() => {
              void openOutpaint();
            }}
            onLayer={() => {
              void openLayer();
            }}
            onAiFlower={() => {
              if (!imageUrl) return;
              setTool("text");
              if (selectedTextLayerId) {
                setAiFlowerOpen(true);
                return;
              }
              void alert({
                title: "请先添加文字",
                message: "在「文字」工具中添加文本图层后，可使用 AI 花字。",
              });
            }}
          />
        );
      default:
        return null;
    }
  })();

  return (
    <>
      <EcomWorkspaceLayout fullWidth contentClassName="min-h-0">
      <div data-image-editor-theme className="flex h-full min-h-0 flex-col bg-[var(--ie-cream-deep)]">
        <ImageEditorHeader
          canUndo={viewDirty || historyIdx > 0 || (posterWorkspace && posterTextHistoryIdx > 0)}
          canRedo={
            posterWorkspace && posterTextHistoryIdx < posterTextHistoryRef.current.length - 1
              ? true
              : !viewDirty && historyIdx < history.length - 1 && history.length > 0
          }
          savedLabel={
            savedAt
              ? `${String(savedAt.getHours()).padStart(2, "0")}:${String(savedAt.getMinutes()).padStart(2, "0")} 已保存`
              : null
          }
          canDownload={Boolean(imageUrl)}
          onUndo={undo}
          onRedo={redo}
          onOpenFile={() => fileInputRef.current?.click()}
          onDownload={download}
          onOpenNewTab={openInNewTab}
          onMergeLayers={() => void mergeAllOverlayLayers()}
          onSplitLayers={() => void splitAllOverlayLayers()}
          onExport={(format, intent) => void exportImageEditor(format, intent)}
          hasOverlayLayers={textDoc.overlay.layers.length > 0}
          canSplitLayers={
            posterWorkspace &&
            Boolean(displayUrl ?? imageUrl) &&
            textDoc.overlay.layers.length === 0
          }
          leftCollapsed={!leftPanelOpen}
          rightCollapsed={!rightPanelOpen}
          onToggleLeft={() => setLeftPanelOpen((open) => !open)}
          panelsDisabled={cutoutOpen || inpaintOpen || outpaintOpen || aiGenOpen}
          onToggleRight={() => setRightPanelOpen((open) => !open)}
          onBeforeWorkspaceSwitch={onBeforeWorkspaceSwitch}
          posterProjectName={posterWorkspace ? posterProjectName : undefined}
          onPosterProjectNameChange={posterWorkspace ? onPosterProjectNameChange : undefined}
        />

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row lg:gap-2 lg:p-2">
          <div className="flex max-h-[50vh] min-h-0 w-full shrink-0 flex-row overflow-hidden lg:max-h-none lg:w-auto">
            <ImageEditorToolRail
              items={posterWorkspace ? IMAGE_EDITOR_POSTER_TOOL_RAIL : undefined}
              active={
                cutoutOpen ? "cutout" : inpaintOpen || outpaintOpen || aiGenOpen ? "more" : tool
              }
              disabled={busy && !cutoutOpen && !inpaintOpen && !outpaintOpen && !aiGenOpen}
              onSelect={(id) => {
                if (id === "cutout") {
                  if (cutoutOpen) return;
                  void openCutout();
                  return;
                }
                if (cutoutOpen) closeCutoutWorkspace();
                if (inpaintOpen) closeInpaintWorkspace();
                if (outpaintOpen) closeOutpaintWorkspace();
                if (aiGenOpen) closeAiGenWorkspace();
                if (layerOpen) closeLayerWorkspace();
                setLeftPanelOpen(true);
                if (id === "text") setAiFlowerOpen(false);
                if (posterWorkspace && (id === "pages" || tool === "pages")) {
                  setPosterPages((pages) =>
                    mergeActivePosterPageSnapshot(pages, posterActivePageId, readPosterLive()),
                  );
                }
                setTool(id);
              }}
            />
            {(leftPanelOpen || layerOpen) && !cutoutOpen && !inpaintOpen && !outpaintOpen && !aiGenOpen ? (
              <aside
                className={cn(
                  "ecom-scrollbar-thin flex min-h-0 w-[min(100%,320px)] flex-1 flex-col overflow-hidden bg-transparent p-2 pt-0 lg:shrink-0",
                  layerOpen ? "lg:w-[380px]" : "lg:w-[332px]",
                  !leftPanelOpen && "hidden",
                )}
              >
                {layerOpen && imageUrl ? (
                  <ImageEditorLayerWorkspace
                    imageUrl={imageUrl}
                    initialSession={layerSession}
                    onSessionChange={setLayerSession}
                    onExit={closeLayerWorkspace}
                    onApply={(url) => applyUrl(url)}
                  />
                ) : (
                  <div className="ecom-scrollbar-thin min-h-0 flex-1 overflow-y-auto">{toolPanel}</div>
                )}
              </aside>
            ) : null}
          </div>

          {cutoutOpen && imageUrl ? (
            <ImageEditorCutoutWorkspace
              imageUrl={imageUrl}
              saveRequest={cutoutSaveRequest}
              initialSubject={cutoutSubject}
              initialResultUrl={cutoutResultUrl}
              onSessionChange={onCutoutSession}
              onCancel={closeCutoutWorkspace}
              onApply={(url) => {
                applyUrl(url);
                closeCutoutWorkspace();
              }}
            />
          ) : null}
          {inpaintOpen && imageUrl ? (
            <ImageEditorInpaintWorkspace
              imageUrl={imageUrl}
              onCancel={closeInpaintWorkspace}
              onApply={(url) => {
                applyUrl(url);
                closeInpaintWorkspace();
              }}
            />
          ) : null}
          {outpaintOpen && imageUrl ? (
            <ImageEditorOutpaintWorkspace
              imageUrl={imageUrl}
              initialRatio={outpaintRatio}
              initialScale={outpaintScale}
              onSessionChange={(ratio, scale) => {
                setOutpaintRatio(ratio);
                setOutpaintScale(scale);
              }}
              onCancel={closeOutpaintWorkspace}
              onApply={(url) => {
                applyUrl(url);
                closeOutpaintWorkspace();
              }}
            />
          ) : null}
          {aiGenOpen ? (
            <ImageEditorAiGenWorkspace
              canvasImageUrl={imageUrl}
              onCancel={closeAiGenWorkspace}
              onApply={(url) => {
                applyUrl(url);
                closeAiGenWorkspace();
              }}
            />
          ) : null}
          <div
            className={cn(
              "flex min-h-0 min-w-0 flex-1 lg:rounded-xl lg:border lg:border-[var(--ie-border-soft)] lg:bg-[var(--ie-canvas-well)]",
              canvasFrameInteract || resizeInteract ? "overflow-visible" : "overflow-hidden",
              (cutoutOpen || inpaintOpen || outpaintOpen || aiGenOpen) && "hidden",
              "relative",
            )}
          >
            {eraseRunning || colorRunning || posterDecomposeRunning ? (
              <div className="absolute left-4 right-4 top-3 z-[80]">
                <ImageEditorTaskProgressBar
                  className="px-0 pt-0"
                  label={
                    eraseRunning ? "正在消除" : colorRunning ? "正在调色" : "正在分层"
                  }
                  progress={
                    eraseRunning ? eraseProgress : colorRunning ? colorProgress : posterDecomposeProgress
                  }
                />
              </div>
            ) : eraseNotice ? (
              <button
                type="button"
                className="absolute left-1/2 top-3 z-[80] flex max-w-[min(92%,440px)] -translate-x-1/2 items-center gap-2 rounded-lg bg-white px-3 py-2 text-left text-[13px] text-[#1d1d1f] shadow-md"
                onClick={() => setEraseNotice(null)}
              >
                <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#ff9f0a] text-[11px] font-semibold leading-none text-white">
                  !
                </span>
                {eraseNotice}
              </button>
            ) : null}
            <ImageEditorCanvasStage
              imageUrl={imageUrl}
              displayUrl={displayUrl}
              emptyVariant={posterWorkspace ? "poster" : "default"}
              posterCanvasFrame={posterWorkspace && Boolean(imageUrl)}
              posterLayersCompositor={
                posterWorkspace &&
                textDoc.overlay.layers.length > 0 &&
                textDoc.overlay.layers.some((layer) => textDoc.extras[layer.id]?.sellingDecomposed)
              }
              busy={busy || posterDecomposeRunning}
              cropMode={canvasCropInteract}
              canvasCropInteract={canvasCropInteract}
              resizeInteract={resizeInteract}
              correctionInteract={correctionInteract}
              lockAspect={lockAspect}
              shapeMask={previewShapeMask}
              fitInside={posterWorkspace ? false : losslessResize}
              frameOffsetX={frameOffset.x}
              frameOffsetY={frameOffset.y}
              onFrameOffset={(x, y) => {
                const next = placeImageInCanvas({
                  canvasW,
                  canvasH,
                  imageW: Math.max(1, naturalW),
                  imageH: Math.max(1, naturalH),
                  fitInside: losslessResize,
                  offsetX: x,
                  offsetY: y,
                });
                setFrameOffset({ x: next.offsetX, y: next.offsetY });
                scheduleStep();
              }}
              rotateDeg={rotateDeg}
              flipH={flipH}
              flipV={flipV}
              filterStyle={stageFilterStyle}
              correctionCss={correctionOpen ? imageEditorCorrectionCss(correction) : ""}
              compareUrl={resolvedCompareUrl}
              compareDisabled={compareDisabled}
              naturalWidth={posterWorkspace && imageUrl ? canvasW : naturalW}
              naturalHeight={posterWorkspace && imageUrl ? canvasH : naturalH}
              canvasWidth={canvasW}
              canvasHeight={canvasH}
              canvasFitNonce={canvasFitNonce}
              cropRect={cropRect}
              onCropRect={setCropRect}
              pasteReady={canvasPaste.pasteReady}
              dragOver={canvasPaste.dragOver}
              dropZoneProps={canvasPaste.dropZoneProps}
              onOpenFile={() => fileInputRef.current?.click()}
              onActivatePaste={canvasPaste.focusZone}
              shapeMaskInteract={false}
              onShapeMaskCancel={cancelAdjustInteraction}
              onShapeMaskConfirm={() => void commitExport()}
              onShapeMaskRotateDeg={setRotateDeg}
              onCanvasResize={onCanvasFrameResize}
              onShapeMaskResize={onCanvasFrameResize}
              baseDisplayUrl={baseDisplayUrl}
              cropPreviewUrl={cropPreviewUrl}
              cropDragging={canvasFrameDragging}
              onCanvasDragActiveChange={onCanvasDragActiveChange}
              onClearImage={() => void clearImage()}
              textInteract={textInteract}
              textOverlay={textDoc.overlay}
              textExtras={textDoc.extras}
              selectedTextLayerId={selectedTextLayerId}
              selectedTextLayerIds={selectionIds}
              editingTextLayerId={editingTextLayerId}
              onSelectTextLayer={handleSelectTextLayer}
              onEditTextLayer={handleEditTextLayer}
              onTextLayerPatch={(id, patch) => setTextDoc((d) => patchImageEditorTextLayer(d, id, patch))}
              onTextExtrasPatch={(id, patch) => setTextDoc((d) => patchImageEditorTextExtras(d, id, patch))}
              onTextContent={(id, text) => setTextDoc((d) => updateImageEditorTextContent(d, id, text))}
              onTextDuplicate={(id) => {
                setTextDoc((d) => {
                  const { doc, layerId } = duplicateImageEditorTextSelection(d, id);
                  setSelectedTextLayerId(layerId);
                  return doc;
                });
              }}
              onTextDelete={deleteTextSelection}
              onTextCopyStyle={onCopyTextStyle}
              onTextAiFlower={onTextAiFlower}
              onReorderTextLayers={(visualFrontToBackIds) => {
                setTextDoc((doc) => reorderImageEditorLayersByVisualOrder(doc, visualFrontToBackIds));
              }}
              onToggleTextLayerHidden={(layerId) => {
                const layer = textDoc.overlay.layers.find((item) => item.id === layerId);
                if (
                  layer &&
                  posterOverlayLayerIsBackground(layer, textDoc.extras[layerId], textExportW, textExportH)
                ) {
                  return;
                }
                setTextDoc((doc) => toggleImageEditorLayerHidden(doc, layerId));
              }}
              eraseOverlay={
                tool === "erase" && imageUrl ? (
                  <ImageEditorEraseLayer
                    ref={eraseLayerRef}
                    tool={eraseTab === "manual" ? "brush" : eraseSelectTool}
                    brushSize={eraseBrush}
                    disabled={eraseRunning}
                    imageWidth={naturalW || canvasW}
                    imageHeight={naturalH || canvasH}
                    onStrokeEnd={eraseTab === "manual" ? () => void runManualErase() : undefined}
                  />
                ) : tool === "color" && colorGroup === "recolor" && recolorArmed && imageUrl ? (
                  <RecolorProtectLayer
                    key={recolorStrokeVersion}
                    brushSize={recolorBrush}
                    onStroke={(stroke) => {
                      recolorStrokesRef.current = [...recolorStrokesRef.current, stroke].slice(-80);
                    }}
                    onStrokeEnd={() => {
                      const last = lastColorAdjust.current;
                      if (last?.adjust.recolorSource && last.adjust.recolorTarget) {
                        void runColorAdjust(last.adjust, last.label);
                      }
                    }}
                  />
                ) : null
              }
            />
            {posterWorkspace && posterPages.length > 0 ? (
              <ImageEditorPosterPageChrome
                current={posterPageCurrent}
                total={posterPages.length}
                disabled={busy || posterDecomposeRunning}
                canPrev={posterPageIndex > 0}
                canNext={posterPageIndex >= 0 && posterPageIndex < posterPages.length - 1}
                canDelete={posterPages.length > 1}
                onOpenPages={openPosterPagesPanel}
                onPrev={() => goPosterPageByOffset(-1)}
                onNext={() => goPosterPageByOffset(1)}
                onAdd={addBlankPosterPage}
                onDuplicate={duplicateActivePosterPage}
                onDelete={() => {
                  if (posterActivePageId) void deletePosterPage(posterActivePageId);
                }}
              />
            ) : null}
          </div>

          <div
            className={cn(
              "flex min-h-0 w-full shrink-0 flex-col overflow-x-visible overflow-y-hidden border-t border-[var(--ie-border-soft)] lg:h-full lg:w-[300px] lg:self-stretch lg:border-l lg:border-t-0",
              (!rightPanelOpen || cutoutOpen || inpaintOpen || outpaintOpen || aiGenOpen) && "hidden",
            )}
          >
            {posterWorkspace && !imageUrl ? (
              <ImageEditorPosterIdleRightPanel />
            ) : posterWorkspace && imageUrl && selectedTextLayer ? (
              <ImageEditorTextInspector
                doc={textDoc}
                selectedLayer={selectedTextLayer}
                exportW={textExportW}
                exportH={textExportH}
                disabled={busy || posterLayerEditBusy}
                applying={posterLayerEditBusy}
                posterTextBaseline={rememberPosterTextBaseline(textDoc, selectedTextLayer.id, posterTextBaselineRef.current)}
                posterCopyDraft={
                  posterTextCopyDrafts[`${selectedTextLayer.id}:${textDoc.extras[selectedTextLayer.id]?.posterSrc ?? ""}`]
                }
                onPosterCopyDraft={(value) => {
                  const key = `${selectedTextLayer.id}:${textDoc.extras[selectedTextLayer.id]?.posterSrc ?? ""}`;
                  setPosterTextCopyDrafts((prev) => ({ ...prev, [key]: value }));
                }}
                onChange={setTextDoc}
                onApplyPosterText={(id, text, baseline) => {
                  void applyPosterTextParams(id, text, baseline);
                }}
                onDuplicate={() => {
                  const id = selectedTextLayer.id;
                  setTextDoc((d) => {
                    const { doc, layerId } = duplicateImageEditorTextSelection(d, id);
                    setSelectedTextLayerId(layerId);
                    return doc;
                  });
                }}
                onAiFlower={() => onTextAiFlower(selectedTextLayer.id)}
                onMergeLayers={mergeTextSelection}
                onUngroupSelling={onUngroupSelling}
                selectionIds={selectionIds}
                onDeleteLayer={deleteTextSelection}
                onReplaceImage={() => {
                  const id = selectedTextLayer.id;
                  const extras = textDoc.extras[id];
                  if (
                    extras?.decomposeRole === "background" ||
                    posterOverlayLayerIsBackground(selectedTextLayer, extras, textExportW, textExportH)
                  ) {
                    setPosterBgPickLayerId(id);
                    return;
                  }
                  posterAssetPickLayerRef.current = id;
                  setPosterAssetPickOpen(true);
                }}
              />
            ) : posterWorkspace && imageUrl ? (
              <aside className="ecom-scrollbar-thin flex min-h-0 w-full flex-1 flex-col overflow-y-auto overflow-x-visible bg-[var(--ie-cream)] p-4 lg:border-l lg:border-[var(--ie-border-soft)]">
                <ImageEditorPosterCanvasRightPanel
                  width={canvasW}
                  height={canvasH}
                  lockAspect={lockAspect}
                  disabled={busy || posterLayerEditBusy}
                  previewUrl={posterBgPreviewUrl ?? displayUrl ?? imageUrl}
                  onWidth={setTargetWidth}
                  onHeight={setTargetHeight}
                  onToggleLock={() => setLockAspect((v) => !v)}
                  onRequestResizeTool={() => setTool("adjust")}
                  onOpenBackgroundLibrary={() => {
                    const id = posterBackgroundLayerId ?? selectedTextLayerId;
                    if (id) setPosterBgPickLayerId(id);
                    else
                      void alert({
                        title: "未找到背景层",
                        message: "请先套用模板并拆层，或在图层列表选中背景层。",
                      });
                  }}
                />
              </aside>
            ) : tool === "text" || (tool === "add" && selectedTextLayer) ? (
              <ImageEditorTextInspector
                doc={textDoc}
                selectedLayer={selectedTextLayer}
                exportW={textExportW}
                exportH={textExportH}
                disabled={!imageUrl || busy}
                onChange={setTextDoc}
                onDuplicate={
                  selectedTextLayer
                    ? () => {
                        const id = selectedTextLayer.id;
                        setTextDoc((d) => {
                          const { doc, layerId } = duplicateImageEditorTextSelection(d, id);
                          setSelectedTextLayerId(layerId);
                          return doc;
                        });
                      }
                    : undefined
                }
                onAiFlower={selectedTextLayer ? () => onTextAiFlower(selectedTextLayer.id) : undefined}
                onMergeLayers={mergeTextSelection}
                onUngroupSelling={onUngroupSelling}
                selectionIds={selectionIds}
                onDeleteLayer={deleteTextSelection}
              />
            ) : (
              <ImageEditorCanvasPanel
                width={canvasW}
                height={canvasH}
                lockAspect={lockAspect}
                disabled={!imageUrl || busy}
                onWidth={setTargetWidth}
                onHeight={setTargetHeight}
                onToggleLock={() => setLockAspect((v) => !v)}
              />
            )}
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
          e.target.value = "";
        }}
      />
    </EcomWorkspaceLayout>

    <EcomAssetPickerDialog
      open={assetOpen}
      onOpenChange={setAssetOpen}
      maxSelect={1}
      onConfirm={(assets) => {
        const url = assets[0]?.ossUrl;
        if (url) void placeOpenedImage(url);
      }}
    />

    <EcomAssetPickerDialog
      open={posterAssetPickOpen}
      onOpenChange={setPosterAssetPickOpen}
      maxSelect={1}
      onConfirm={(assets) => {
        const layerId = posterAssetPickLayerRef.current;
        const url = assets[0]?.ossUrl?.trim();
        posterAssetPickLayerRef.current = null;
        setPosterAssetPickOpen(false);
        if (layerId && url) applyPosterLayerImage(layerId, url);
      }}
    />

    <ImageEditorBackgroundPickerDialog
      open={posterBgPickLayerId != null}
      onOpenChange={(open) => {
        if (!open) setPosterBgPickLayerId(null);
      }}
      onPick={(src) => {
        const layerId = posterBgPickLayerId;
        if (layerId) applyPosterLayerImage(layerId, src);
        setPosterBgPickLayerId(null);
      }}
    />

    <ImageEditorPosterTemplateReplaceDialog
      open={Boolean(posterReplacePreset) || localPosterReplaceOpen}
      onClose={() => {
        setPosterReplacePreset(null);
        setLocalPosterReplaceOpen(false);
        localPosterReplaceSrcRef.current = null;
      }}
      onChoose={(mode) => {
        const preset = posterReplacePreset;
        const local = localPosterReplaceSrcRef.current;
        setPosterReplacePreset(null);
        setLocalPosterReplaceOpen(false);
        localPosterReplaceSrcRef.current = null;
        if (preset) void applyPosterTemplate(preset, mode);
        else if (local) void openLocalPosterTemplateRef.current(local, mode);
      }}
    />
    </>
  );
}

function ToolPanelCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-sm">
      <div className="border-b border-[var(--ie-divider)] px-3 py-2">
        <p className="text-[12px] font-semibold text-[var(--ie-ink)]">{title}</p>
      </div>
      <div className="px-3 py-3">{children}</div>
    </div>
  );
}

function ImageCorrectionPanel({
  value,
  disabled,
  onChange,
  onReset,
}: {
  value: ImageEditorCorrection;
  disabled?: boolean;
  onChange: (next: ImageEditorCorrection) => void;
  onReset: () => void;
}) {
  return (
    <div className="space-y-2.5">
      <CorrectionRow
        label="垂直"
        value={value.vertical}
        min={0}
        max={100}
        disabled={disabled}
        onChange={(vertical) => onChange({ ...value, vertical })}
      />
      <CorrectionRow
        label="水平"
        value={value.horizontal}
        min={0}
        max={100}
        disabled={disabled}
        onChange={(horizontal) => onChange({ ...value, horizontal })}
      />
      <CorrectionRow
        label="中心"
        value={value.center}
        min={0}
        max={100}
        disabled={disabled}
        onChange={(center) => onChange({ ...value, center })}
      />
      <CorrectionRow
        label="旋转"
        value={value.rotate}
        min={-45}
        max={45}
        disabled={disabled}
        onChange={(rotate) => onChange({ ...value, rotate })}
      />
      <EcomButtonSecondary type="button" className="mt-1 w-full text-[12px]" disabled={disabled} onClick={onReset}>
        <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
        重置
      </EcomButtonSecondary>
    </div>
  );
}

function CorrectionRow({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, Math.round(next))));
  return (
    <div className="flex items-center gap-2">
      <span className="w-8 shrink-0 text-[11px] text-[var(--ie-ink)]">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        aria-label={label}
        className="h-1 min-w-0 flex-1 accent-[var(--ie-border)]"
        onChange={(e) => set(Number(e.target.value))}
      />
      <span className="inline-flex h-7 shrink-0 items-center rounded-md bg-[var(--ie-cream-muted)] pl-1">
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          disabled={disabled}
          aria-label={`${label}数值`}
          className="w-8 bg-transparent text-center text-[11px] text-[var(--ie-ink)] outline-none"
          onChange={(e) => set(Number(e.target.value))}
        />
        <span className="flex flex-col pr-0.5">
          <button
            type="button"
            disabled={disabled || value >= max}
            className="text-[var(--ie-subtle)] hover:text-[var(--ie-ink)] disabled:opacity-30"
            aria-label={`${label}增加`}
            onClick={() => set(value + 1)}
          >
            <ChevronUp className="h-3 w-3" aria-hidden />
          </button>
          <button
            type="button"
            disabled={disabled || value <= min}
            className="text-[var(--ie-subtle)] hover:text-[var(--ie-ink)] disabled:opacity-30"
            aria-label={`${label}减少`}
            onClick={() => set(value - 1)}
          >
            <ChevronDown className="h-3 w-3" aria-hidden />
          </button>
        </span>
      </span>
    </div>
  );
}
