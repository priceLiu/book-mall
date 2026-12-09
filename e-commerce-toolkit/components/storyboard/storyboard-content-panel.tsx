"use client";

import { Download, Images, Loader2, Plus, RefreshCw, Save, Settings2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_SUBTITLE_STYLE,
  SubtitleBurnInFields,
  type SubtitleBurnInStyle,
} from "@private/media-render-subtitle-style";

import { isEcomUnauthorizedError } from "@/lib/ecom-auth";
import type { EcomProjectListItem } from "@/lib/ecom-project-list-types";
import {
  ensureEcomSessionFresh,
  redirectEcomSessionRefresh,
} from "@/lib/ecom-silent-sso";
import {
  EcomImagePreviewHost,
  useEcomImagePreview,
  buildStoryboardPanelPreviewItems,
  buildStoryboardSheetPreviewGalleryItems,
} from "@/components/media";
import { EcomProjectListButton } from "@/components/layout/ecom-project-list-button";
import { EcomIconButton, EcomShareIconButton } from "@/components/ui/ecom-icon-button";
import { EcomWorkspaceTitleHeading } from "@/components/layout/ecom-workspace-title-heading";
import { EcomIconToolbar, EcomIconToolbarGroup } from "@/components/ui/ecom-icon-toolbar";
import { StoryboardDeliverableReviewDialog } from "@/components/storyboard/storyboard-deliverable-review-dialog";
import { StoryboardDeliverableSection } from "@/components/storyboard/storyboard-deliverable-section";
import { StoryboardTaskStatus } from "@/components/storyboard/storyboard-task-status";
import { StoryboardModelPickerDialog } from "@/components/storyboard/storyboard-model-picker-dialog";
import { StoryboardPanelMediaStrip } from "@/components/storyboard/storyboard-panel-media-strip";
import { StoryboardPanelEditDialog } from "@/components/storyboard/storyboard-panel-edit-dialog";
import { StoryboardPanelPromptEditDialog } from "@/components/storyboard/storyboard-panel-prompt-edit-dialog";
import { StoryboardSheetPreviewDialog } from "@/components/storyboard/storyboard-sheet-preview-dialog";
import { StoryboardRefUploader } from "@/components/storyboard/storyboard-ref-uploader";
import { FashionStepResults } from "@/components/fashion/fashion-step-results";
import { useDialogs } from "@/components/dialogs/dialog-provider";
import { FashionStoryboardSheetWorkspace } from "@/components/fashion/fashion-storyboard-sheet-workspace";
import {
  FashionCharacterRefChoiceDialog,
  type FashionCharacterRefChoice,
} from "@/components/fashion/fashion-character-ref-choice-dialog";
import { StoryboardSaveDialog } from "@/components/storyboard/storyboard-save-dialog";
import { StoryboardStepResults } from "@/components/storyboard/storyboard-step-results";
import { isProVerticalProject, buildFashionSellpointsSavePatch, buildFashionStoryboardPanelsSavePatch, buildStoryTheaterPanelsSavePatch, resolveProVerticalDeliverable, buildFashionProjectKeywords, isFashionProduceSetupReady, fashionCharacterMode, fashionSheetNeedsScriptResync, isCharacterRefRequired, getProjectVertical, isStoryTheaterDeliverable, isDirectVideoProduceReady } from "@/lib/fashion-workflow";
import { getProVerticalConfig } from "@/lib/pro-vertical/registry";
import { resolveStoryboardPageTitle } from "@/lib/pro-vertical/project-vertical";
import type { FashionCharacterRefMode } from "@/components/fashion/fashion-storyboard-sheet-workspace";
import type { FashionPanelRow, FashionSellpoint } from "@/lib/fashion-types";
import { asStoryboardDeliverable } from "@/lib/storyboard-deliverable-parse";
import type { StoryboardUploadRole } from "@/lib/storyboard-workflow";
import type { StoryboardSettingsValue } from "@/components/storyboard/storyboard-settings-dialog";
import {
  generateStoryboardPanelVideo,
  generateStoryboardSheetImage,
  getStoryboardProject,
  pollStoryboardFullVideoStatus,
  submitStoryboardFullVideo,
  renderStoryboardPanelVideos,
  waitStoryboardMediaRender,
  saveStoryboardDeliverableSnapshot,
  saveStoryboardWorkflow,
  syncStoryboardSheet,
  downloadStoryboardExportZip,
  updateStoryboardProject,
  uploadStoryboardSheetPng,
} from "@/lib/ecom-storyboard-api";
import {
  coerceImageSizeForAspectRatio,
  defaultImageSizeForModel,
  type StoryboardVideoResolution,
  type StoryboardWanxSize,
} from "@/lib/storyboard-gen-params";
import {
  isStoryboardBailianR2vModel,
  aspectRatioFromR2vRatio,
  formatStoryboardVideoGenError,
  pickStoryboardVideoModelForFullSheetDuration,
  resolveSheetTotalDurationHintSec,
} from "@/lib/storyboard-video-params";
import {
  filterStoryboardBatchFailuresByPanelMedia,
  isStoryboardUpstreamTransportError,
  storyboardPanelHasMedia,
} from "@/lib/storyboard-batch-media-reconcile";
import { isStoryboardImageUrl, isStoryboardVideoUrl } from "@/lib/storyboard-media";
import {
  hasAllPanelImages,
  hasSheetImagesReady,
  hasStoryboardCharacterRef,
  hasStoryboardProductRef,
  STORYBOARD_CHARACTER_REF_REQUIRED_MESSAGE,
  willStoryboardAutoGenCharacter,
} from "@/lib/storyboard-workflow";
import type {
  StoryboardGatewayModel,
  StoryboardPanel,
  StoryboardProject,
  StoryboardReference,
  StoryboardSheet,
} from "@/lib/storyboard-types";
import {
  listOrphanStoryboardPendingPanelImageIndices,
  listStoryboardPendingPanelImageIndices,
  listStoryboardPendingPanelVideoIndices,
  readStoryboardPendingPanelImages,
  isFullSheetPanelImageGenWatch,
  resolveActiveStoryboardPanelImageBusyIndices,
  resolvePanelImageGenWatchTargets,
  resolveActiveStoryboardPanelVideoBusyIndices,
} from "@/lib/storyboard-pending-panels";
import { useBackgroundGeneration } from "@/components/generation";
import {
  BACKGROUND_DOCK_FOREGROUND_MS,
  BACKGROUND_DOCK_FOREGROUND_POLL_MS,
  STORYBOARD_FULL_VIDEO_EXPECTED_MS,
} from "@/lib/generation/background-generation-policy";
/** 整图成片前台轮询（超时后移交右下角 Dock，Dock 继续 poll） */
const VIDEO_POLL_INTERVAL_MS = BACKGROUND_DOCK_FOREGROUND_POLL_MS;
const VIDEO_POLL_MAX_ITERS = Math.ceil(
  BACKGROUND_DOCK_FOREGROUND_MS / BACKGROUND_DOCK_FOREGROUND_POLL_MS,
);

type Props = {
  project: StoryboardProject;
  references: StoryboardReference[];
  durationSec: number;
  aspectRatio: "16:9" | "9:16";
  onNewProject?: () => void | Promise<void>;
  loadProjectList?: () => Promise<EcomProjectListItem[]>;
  onOpenProject?: (id: string) => void | Promise<void>;
  onShareWorkflow?: () => void;
  onOpenSettings?: () => void;
  refBusy?: boolean;
  uploadingRole?: StoryboardReference["role"] | null;
  uploadProgress?: number | null;
  uploadRole?: StoryboardUploadRole;
  onUploadRoleChange?: (role: StoryboardUploadRole) => void;
  onRefUpload: (
    file: File,
    opts: { label: string; role: "character" | "product" | "scene" | "other" },
  ) => Promise<void>;
  onRefRemove: (refId: string) => void | Promise<void>;
  onAttachAssets: (
    assetIds: string[],
    role: StoryboardReference["role"],
  ) => void | Promise<void>;
  onAttachModelFromLibrary?: (entry: {
    id: string;
    name: string;
    ossUrl: string;
  }) => void | Promise<void>;
  onGenerateRef?: (
    role: "character" | "scene",
    opts: { prompt: string; modelKey: string },
  ) => void | Promise<void>;
  refGenBusyRole?: StoryboardReference["role"] | null;
  onRetryLoadImageModels?: () => void | Promise<void>;
  imageModels: StoryboardGatewayModel[];
  videoModels: StoryboardGatewayModel[];
  settings: StoryboardSettingsValue;
  onImageModelChange?: (key: string) => void;
  onVideoModelChange?: (key: string) => void;
  onImageSizeChange?: (v: StoryboardWanxSize) => void;
  onVideoResolutionChange?: (v: StoryboardVideoResolution) => void;
  onVideoR2vRatioChange?: (v: string) => void;
  onVideoSeedChange?: (v: string) => void;
  onVideoPromptExtendChange?: (v: boolean) => void;
  onVideoGenerateAudioChange?: (v: boolean) => void;
  onVideoAspectChange?: (v: "16:9" | "9:16" | "1:1") => void;
  videoAspectRatio?: "16:9" | "9:16" | "1:1";
  videoOssUrl?: string | null;
  streaming?: boolean;
  onProjectChange: (p: StoryboardProject) => void;
  onDurationChange: (v: number) => void;
  onAspectChange: (v: "16:9" | "9:16") => void;
  onPngReady: (url: string) => void;
  onVideoReady: () => void;
  onPrepareExport?: (sheet: StoryboardSheet) => void;
  capturePng: () => Promise<string>;
  onPreviewVideo: (src: string, title?: string) => void;
  onAlert: (opts: { title: string; message: string; variant?: "error" }) => Promise<void>;
  /** 助手区点击「生成全部分镜图」时递增，触发模型选择 */
  generateAllImagesToken?: number;
  /** 助手区点击「生成整图成片」时递增，触发视频模型选择 */
  generateFullVideoToken?: number;
  /** 助手区点击「合并分镜视频」时递增 */
  mergePanelVideosToken?: number;
};

function schemeToSheet(
  project: StoryboardProject,
  schemeIndex: number,
): StoryboardSheet | null {
  const deliverable = asStoryboardDeliverable(project.meta?.deliverable);
  const scheme = deliverable?.schemes?.[schemeIndex];
  if (!scheme) return null;
  const params = deliverable?.params ?? {};
  const productHighlight =
    (typeof params.卖点 === "string" && params.卖点) ||
    (typeof params["核心卖点"] === "string" && params["核心卖点"]) ||
    scheme.strategy ||
    scheme.summary ||
    undefined;
  return {
    overview: {
      title: scheme.title,
      logline:
        scheme.summary ?? scheme.strategy ?? deliverable?.productName ?? "",
      productHighlight,
    },
    cast: [],
    panels: scheme.panels,
    totalDurationHintSec: scheme.totalDurationHintSec ?? 10,
  };
}

export function StoryboardContentPanel({
  project,
  references,
  durationSec,
  aspectRatio,
  onNewProject,
  loadProjectList,
  onOpenProject,
  onShareWorkflow,
  onOpenSettings,
  refBusy = false,
  uploadingRole = null,
  uploadProgress = null,
  uploadRole = "product",
  onUploadRoleChange,
  onRefUpload,
  onRefRemove,
  onAttachAssets,
  onAttachModelFromLibrary,
  onGenerateRef,
  refGenBusyRole = null,
  onRetryLoadImageModels,
  imageModels,
  videoModels,
  settings,
  onImageModelChange,
  onVideoModelChange,
  onImageSizeChange,
  onVideoResolutionChange,
  onVideoR2vRatioChange,
  onVideoSeedChange,
  onVideoPromptExtendChange,
  onVideoGenerateAudioChange,
  videoAspectRatio = aspectRatio,
  onVideoAspectChange,
  videoOssUrl,
  streaming,
  onProjectChange,
  onDurationChange,
  onAspectChange,
  onPngReady,
  onVideoReady,
  onPrepareExport,
  capturePng,
  onPreviewVideo,
  onAlert,
  generateAllImagesToken,
  generateFullVideoToken,
  mergePanelVideosToken,
}: Props) {
  const router = useRouter();
  const [imgBusy, setImgBusy] = useState(() => {
    const pending = listStoryboardPendingPanelImageIndices(project.meta);
    const total = project.sheet?.panels.length ?? 0;
    return total > 0 && pending.length >= total;
  });
  const [sheetPngBusy, setSheetPngBusy] = useState(false);
  const [vidBusy, setVidBusy] = useState(false);
  const [dismissedFullVideoTaskId, setDismissedFullVideoTaskId] = useState<
    string | null
  >(null);
  const backgroundGen = useBackgroundGeneration();
  const [videoTaskStartedAt, setVideoTaskStartedAt] = useState<string | null>(null);
  const [videoPollCount, setVideoPollCount] = useState(0);
  const videoPollLock = useRef(false);
  /** 已结束（失败/idle）的任务 id，防止 useEffect 反复自动轮询 */
  const videoPollDismissedTaskIdRef = useRef<string | null>(null);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeBurnIn, setMergeBurnIn] = useState(false);
  const [mergeSubtitleStyle, setMergeSubtitleStyle] =
    useState<SubtitleBurnInStyle>(DEFAULT_SUBTITLE_STYLE);
  const [savingPanel, setSavingPanel] = useState(false);
  const [regeneratingPanels, setRegeneratingPanels] = useState<number[]>(() =>
    listStoryboardPendingPanelImageIndices(project.meta),
  );
  const [imageGenInFlight, setImageGenInFlight] = useState(false);
  const [imageGenWatchIndices, setImageGenWatchIndices] = useState<number[]>(() =>
    listStoryboardPendingPanelImageIndices(project.meta),
  );
  const [panelVidBusyPanels, setPanelVidBusyPanels] = useState<number[]>(() =>
    listStoryboardPendingPanelVideoIndices(project.meta),
  );
  const [panelVideoGenInFlight, setPanelVideoGenInFlight] = useState(false);
  const [panelVideoWatchIndices, setPanelVideoWatchIndices] = useState<number[]>(() =>
    listStoryboardPendingPanelVideoIndices(project.meta),
  );
  const imageGenPollLockRef = useRef(false);
  const syncGeneratingPanelImagesRef = useRef<(() => void) | null>(null);
  const panelVideoPollLockRef = useRef(false);
  /** 本地发起的生图镜头（服务端 pending 写入前也保持 busy） */
  const imageGenWatchRef = useRef<number[]>([]);
  /** 当前 tab 内 HTTP 生图请求进行中（重生成时旧 imageUrl 不能当作已完成） */
  const imageGenInFlightRef = useRef(false);
  /** 并发/顺序多镜生图时避免 finally 互相覆盖 busy */
  const imageGenInFlightCountRef = useRef(0);
  /** 本地发起的单镜视频（服务端 pending 写入前也保持 busy） */
  const panelVideoWatchRef = useRef<number[]>([]);
  const panelVideoInFlightRef = useRef(false);
  const syncPanelVideoFlight = useCallback((watch: number[], inFlight: boolean) => {
    panelVideoWatchRef.current = watch;
    panelVideoInFlightRef.current = inFlight;
    setPanelVideoWatchIndices(watch);
    setPanelVideoGenInFlight(inFlight);
  }, []);
  const regeneratingPanelsRef = useRef(regeneratingPanels);
  regeneratingPanelsRef.current = regeneratingPanels;

  const pendingPanelIndices = useMemo(
    () => listStoryboardPendingPanelImageIndices(project.meta),
    [project.meta],
  );

  const pendingPanelVideoIndices = useMemo(
    () => listStoryboardPendingPanelVideoIndices(project.meta),
    [project.meta],
  );

  const activeImageGenPanels = useMemo(() => {
    return new Set(
      resolveActiveStoryboardPanelImageBusyIndices({
        regeneratingPanels,
        pendingPanelIndices,
        inFlightWatchIndices: imageGenWatchIndices,
        imageGenInFlight,
        panels: project.sheet?.panels ?? [],
      }),
    );
  }, [
    pendingPanelIndices,
    regeneratingPanels,
    imageGenWatchIndices,
    imageGenInFlight,
    project.sheet?.panels,
  ]);

  const activePanelVideoPanels = useMemo(() => {
    return new Set(
      resolveActiveStoryboardPanelVideoBusyIndices({
        panelVidBusyPanels,
        pendingPanelVideoIndices,
        inFlightWatchIndices: panelVideoWatchIndices,
        videoGenInFlight: panelVideoGenInFlight,
        panels: project.sheet?.panels ?? [],
      }),
    );
  }, [
    panelVidBusyPanels,
    pendingPanelVideoIndices,
    panelVideoWatchIndices,
    panelVideoGenInFlight,
    project.sheet?.panels,
  ]);
  const imageModel = settings.imageModelKey;
  const videoModel = settings.videoModelKey;
  const [editPanelIndex, setEditPanelIndex] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<"image" | "video">("image");
  const [pendingPanelIndex, setPendingPanelIndex] = useState<number | null>(null);
  const [pendingVideoTarget, setPendingVideoTarget] = useState<"panel" | "fullSheet">("fullSheet");
  const [pickerPreviewCount, setPickerPreviewCount] = useState(1);
  const [sheetPreviewOpen, setSheetPreviewOpen] = useState(false);
  const [deliverableReviewOpen, setDeliverableReviewOpen] = useState(false);
  const [snapshotBusy, setSnapshotBusy] = useState(false);
  const [fashionSellpointsSaving, setFashionSellpointsSaving] = useState(false);
  const [fashionPanelsSaving, setFashionPanelsSaving] = useState(false);
  const [fashionSheetSyncing, setFashionSheetSyncing] = useState(false);
  const [fashionCharGenBusy, setFashionCharGenBusy] = useState(false);
  const fashionCharGenInFlightCountRef = useRef(0);
  const pendingBatchPanelsRef = useRef<number[] | null>(null);
  const pendingBatchVideoPanelsRef = useRef<number[] | null>(null);
  const fashionImagePickerIntentRef = useRef<"generate" | "character">("generate");
  const fashionSheetResyncRef = useRef(false);
  /** 弹层刚选完角色方式时 project 可能尚未 re-render，生图时优先读此值 */
  const fashionResolvedCharModeRef = useRef<FashionCharacterRefChoice | null>(null);
  const fashionCharModeResolveRef = useRef<
    ((mode: FashionCharacterRefChoice | null) => void) | null
  >(null);
  const [fashionCharChoiceOpen, setFashionCharChoiceOpen] = useState(false);
  const { confirm, doubleConfirm, toast } = useDialogs();
  const [exportBusy, setExportBusy] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveWorkflowBusy, setSaveWorkflowBusy] = useState(false);
  const panelImagePreviewItems = useMemo(
    () => buildStoryboardPanelPreviewItems(project.sheet?.panels ?? []),
    [project.sheet?.panels],
  );
  const deliverableImageGalleryItems = useMemo(
    () =>
      buildStoryboardSheetPreviewGalleryItems(
        project.sheet?.panels ?? [],
        project.sheetPngUrl,
        { includeSheetPng: false },
      ),
    [project.sheet?.panels],
  );
  const {
    preview: imagePreview,
    openPreview: openPanelImagePreview,
    closePreview: closeImagePreview,
  } = useEcomImagePreview(deliverableImageGalleryItems);
  const openSheetPanelImagePreview = useCallback(
    (src: string, title: string) => {
      openPanelImagePreview(src, title, deliverableImageGalleryItems);
    },
    [openPanelImagePreview, deliverableImageGalleryItems],
  );
  const openFullSheetPreview = useCallback(() => {
    if (project.sheet) {
      setSheetPreviewOpen(true);
      return;
    }
    const png = project.sheetPngUrl?.trim();
    if (png) {
      openPanelImagePreview(png, "完整分镜图");
    }
  }, [project.sheet, project.sheetPngUrl, openPanelImagePreview]);
  const [promptEditPanelIndex, setPromptEditPanelIndex] = useState<number | null>(null);
  const [panelDurationSec, setPanelDurationSec] = useState(3);
  const [panelImageStripSelected, setPanelImageStripSelected] = useState<Set<number>>(
    () => new Set(),
  );
  const [panelVideoStripSelected, setPanelVideoStripSelected] = useState<Set<number>>(
    () => new Set(),
  );
  const imageSize = settings.imageSize;

  function resolvePanelImageGenSize(modelKey: string): string {
    return coerceImageSizeForAspectRatio(imageSize, aspectRatio, modelKey);
  }
  const videoResolution = settings.videoResolution;
  const videoR2vRatio = settings.videoR2vRatio ?? settings.aspectRatio ?? "9:16";
  const videoSeed = settings.videoSeed ?? "";
  const videoPromptExtend = settings.videoPromptExtend !== false;
  const videoGenerateAudio = settings.videoGenerateAudio !== false;

  async function ensureFashionCharacterModeForGenerate(): Promise<
    FashionCharacterRefChoice | null
  > {
    if (!isCharacterRefRequired(project)) return null;
    const existing = fashionCharacterMode(project);
    if (existing) return existing;
    const hasCharRef =
      hasStoryboardCharacterRef(project) ||
      references.some((r) => r.role === "character" && Boolean(r.ossUrl?.trim()));
    if (hasCharRef) return "upload";
    return new Promise((resolve) => {
      fashionCharModeResolveRef.current = resolve;
      setFashionCharChoiceOpen(true);
    });
  }

  function resolveCharModeForMediaGen(
    override?: FashionCharacterRefChoice | null,
  ): FashionCharacterRefChoice | undefined {
    const saved =
      override ??
      fashionResolvedCharModeRef.current ??
      fashionCharacterMode(project);
    if (saved) return saved;
    if (
      hasStoryboardCharacterRef(project) ||
      references.some((r) => r.role === "character" && Boolean(r.ossUrl?.trim()))
    ) {
      return "upload";
    }
    return undefined;
  }

  function hasFashionModelRef(): boolean {
    return (
      hasStoryboardCharacterRef(project) ||
      references.some((r) => r.role === "character" && Boolean(r.ossUrl?.trim()))
    );
  }

  async function ensureCharacterRefForMediaGen(
    fashionCharMode?: FashionCharacterRefChoice,
  ): Promise<boolean> {
    if (!isCharacterRefRequired(project)) return true;
    const wf = project.meta?.workflow ?? {};
    if (hasStoryboardCharacterRef(project)) return true;
    if (willStoryboardAutoGenCharacter(project, fashionCharMode)) return true;
    if (wf.skippedCharacter) {
      return confirm({
        title: "未绑定模特参考图",
        message:
          "当前项目跳过了模特图步骤，各镜头人物可能不一致。是否仍继续生成？",
      });
    }
    await onAlert({
      title: "缺少模特参考图",
      message: STORYBOARD_CHARACTER_REF_REQUIRED_MESSAGE,
      variant: "error",
    });
    return false;
  }

  function closeFashionCharChoiceDialog() {
    setFashionCharChoiceOpen(false);
    fashionCharModeResolveRef.current?.(null);
    fashionCharModeResolveRef.current = null;
  }

  async function handleFashionCharChoice(choice: FashionCharacterRefChoice) {
    setFashionCharChoiceOpen(false);
    fashionCharModeResolveRef.current?.(choice);
    fashionCharModeResolveRef.current = null;
  }

  async function runFashionImageGeneration(opts: {
    panelIndex?: number;
    batchIndexes?: number[];
    modelKeyOverride?: string;
  }) {
    const { panelIndex, batchIndexes, modelKeyOverride } = opts;
    if (!hasStoryboardProductRef(project)) {
      await onAlert({
        title: "缺少产品图",
        message: "生成分镜图前须先上传产品图（必填）。",
        variant: "error",
      });
      return;
    }

    const charMode = await ensureFashionCharacterModeForGenerate();
    if (isCharacterRefRequired(project) && !charMode) return;
    if (charMode) fashionResolvedCharModeRef.current = charMode;

    if (charMode && fashionCharacterMode(project) !== charMode) {
      await persistFashionProduceWorkflow({
        fashionCharacterMode: charMode,
        ...(charMode === "ai" || references.some((r) => r.role === "character")
          ? { fashionProduceSetupPending: false }
          : {}),
      });
      if (charMode === "upload") {
        onUploadRoleChange?.("character");
      }
    }

    const hasCharRef = references.some((r) => r.role === "character");
    if (charMode === "upload" && !hasCharRef && isCharacterRefRequired(project)) {
      await onAlert({
        title: "请上传模特图",
        message: "已选择「自行上传」。请在左侧素材区上传模特参考图，上传完成后再次点击生成分镜图。",
      });
      return;
    }

    const modelKey = modelKeyOverride?.trim() || "";
    if (!modelKey) {
      // 每次生图经模型选择弹层确认（预填上次模型），不静默使用 settings 缓存
      queueMicrotask(() => openImagePicker(panelIndex, batchIndexes, "generate"));
      return;
    }

    if (batchIndexes && batchIndexes.length > 0) {
      await handleGenerateImagesBatch(batchIndexes, modelKey, charMode ?? undefined);
      return;
    }
    clearPanelImageStripSelection();
    await handleGenerateImage(panelIndex, modelKey, charMode ?? undefined);
  }

  function beginFashionImageGeneration(opts: {
    panelIndex?: number;
    batchIndexes?: number[];
  }) {
    void runFashionImageGeneration(opts);
  }

  function openImagePicker(
    panelIndex?: number,
    batchIndexes?: number[],
    intent: "generate" | "character" = "generate",
  ) {
    setPickerMode("image");
    setPendingPanelIndex(panelIndex ?? null);
    pendingBatchPanelsRef.current =
      batchIndexes && batchIndexes.length > 0 ? batchIndexes : null;
    fashionImagePickerIntentRef.current = intent;
    const imageCount =
      intent === "character"
        ? 1
        : batchIndexes && batchIndexes.length > 0
          ? batchIndexes.length
          : typeof panelIndex === "number"
            ? 1
            : Math.max(1, project.sheet?.panels.length ?? 1);
    setPickerPreviewCount(imageCount);
    setPickerOpen(true);
  }

  async function persistFashionProduceWorkflow(patch: Record<string, unknown>) {
    const updated = await updateStoryboardProject(project.id, {
      meta: {
        ...project.meta,
        workflow: {
          ...(project.meta?.workflow ?? {}),
          vertical: getProjectVertical(project) ?? "fashion_apparel",
          ...patch,
        },
      },
    });
    onProjectChange(updated);
  }

  function syncImageGenInFlightFlag() {
    const inFlight = imageGenInFlightCountRef.current > 0;
    imageGenInFlightRef.current = inFlight;
    setImageGenInFlight(inFlight);
  }

  function syncImageGenWatchIndicesState() {
    const next = [...imageGenWatchRef.current].sort((a, b) => a - b);
    setImageGenWatchIndices(next);
  }

  function beginPanelImageGenWatch(
    indexes: number[],
    opts?: { fullSheet?: boolean },
  ) {
    imageGenInFlightCountRef.current += 1;
    syncImageGenInFlightFlag();
    imageGenWatchRef.current = [...new Set([...imageGenWatchRef.current, ...indexes])].sort(
      (a, b) => a - b,
    );
    syncImageGenWatchIndicesState();
    setRegeneratingPanels((prev) =>
      [...new Set([...prev, ...indexes])].sort((a, b) => a - b),
    );
    if (opts?.fullSheet) setImgBusy(true);
    syncGeneratingPanelImagesRef.current?.();
  }

  function reconcilePanelImageGenBusyFromProject(fresh: StoryboardProject) {
    const panels = fresh.sheet?.panels ?? [];
    const inFlight = imageGenInFlightCountRef.current > 0;

    imageGenWatchRef.current = imageGenWatchRef.current.filter((idx) => {
      if (panels.some((p) => p.index === idx && Boolean(p.imageUrl?.trim()))) {
        return false;
      }
      return inFlight;
    });

    if (imageGenWatchRef.current.length === 0) {
      imageGenInFlightCountRef.current = 0;
    }
    syncImageGenInFlightFlag();
    syncImageGenWatchIndicesState();

    const pending = listStoryboardPendingPanelImageIndices(fresh.meta);
    const active = resolveActiveStoryboardPanelImageBusyIndices({
      regeneratingPanels: [],
      pendingPanelIndices: pending,
      inFlightWatchIndices: imageGenWatchRef.current,
      imageGenInFlight: inFlight,
      panels,
    });
    setRegeneratingPanels(active);

    const total = panels.length;
    setImgBusy(
      inFlight && imageGenWatchRef.current.length >= total && total > 0
        ? true
        : pending.length > 0 && total > 0 && pending.length >= total && inFlight,
    );
  }

  async function clearStalePanelImagePendingIfNeeded(
    input: StoryboardProject,
  ): Promise<StoryboardProject> {
    let fresh = input;
    try {
      fresh = await getStoryboardProject(input.id);
    } catch {
      /* 沿用本地快照 */
    }

    const panels = fresh.sheet?.panels ?? [];
    const inFlight = imageGenInFlightCountRef.current > 0;
    const orphanIndices = listOrphanStoryboardPendingPanelImageIndices(
      fresh.meta,
      panels,
      {
        imageGenInFlight: inFlight,
        inFlightWatchIndices: imageGenWatchRef.current,
      },
    );
    if (orphanIndices.length === 0) return fresh;

    const pendingMap = { ...readStoryboardPendingPanelImages(fresh.meta) };
    for (const idx of orphanIndices) {
      delete pendingMap[String(idx)];
    }
    const wf = { ...(fresh.meta?.workflow ?? {}) } as Record<string, unknown>;
    if (Object.keys(pendingMap).length === 0) {
      delete wf.pendingPanelImages;
    } else {
      wf.pendingPanelImages = pendingMap;
    }
    await updateStoryboardProject(fresh.id, {
      meta: { ...fresh.meta, workflow: wf },
    });
    try {
      return await getStoryboardProject(fresh.id);
    } catch {
      return fresh;
    }
  }

  function endPanelImageGenWatch(
    completedIndexes: number[],
    refreshed?: StoryboardProject,
  ) {
    imageGenInFlightCountRef.current = Math.max(0, imageGenInFlightCountRef.current - 1);
    imageGenWatchRef.current = imageGenWatchRef.current.filter(
      (idx) => !completedIndexes.includes(idx),
    );
    syncImageGenInFlightFlag();
    syncImageGenWatchIndicesState();

    if (refreshed) {
      reconcilePanelImageGenBusyFromProject(refreshed);
      return;
    }

    const pending = listStoryboardPendingPanelImageIndices(project.meta);
    const total = project.sheet?.panels.length ?? 0;

    setRegeneratingPanels((prev) => {
      const next = new Set(prev);
      for (const idx of completedIndexes) next.delete(idx);
      for (const idx of pending) next.add(idx);
      if (imageGenInFlightCountRef.current > 0) {
        for (const idx of imageGenWatchRef.current) next.add(idx);
      }
      return [...next].sort((a, b) => a - b);
    });

    if (imageGenInFlightCountRef.current === 0) {
      setImgBusy(total > 0 && pending.length >= total);
      if (pending.length === 0) setImgBusy(false);
    }
  }

  function beginFashionCharGenWatch() {
    fashionCharGenInFlightCountRef.current += 1;
    setFashionCharGenBusy(true);
  }

  function endFashionCharGenWatch() {
    fashionCharGenInFlightCountRef.current = Math.max(
      0,
      fashionCharGenInFlightCountRef.current - 1,
    );
    if (fashionCharGenInFlightCountRef.current === 0) {
      setFashionCharGenBusy(false);
    }
  }

  const syncGeneratingPanelImages = useCallback(async () => {
    if (imageGenPollLockRef.current) return;
    imageGenPollLockRef.current = true;
    try {
      let fresh = await getStoryboardProject(project.id);
      fresh = await clearStalePanelImagePendingIfNeeded(fresh);
      onProjectChange(fresh);
      reconcilePanelImageGenBusyFromProject(fresh);
    } catch {
      /* ignore transient poll errors */
    } finally {
      imageGenPollLockRef.current = false;
    }
  }, [onProjectChange, project.id]);

  syncGeneratingPanelImagesRef.current = () => {
    void syncGeneratingPanelImages();
  };

  useEffect(() => {
    const pending = listStoryboardPendingPanelImageIndices(project.meta);
    imageGenInFlightCountRef.current = 0;
    syncImageGenInFlightFlag();
    imageGenWatchRef.current = pending;
    syncImageGenWatchIndicesState();
    setRegeneratingPanels(pending);
    const total = project.sheet?.panels.length ?? 0;
    setImgBusy(total > 0 && pending.length >= total);
    void syncGeneratingPanelImages();
  }, [project.id, syncGeneratingPanelImages]);

  useEffect(() => {
    reconcilePanelImageGenBusyFromProject(project);
    void clearStalePanelImagePendingIfNeeded(project).then((updated) => {
      reconcilePanelImageGenBusyFromProject(updated);
    });
  }, [project.meta, project.sheet?.panels]);

  useEffect(() => {
    const pendingCount = pendingPanelIndices.length;
    if (pendingCount === 0 && activeImageGenPanels.size === 0 && !imgBusy) return;
    void syncGeneratingPanelImages();
    const timer = window.setInterval(() => {
      void syncGeneratingPanelImages();
    }, 800);
    return () => window.clearInterval(timer);
  }, [
    pendingPanelIndices.length,
    activeImageGenPanels.size,
    imgBusy,
    syncGeneratingPanelImages,
  ]);

  const syncGeneratingPanelVideos = useCallback(async () => {
    if (panelVideoPollLockRef.current) return;
    panelVideoPollLockRef.current = true;
    try {
      const fresh = await getStoryboardProject(project.id);
      onProjectChange(fresh);
      const pending = listStoryboardPendingPanelVideoIndices(fresh.meta);
      const watch = new Set<number>([...panelVideoWatchRef.current, ...pending]);
      const panelHasVideo = (idx: number) =>
        fresh.sheet?.panels.some(
          (p) => p.index === idx && Boolean(p.videoUrl?.trim()),
        ) ?? false;

      const active = new Set<number>();
      for (const idx of watch) {
        if (!panelHasVideo(idx)) active.add(idx);
      }

      setPanelVidBusyPanels((prev) => {
        const next = [...active].sort((a, b) => a - b);
        if (
          prev.length === next.length &&
          prev.every((value, index) => value === next[index])
        ) {
          return prev;
        }
        return next;
      });

      const stillRunning = active.size > 0;
      if (!stillRunning) {
        syncPanelVideoFlight([], false);
        setPanelVidBusyPanels((prev) => (prev.length === 0 ? prev : []));
      } else {
        syncPanelVideoFlight([...active], panelVideoInFlightRef.current);
      }
    } catch {
      /* ignore transient poll errors */
    } finally {
      panelVideoPollLockRef.current = false;
    }
  }, [onProjectChange, project.id, syncPanelVideoFlight]);

  useEffect(() => {
    const pending = listStoryboardPendingPanelVideoIndices(project.meta);
    syncPanelVideoFlight(pending, false);
    setPanelVidBusyPanels(pending);
    void syncGeneratingPanelVideos();
  }, [project.id, syncGeneratingPanelVideos, syncPanelVideoFlight]);

  useEffect(() => {
    const pending = listStoryboardPendingPanelVideoIndices(project.meta);
    if (pending.length === 0) return;
    const panels = project.sheet?.panels ?? [];
    const stillPending = pending.filter(
      (idx) =>
        !panels.some((p) => p.index === idx && Boolean(p.videoUrl?.trim())),
    );
    if (stillPending.length === 0) return;
    setPanelVidBusyPanels((prev) =>
      [...new Set([...prev, ...stillPending])].sort((a, b) => a - b),
    );
  }, [project.meta, project.sheet?.panels]);

  useEffect(() => {
    if (pendingPanelVideoIndices.length === 0 && panelVidBusyPanels.length === 0) {
      return;
    }
    void syncGeneratingPanelVideos();
    const timer = window.setInterval(() => {
      void syncGeneratingPanelVideos();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [
    pendingPanelVideoIndices.length,
    panelVidBusyPanels.length,
    syncGeneratingPanelVideos,
  ]);

  function togglePanelImageStripSelect(panelIndex: number) {
    setPanelImageStripSelected((prev) => {
      const next = new Set(prev);
      if (next.has(panelIndex)) next.delete(panelIndex);
      else next.add(panelIndex);
      return next;
    });
  }

  function clearPanelImageStripSelection() {
    setPanelImageStripSelected(new Set());
  }

  function togglePanelVideoStripSelect(panelIndex: number) {
    setPanelVideoStripSelected((prev) => {
      const next = new Set(prev);
      if (next.has(panelIndex)) next.delete(panelIndex);
      else next.add(panelIndex);
      return next;
    });
  }

  function openVideoPicker(opts: {
    panelIndex?: number;
    fullSheet?: boolean;
    batchIndexes?: number[];
  }) {
    if (opts.fullSheet && vidBusy) {
      void onAlert({
        title: "提示",
        message: "整图成片任务进行中，请稍候或查看下方进度条。",
      });
      return;
    }
    setPickerMode("video");
    if (opts.fullSheet) {
      pendingBatchVideoPanelsRef.current = null;
      setPendingPanelIndex(null);
      setPendingVideoTarget("fullSheet");
    } else {
      const batch =
        opts.batchIndexes && opts.batchIndexes.length > 0 ? opts.batchIndexes : null;
      pendingBatchVideoPanelsRef.current = batch;
      setPendingPanelIndex(batch?.[0] ?? opts.panelIndex ?? null);
      setPendingVideoTarget("panel");
    }
    if (opts.fullSheet && project.sheet) {
      const hint = resolveSheetTotalDurationHintSec(project.sheet);
      if (hint != null) {
        onDurationChange(hint);
        const nextModel = pickStoryboardVideoModelForFullSheetDuration(
          videoModels,
          hint,
          videoModel,
        );
        if (nextModel !== videoModel) {
          onVideoModelChange?.(nextModel);
        }
      }
    } else if (typeof opts.panelIndex === "number" && project.sheet) {
      const panel = project.sheet.panels.find((p) => p.index === opts.panelIndex);
      setPanelDurationSec(Math.max(2, Math.round(panel?.durationHintSec ?? 3)));
    } else if (!opts.fullSheet) {
      const batch = pendingBatchVideoPanelsRef.current;
      if (batch?.length && project.sheet) {
        const panel = project.sheet.panels.find((p) => p.index === batch[0]);
        setPanelDurationSec(Math.max(2, Math.round(panel?.durationHintSec ?? 3)));
      }
    }
    const videoCount = opts.fullSheet
      ? 1
      : (pendingBatchVideoPanelsRef.current?.length ?? 1);
    setPickerPreviewCount(Math.max(1, videoCount));
    setPickerOpen(true);
  }

  function openVideoPickerForPanelIndexes(indexes: number[]) {
    const withImages = indexes.filter((index) => {
      const p = project.sheet?.panels.find((item) => item.index === index);
      return Boolean(p?.imageUrl?.trim());
    });
    if (withImages.length === 0) {
      void onAlert({
        title: "提示",
        message: "请先生成选中镜头的分镜图，再生成视频。",
      });
      return;
    }
    if (withImages.length === 1) {
      openVideoPicker({ panelIndex: withImages[0] });
      return;
    }
    openVideoPicker({ batchIndexes: withImages, panelIndex: withImages[0] });
  }

  async function waitForExportImages() {
    await new Promise<void>((r) => {
      requestAnimationFrame(() => requestAnimationFrame(() => r()));
    });
    const el = document.getElementById("storyboard-sheet-export");
    if (!el) return;
    const imgs = Array.from(el.querySelectorAll("img"));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete && img.naturalHeight > 0) {
              resolve();
              return;
            }
            const done = () => resolve();
            img.onload = done;
            img.onerror = done;
            setTimeout(done, 4000);
          }),
      ),
    );
    await new Promise((r) => setTimeout(r, 300));
  }

  /** 后台刷新完整分镜 PNG（不占用 sheetPngBusy，避免卡片「合成中」遮罩） */
  async function refreshSheetPngInBackground() {
    if (!project.sheet || !hasAllPanelImages(project)) return;
    try {
      onPrepareExport?.(project.sheet);
      await waitForExportImages();
      const b64 = await capturePng();
      const url = await uploadStoryboardSheetPng(project.id, b64);
      onPngReady(url);
    } catch {
      /* 静默失败；预览仍走实时分镜表 */
    }
  }

  const deliverable = asStoryboardDeliverable(project.meta?.deliverable);
  const schemes = deliverable?.schemes ?? [];
  const selectedIndex = project.meta?.selectedSchemeIndex ?? 0;
  const hasSheetImages = hasSheetImagesReady(project);

  function pickProjectKeywords(): string | undefined {
    const params = deliverable?.params ?? {};
    return (
      (typeof params["关键词"] === "string" && params["关键词"]) ||
      (typeof params.keywords === "string" && params.keywords) ||
      (typeof params["项目关键词"] === "string" && params["项目关键词"]) ||
      deliverable?.productName ||
      undefined
    );
  }

  async function adoptScheme(index: number) {
    const sheet = schemeToSheet(project, index);
    if (!sheet) return;
    const updated = await updateStoryboardProject(project.id, {
      sheet,
      meta: { ...project.meta, selectedSchemeIndex: index },
      settings: {
        ...project.settings,
        durationSec: sheet.totalDurationHintSec ?? durationSec,
      },
    });
    onProjectChange(updated);
    if (sheet.totalDurationHintSec) onDurationChange(sheet.totalDurationHintSec);
  }

  async function ensureSheetReady(): Promise<boolean> {
    if (project.sheet) return true;

    if (isProVerticalProject(project)) {
      try {
        const updated = await syncStoryboardSheet(project.id);
        onProjectChange(updated);
        return Boolean(updated.sheet);
      } catch {
        return false;
      }
    }

    const schemes = deliverable?.schemes ?? [];
    if (schemes.length > 1 && !project.meta?.workflow?.schemePicked) {
      return false;
    }
    const sheet = schemeToSheet(project, selectedIndex);
    if (sheet) {
      const updated = await updateStoryboardProject(project.id, {
        sheet,
        meta: { ...project.meta, selectedSchemeIndex: selectedIndex },
      });
      onProjectChange(updated);
      return true;
    }
    try {
      const updated = await syncStoryboardSheet(project.id, {
        schemeIndex: selectedIndex,
      });
      onProjectChange(updated);
      return Boolean(updated.sheet);
    } catch {
      return false;
    }
  }

  async function compositeSheetPng(
    nextSheet: StoryboardSheet,
    nextReferences?: StoryboardReference[],
  ) {
    setSheetPngBusy(true);
    try {
      onProjectChange({
        ...project,
        sheet: nextSheet,
        references: nextReferences ?? project.references,
      });
      onPrepareExport?.(nextSheet);
      await waitForExportImages();
      const b64 = await capturePng();
      const url = await uploadStoryboardSheetPng(project.id, b64);
      onPngReady(url);
    } finally {
      setSheetPngBusy(false);
    }
  }

  async function handleGenerateImage(
    panelIndex?: number,
    modelKeyOverride?: string,
    fashionCharModeOverride?: FashionCharacterRefChoice,
    runtimeOpts?: {
      /** 批量并发时由外层统一维护 busy 态 */
      deferBusy?: boolean;
      quietSuccess?: boolean;
      quietError?: boolean;
      skipProjectUpdate?: boolean;
      skipComposite?: boolean;
      skipAutoRefresh?: boolean;
      autoGenCharacterOverride?: boolean;
      /** 批量外层已校验 sheet 就绪 */
      skipSheetReadyCheck?: boolean;
      /** 批量外层已校验角色参考 */
      skipCharacterRefCheck?: boolean;
      /** 批量并发内层调用，跳过重复前置校验 */
      batchInner?: boolean;
    },
  ): Promise<{ ok: boolean; error?: string }> {
    const watchIndexes =
      typeof panelIndex === "number"
        ? [panelIndex]
        : (project.sheet?.panels.map((p) => p.index) ?? []);

    if (!runtimeOpts?.batchInner) {
      if (!hasStoryboardProductRef(project)) {
        const message = "生成分镜图前须先上传产品图（必填）。";
        if (!runtimeOpts?.quietError) {
          await onAlert({
            title: "缺少产品图",
            message,
            variant: "error",
          });
        }
        if (runtimeOpts?.deferBusy) endPanelImageGenWatch(watchIndexes);
        return { ok: false, error: message };
      }
      const charMode = resolveCharModeForMediaGen(fashionCharModeOverride);
      if (
        isProVerticalProject(project) &&
        isDirectVideoProduceReady(project) &&
        !charMode
      ) {
        const message = "请通过生成分镜图流程选择「自行上传」或「AI 生成」模特参考。";
        if (!runtimeOpts?.quietError) {
          await onAlert({
            title: "请先选择模特参考方式",
            message,
          });
        }
        if (runtimeOpts?.deferBusy) endPanelImageGenWatch(watchIndexes);
        return { ok: false, error: message };
      }
      if (
        isProVerticalProject(project) &&
        charMode === "upload" &&
        !hasFashionModelRef() &&
        isCharacterRefRequired(project)
      ) {
        const message = "已选择「上传模特图」，请先在左侧素材区上传模特参考图。";
        if (!runtimeOpts?.quietError) {
          await onAlert({
            title: "缺少模特图",
            message,
            variant: "error",
          });
        }
        if (runtimeOpts?.deferBusy) endPanelImageGenWatch(watchIndexes);
        return { ok: false, error: message };
      }
      if (!runtimeOpts?.skipCharacterRefCheck) {
        if (!(await ensureCharacterRefForMediaGen(charMode))) {
          if (runtimeOpts?.deferBusy) endPanelImageGenWatch(watchIndexes);
          return { ok: false, error: "缺少模特参考图" };
        }
      }
    }
    const charMode = resolveCharModeForMediaGen(fashionCharModeOverride);
    const modelKey = modelKeyOverride?.trim() || imageModel;
    if (!runtimeOpts?.deferBusy) {
      clearPanelImageStripSelection();
      beginPanelImageGenWatch(watchIndexes, {
        fullSheet:
          typeof panelIndex !== "number" &&
          watchIndexes.length > 0 &&
          watchIndexes.length >= (project.sheet?.panels.length ?? 0),
      });
    }
    const mayInlineGenCharacter =
      !runtimeOpts?.batchInner &&
      !references.some((r) => r.role === "character");
    let inlineCharGenStarted = false;
    try {
      if (!runtimeOpts?.skipSheetReadyCheck) {
        const ready = await ensureSheetReady();
        if (!ready) {
          const message = isProVerticalProject(project)
            ? "故事版分镜表尚未同步到工作台。请稍候自动同步完成，或刷新页面后在中间「故事版 · 成片工作区」点「生成全部分镜图」；仍失败请重新在右侧选择「故事版一键成片」。"
            : schemes.length > 1 && !project.meta?.workflow?.schemePicked
              ? "请先选定一套分镜方案（右侧或助手上方按钮），上传参考图并回复「定稿」后再生图。"
              : "当前仅有文本交付，缺少结构化分镜。请让助手重新输出完整方案，或回复「定稿」采用所选方案。";
          if (!runtimeOpts?.quietError) {
            await onAlert({
              title: "无法生图",
              message,
            });
          }
          return { ok: false, error: message };
        }
      }
      const wf = project.meta?.workflow ?? {};
      const fashionAutoChar = isProVerticalProject(project) && charMode === "ai";
      const autoGenCharacter =
        runtimeOpts?.autoGenCharacterOverride ??
        (fashionAutoChar ||
          Boolean(wf.autoGenCharacter) ||
          Boolean(wf.characterPresetKey));
      if (autoGenCharacter && mayInlineGenCharacter) {
        beginFashionCharGenWatch();
        inlineCharGenStarted = true;
      }
      const { sheet: nextSheet, references: nextRefs } = await generateStoryboardSheetImage(
        project.id,
        {
          modelKey,
          aspectRatio,
          imageSize: resolvePanelImageGenSize(modelKey),
          panelIndex,
          autoGenCharacter,
        },
      );
      const allReady = nextSheet.panels.every((p) => Boolean(p.imageUrl));
      if (!runtimeOpts?.skipProjectUpdate) {
        if (allReady && !runtimeOpts?.skipComposite) {
          await compositeSheetPng(nextSheet, nextRefs);
        } else {
          onProjectChange({
            ...project,
            sheet: nextSheet,
            references: nextRefs ?? project.references,
          });
        }
      }
      return { ok: true };
    } catch (e) {
      const message = e instanceof Error ? e.message : "分镜图生成失败";
      if (isStoryboardUpstreamTransportError(message)) {
        try {
          const refreshed = await getStoryboardProject(project.id);
          if (
            typeof panelIndex === "number" &&
            storyboardPanelHasMedia(
              refreshed.sheet?.panels ?? [],
              panelIndex,
              "image",
            )
          ) {
            if (!runtimeOpts?.skipProjectUpdate) {
              onProjectChange(refreshed);
            }
            return { ok: true };
          }
        } catch {
          /* 仍按传输失败处理 */
        }
      }
      if (!runtimeOpts?.quietError) {
        await onAlert({
          title: "生成失败",
          message,
          variant: "error",
        });
      }
      return { ok: false, error: message };
    } finally {
      if (inlineCharGenStarted) {
        endFashionCharGenWatch();
      }
      if (!runtimeOpts?.batchInner) {
        if (!runtimeOpts?.skipAutoRefresh) {
          try {
            const refreshed = await getStoryboardProject(project.id);
            onProjectChange(refreshed);
            endPanelImageGenWatch(watchIndexes, refreshed);
          } catch {
            endPanelImageGenWatch(watchIndexes);
          }
        } else {
          endPanelImageGenWatch(watchIndexes);
        }
      }
    }
  }

  async function handleGenerateImagesBatch(
    panelIndexes: number[],
    modelKeyOverride?: string,
    fashionCharModeOverride?: FashionCharacterRefChoice,
    batchRuntimeOpts?: { deferBusyBegin?: boolean },
  ) {
    const queue = [...new Set(panelIndexes)]
      .filter((n) => Number.isFinite(n) && n > 0)
      .sort((a, b) => a - b);
    if (queue.length === 0) return;
    const releaseStagedWatch = () => {
      if (batchRuntimeOpts?.deferBusyBegin) {
        endPanelImageGenWatch(queue);
      }
    };
    if (!batchRuntimeOpts?.deferBusyBegin) {
      clearPanelImageStripSelection();
    }
    if (queue.length === 1) {
      await handleGenerateImage(queue[0], modelKeyOverride, fashionCharModeOverride, {
        deferBusy: batchRuntimeOpts?.deferBusyBegin,
      });
      return;
    }

    if (!hasStoryboardProductRef(project)) {
      await onAlert({
        title: "缺少产品图",
        message: "生成分镜图前须先上传产品图（必填）。",
        variant: "error",
      });
      releaseStagedWatch();
      return;
    }

    const charMode = resolveCharModeForMediaGen(fashionCharModeOverride);
    if (
      isProVerticalProject(project) &&
      isDirectVideoProduceReady(project) &&
      !charMode &&
      isCharacterRefRequired(project)
    ) {
      await onAlert({
        title: "请先选择模特参考方式",
        message: "请通过生成分镜图流程选择「自行上传」或「AI 生成」模特参考。",
      });
      releaseStagedWatch();
      return;
    }
    if (
      isProVerticalProject(project) &&
      charMode === "upload" &&
      !hasFashionModelRef() &&
      isCharacterRefRequired(project)
    ) {
      await onAlert({
        title: "缺少模特图",
        message: "已选择「上传模特图」，请先在左侧素材区上传模特参考图。",
        variant: "error",
      });
      releaseStagedWatch();
      return;
    }
    if (!(await ensureCharacterRefForMediaGen(charMode))) {
      releaseStagedWatch();
      return;
    }
    const ready = await ensureSheetReady();
    if (!ready) {
      await onAlert({
        title: "无法生图",
        message: isProVerticalProject(project)
          ? "故事版分镜表尚未同步到工作台。请稍候自动同步完成，或刷新页面后在中间「故事版 · 成片工作区」点「生成全部分镜图」；仍失败请重新在右侧选择「故事版一键成片」。"
          : schemes.length > 1 && !project.meta?.workflow?.schemePicked
            ? "请先选定一套分镜方案（右侧或助手上方按钮），上传参考图并回复「定稿」后再生图。"
            : "当前仅有文本交付，缺少结构化分镜。请让助手重新输出完整方案，或回复「定稿」采用所选方案。",
      });
      releaseStagedWatch();
      return;
    }

    const modelKey = modelKeyOverride?.trim() || imageModel;
    const wf = project.meta?.workflow ?? {};
    const fashionAutoChar = isProVerticalProject(project) && charMode === "ai";
    const shouldAutoGenCharacter =
      !hasFashionModelRef() &&
      !wf.skippedCharacter &&
      (fashionAutoChar ||
        Boolean(wf.autoGenCharacter) ||
        Boolean(wf.characterPresetKey));

    if (shouldAutoGenCharacter) {
      beginFashionCharGenWatch();
      try {
        const { references: nextRefs } = await generateStoryboardSheetImage(project.id, {
          modelKey,
          aspectRatio,
          imageSize: resolvePanelImageGenSize(modelKey),
          autoGenCharacter: true,
          characterOnly: true,
        });
        onProjectChange({
          ...project,
          references: nextRefs ?? project.references,
        });
      } catch (e) {
        await onAlert({
          title: "模特图生成失败",
          message:
            e instanceof Error
              ? e.message
              : "批量生图前需先生成模特参考图，请重试或改用手动上传。",
          variant: "error",
        });
        return;
      } finally {
        endFashionCharGenWatch();
      }
    }

    const totalPanels = project.sheet?.panels.length ?? 0;
    if (!batchRuntimeOpts?.deferBusyBegin) {
      beginPanelImageGenWatch(queue, {
        fullSheet: totalPanels > 0 && queue.length >= totalPanels,
      });
    }
    const failures: { index: number; message: string }[] = [];
    let latestPanels = project.sheet?.panels ?? [];
    try {
      await Promise.all(
        queue.map(async (panelIndex) => {
          const result = await handleGenerateImage(
            panelIndex,
            modelKey,
            charMode ?? undefined,
            {
              deferBusy: true,
              quietSuccess: true,
              quietError: true,
              skipProjectUpdate: true,
              skipComposite: true,
              skipAutoRefresh: true,
              autoGenCharacterOverride: false,
              skipSheetReadyCheck: true,
              skipCharacterRefCheck: true,
              batchInner: true,
            },
          );
          if (result?.ok) {
            try {
              const refreshed = await getStoryboardProject(project.id);
              onProjectChange(refreshed);
              latestPanels = refreshed.sheet?.panels ?? latestPanels;
            } catch {
              /* ignore transient reload errors */
            }
          } else {
            failures.push({ index: panelIndex, message: result?.error ?? "生成失败" });
          }
        }),
      );
      try {
        const refreshed = await getStoryboardProject(project.id);
        onProjectChange(refreshed);
        latestPanels = refreshed.sheet?.panels ?? latestPanels;
        if (refreshed.sheet?.panels.every((p) => Boolean(p.imageUrl))) {
          await compositeSheetPng(refreshed.sheet, refreshed.references ?? references);
        }
      } catch {
        /* 单镜已成功时仍尽量保留本地 sheet 更新 */
      }
    } finally {
      try {
        const refreshed = await getStoryboardProject(project.id);
        onProjectChange(refreshed);
        endPanelImageGenWatch(queue, refreshed);
      } catch {
        endPanelImageGenWatch(queue);
      }
      void syncGeneratingPanelImages();
    }

    const reconciledFailures = filterStoryboardBatchFailuresByPanelMedia(
      failures,
      latestPanels,
      "image",
    );
    reconciledFailures.sort((a, b) => a.index - b.index);
    if (reconciledFailures.length === 0) {
      toast({
        title: "批量完成",
        message: `已生成 ${queue.length} 镜分镜图。`,
        variant: "success",
      });
      return;
    }
    if (reconciledFailures.length < queue.length) {
      await onAlert({
        title: "部分镜头失败",
        message: reconciledFailures.map((f) => `镜头 ${f.index}：${f.message}`).join("\n"),
        variant: "error",
      });
      return;
    }
    await onAlert({
      title: "生成失败",
      message: reconciledFailures[0]?.message ?? "分镜图生成失败",
      variant: "error",
    });
  }

  async function handlePanelSave(updatedPanel: StoryboardSheet["panels"][0]) {
    if (!project.sheet) return;
    setSavingPanel(true);
    try {
      const panels = project.sheet.panels.map((p) =>
        p.index === updatedPanel.index
          ? { ...updatedPanel, imageUrl: undefined, videoUrl: undefined }
          : p,
      );
      const updated = await updateStoryboardProject(project.id, {
        sheet: { ...project.sheet, panels },
        sheetPngUrl: null,
      });
      onProjectChange(updated);
    } catch (e) {
      await onAlert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "镜头保存失败",
        variant: "error",
      });
      throw e;
    } finally {
      setSavingPanel(false);
    }
  }

  const dismissVideoPoll = useCallback(
    (taskId?: string | null) => {
      const dismissed = taskId?.trim() || "__dismissed__";
      videoPollDismissedTaskIdRef.current = dismissed;
      setDismissedFullVideoTaskId(dismissed);
      setVideoTaskStartedAt(null);
      onVideoReady();
    },
    [onVideoReady],
  );

  const fullVideoDockTaskId = useCallback(
    (taskId: string) => `storyboard-full-video:${project.id}:${taskId}`,
    [project.id],
  );

  const registerFullVideoBackgroundTask = useCallback(
    (taskId: string, startedAt: string) => {
      backgroundGen.registerTask({
        id: fullVideoDockTaskId(taskId),
        label: "整图成片生成",
        hint: `${videoModel} · ${durationSec}s`,
        startedAt,
        expectedDurationMs: STORYBOARD_FULL_VIDEO_EXPECTED_MS,
        poll: async () => {
          const polled = await pollStoryboardFullVideoStatus(project.id);
          if (polled.status === "succeeded") return { status: "succeeded" as const };
          if (polled.status === "idle") {
            return { status: "failed" as const, error: "任务已结束或未找到" };
          }
          return { status: "running" as const };
        },
        onSucceeded: async () => {
          const polled = await pollStoryboardFullVideoStatus(project.id);
          if (polled.status !== "succeeded") return;
          const ossUrl = polled.videoOssUrl ?? polled.asset?.ossUrl;
          if (!ossUrl) return;
          if (project.videoAssetId === polled.asset.id) return;
          onProjectChange({
            ...project,
            videoOssUrl: ossUrl,
            videoAssetId: polled.asset.id,
          });
          videoPollDismissedTaskIdRef.current = null;
          setDismissedFullVideoTaskId(null);
          onVideoReady();
          setVideoTaskStartedAt(null);
          toast({
            title: "整图成片已生成",
            message: `${durationSec}s · ${videoResolution} 带货视频已保存，并已自动保存交付快照。`,
            variant: "success",
          });
        },
      });
    },
    [
      backgroundGen,
      durationSec,
      fullVideoDockTaskId,
      toast,
      onProjectChange,
      onVideoReady,
      project,
      videoModel,
      videoResolution,
    ],
  );

  useEffect(() => {
    const pending = project.meta?.workflow?.pendingFullVideoJob;
    if (!pending?.taskId || !pending.startedAt) return;
    if (videoPollDismissedTaskIdRef.current === pending.taskId) return;
    registerFullVideoBackgroundTask(pending.taskId, pending.startedAt);
    if (
      Date.now() - new Date(pending.startedAt).getTime() >=
      BACKGROUND_DOCK_FOREGROUND_MS
    ) {
      backgroundGen.minimizeTask(fullVideoDockTaskId(pending.taskId));
    }
  }, [
    backgroundGen,
    fullVideoDockTaskId,
    project.meta?.workflow?.pendingFullVideoJob?.taskId,
    project.meta?.workflow?.pendingFullVideoJob?.startedAt,
    registerFullVideoBackgroundTask,
  ]);

  const pendingFullVideoTaskId =
    project.meta?.workflow?.pendingFullVideoJob?.taskId ?? null;
  const fullVideoTaskMinimized = Boolean(
    pendingFullVideoTaskId &&
      backgroundGen.isTaskMinimized(fullVideoDockTaskId(pendingFullVideoTaskId)),
  );
  const showFullVideoGenerating = Boolean(
    pendingFullVideoTaskId &&
      dismissedFullVideoTaskId !== pendingFullVideoTaskId &&
      videoPollDismissedTaskIdRef.current !== pendingFullVideoTaskId,
  );
  /** 卡片扫光：跟服务端 pending 走，不跟 vidBusy 抖，避免轮询重启时爆闪 */
  const inlineFullVideoGenerating =
    showFullVideoGenerating && !fullVideoTaskMinimized;
  /** 含 API 提交与轮询全程，避免 pending 写入 meta 前页面无反馈 */
  const fullVideoTaskActive = vidBusy || inlineFullVideoGenerating;
  const inlineFullVideoBusy = fullVideoTaskActive;

  const pollFullVideoUntilDone = useCallback(async (expectedTaskId?: string) => {
    if (videoPollLock.current) {
      setVidBusy(false);
      return;
    }
    const activeTaskId =
      expectedTaskId?.trim() ||
      project.meta?.workflow?.pendingFullVideoJob?.taskId;
    if (
      activeTaskId &&
      videoPollDismissedTaskIdRef.current === activeTaskId &&
      !expectedTaskId
    ) {
      setVidBusy(false);
      return;
    }
    videoPollLock.current = true;
    setVidBusy(true);
    let sessionRefreshing = false;
    let failMessage: string | null = null;
    let pollEnded = false;
    try {
      if (!(await ensureEcomSessionFresh(90, { redirectOnFailure: true }))) {
        sessionRefreshing = true;
        return;
      }

      for (let i = 0; i < VIDEO_POLL_MAX_ITERS; i++) {
        setVideoPollCount(i + 1);

        if (
          activeTaskId &&
          backgroundGen.isTaskMinimized(fullVideoDockTaskId(activeTaskId))
        ) {
          setVidBusy(false);
          return;
        }

        if (i > 0 && i % 8 === 0) {
          if (!(await ensureEcomSessionFresh(90, { redirectOnFailure: true }))) {
            sessionRefreshing = true;
            return;
          }
        }

        let polled;
        try {
          polled = await pollStoryboardFullVideoStatus(project.id);
        } catch (e) {
          if (isEcomUnauthorizedError(e)) {
            sessionRefreshing = true;
            redirectEcomSessionRefresh();
            return;
          }
          failMessage = e instanceof Error ? e.message : "视频生成失败";
          dismissVideoPoll(activeTaskId);
          pollEnded = true;
          break;
        }

        if (polled.status === "succeeded") {
          const ossUrl = polled.videoOssUrl ?? polled.asset?.ossUrl;
          if (ossUrl) {
            onProjectChange({
              ...project,
              videoOssUrl: ossUrl,
              videoAssetId: polled.asset.id,
            });
          }
          videoPollDismissedTaskIdRef.current = null;
          setDismissedFullVideoTaskId(null);
          if (activeTaskId) {
            backgroundGen.dismissTask(fullVideoDockTaskId(activeTaskId));
          }
          onVideoReady();
          setVideoTaskStartedAt(null);
          toast({
            title: "整图成片已生成",
            message: `${durationSec}s · ${videoResolution} 带货视频已保存，并已自动保存交付快照。`,
            variant: "success",
          });
          return;
        }
        if (polled.status === "idle") {
          dismissVideoPoll(activeTaskId);
          pollEnded = true;
          break;
        }
        if (polled.startedAt) {
          setVideoTaskStartedAt(polled.startedAt);
        }

        await new Promise((r) => setTimeout(r, VIDEO_POLL_INTERVAL_MS));
      }

      if (failMessage) {
        await onAlert({
          title: "生成失败",
          message: failMessage,
          variant: "error",
        });
      } else if (!pollEnded && activeTaskId) {
        backgroundGen.minimizeTask(fullVideoDockTaskId(activeTaskId));
        setVideoTaskStartedAt(null);
        toast({
          title: "已转入后台生成",
          message:
            "视频仍在厂商侧生成。您可继续编辑其他内容；进度见右下角「后台生成」，完成后将自动通知。无需重复提交（重复生成会重复计费）。",
        });
      }
    } catch (e) {
      if (isEcomUnauthorizedError(e)) {
        sessionRefreshing = true;
        redirectEcomSessionRefresh();
        return;
      }
      dismissVideoPoll(activeTaskId);
      await onAlert({
        title: "生成失败",
        message: e instanceof Error ? e.message : "视频生成失败",
        variant: "error",
      });
    } finally {
      if (!sessionRefreshing) {
        videoPollLock.current = false;
        setVidBusy(false);
        setVideoPollCount(0);
      }
    }
  }, [
    backgroundGen,
    dismissVideoPoll,
    durationSec,
    fullVideoDockTaskId,
    toast,
    onProjectChange,
    onVideoReady,
    project,
    videoResolution,
  ]);

  useEffect(() => {
    const pending = project.meta?.workflow?.pendingFullVideoJob;
    if (!pending?.taskId || !pending.startedAt) return;
    if (videoPollDismissedTaskIdRef.current === pending.taskId) return;
    if (videoPollLock.current) return;
    if (backgroundGen.isTaskMinimized(fullVideoDockTaskId(pending.taskId))) return;
    setVideoTaskStartedAt(pending.startedAt);
    void pollFullVideoUntilDone();
  }, [
    backgroundGen,
    fullVideoDockTaskId,
    pollFullVideoUntilDone,
    project.id,
    project.meta?.workflow?.pendingFullVideoJob?.taskId,
    project.meta?.workflow?.pendingFullVideoJob?.startedAt,
  ]);

  /** 刷新：重载项目；恢复分镜图 pending 轮询与整图成片任务 */
  const handleReloadProject = useCallback(async () => {
    onVideoReady();
    try {
      const fresh = await getStoryboardProject(project.id);
      onProjectChange(fresh);
      const pending = listStoryboardPendingPanelImageIndices(fresh.meta);
      imageGenWatchRef.current = pending;
      setRegeneratingPanels(pending);
      const total = fresh.sheet?.panels.length ?? 0;
      setImgBusy(total > 0 && pending.length >= total);
      const pendingVideos = listStoryboardPendingPanelVideoIndices(fresh.meta);
      setPanelVidBusyPanels(pendingVideos);
    } catch {
      /* ignore transient reload errors */
    }
    const pendingVideo = project.meta?.workflow?.pendingFullVideoJob;
    if (pendingVideo?.taskId && !vidBusy && !videoPollLock.current) {
      videoPollDismissedTaskIdRef.current = null;
      setDismissedFullVideoTaskId(null);
      void pollFullVideoUntilDone();
    }
  }, [onProjectChange, onVideoReady, pollFullVideoUntilDone, project.id, project.meta?.workflow?.pendingFullVideoJob, vidBusy]);

  const fashionSheetSyncRef = useRef(false);
  const fashionOutputMode = isDirectVideoProduceReady(project) ? "direct_video" : null;

  useEffect(() => {
    if (!isProVerticalProject(project)) return;
    if (fashionOutputMode !== "direct_video" || project.sheet) return;
    if (fashionSheetSyncRef.current) return;
    fashionSheetSyncRef.current = true;
    void syncStoryboardSheet(project.id)
      .then((updated) => {
        onProjectChange(updated);
      })
      .catch(async (e) => {
        await onAlert({
          title: "故事版同步失败",
          message: e instanceof Error ? e.message : "请在中栏点「重新同步故事版」重试",
          variant: "error",
        });
      })
      .finally(() => {
        fashionSheetSyncRef.current = false;
      });
  }, [project.id, project.sheet, fashionOutputMode, onProjectChange, onAlert, project]);

  const generateAllImagesTokenRef = useRef(0);
  useEffect(() => {
    if (!generateAllImagesToken || generateAllImagesToken <= generateAllImagesTokenRef.current) {
      return;
    }
    generateAllImagesTokenRef.current = generateAllImagesToken;
    void (async () => {
      if (!project.sheet) {
        const ready = await ensureSheetReady();
        if (!ready) return;
      }
      if (
        isProVerticalProject(project) &&
        isDirectVideoProduceReady(project)
      ) {
        beginFashionImageGeneration({});
        return;
      }
      openImagePicker();
    })();
  }, [generateAllImagesToken, project.sheet]);

  const generateFullVideoTokenRef = useRef(0);
  useEffect(() => {
    if (!generateFullVideoToken || generateFullVideoToken <= generateFullVideoTokenRef.current) {
      return;
    }
    generateFullVideoTokenRef.current = generateFullVideoToken;
    if (!hasSheetImagesReady(project)) {
      void onAlert({
        title: "提示",
        message: "请先在右侧生成全部分镜图。",
      });
      return;
    }
    openVideoPicker({ fullSheet: true });
  }, [generateFullVideoToken, project, onAlert]);

  const mergePanelVideosTokenRef = useRef(0);
  useEffect(() => {
    if (!mergePanelVideosToken || mergePanelVideosToken <= mergePanelVideosTokenRef.current) {
      return;
    }
    mergePanelVideosTokenRef.current = mergePanelVideosToken;
    void handleMergePanelVideos();
  }, [mergePanelVideosToken]);

  async function ensureSheetPngForVideo(): Promise<boolean> {
    if (!hasAllPanelImages(project) || !project.sheet) {
      await onAlert({ title: "提示", message: "请先生成全部分镜图。" });
      return false;
    }
    setSheetPngBusy(true);
    try {
      onPrepareExport?.(project.sheet);
      await waitForExportImages();
      const b64 = await capturePng();
      const url = await uploadStoryboardSheetPng(project.id, b64);
      onPngReady(url);
      return true;
    } catch (e) {
      if (isEcomUnauthorizedError(e)) {
        redirectEcomSessionRefresh();
        return false;
      }
      await onAlert({
        title: "合成失败",
        message:
          e instanceof Error
            ? e.message
            : "完整分镜图 PNG 合成失败，无法整图成片。",
        variant: "error",
      });
      return false;
    } finally {
      setSheetPngBusy(false);
    }
  }

  async function handleGenerateFullVideo(modelKeyOverride?: string) {
    if (vidBusy) {
      await onAlert({
        title: "提示",
        message: "整图成片任务进行中，请稍候。",
      });
      return;
    }
    if (!hasAllPanelImages(project) || !project.sheet) {
      await onAlert({ title: "提示", message: "请先生成全部分镜图。" });
      return;
    }
    const effectiveModel = modelKeyOverride?.trim() || videoModel;
    setVidBusy(true);
    setVideoPollCount(0);
    setVideoTaskStartedAt(new Date().toISOString());
    toast({
      title: "正在提交整图成片",
      message: `${effectiveModel} · ${durationSec}s，Gateway 任务提交中…`,
    });
    try {
      videoPollDismissedTaskIdRef.current = null;
      setDismissedFullVideoTaskId(null);
      const submitted = await submitStoryboardFullVideo(project.id, {
        durationSec,
        aspectRatio: videoAspectRatio,
        resolution: videoResolution,
        modelKey: effectiveModel,
        generateAudio: videoGenerateAudio,
        ...(isStoryboardBailianR2vModel(effectiveModel)
          ? {
              ratio: videoR2vRatio,
              seedStr: videoSeed.trim() || undefined,
              promptExtend: videoPromptExtend,
            }
          : {}),
      });
      registerFullVideoBackgroundTask(submitted.taskId, submitted.startedAt);
      onProjectChange({
        ...project,
        meta: {
          ...project.meta,
          workflow: {
            ...(project.meta?.workflow ?? {}),
            pendingFullVideoJob: {
              taskId: submitted.taskId,
              logId: "",
              modelKey: effectiveModel,
              startedAt: submitted.startedAt,
              durationSec,
            },
          },
        },
      });
      try {
        const refreshed = await getStoryboardProject(project.id);
        onProjectChange(refreshed);
      } catch {
        /* pending 已在服务端写入，Dock 仍可 poll */
      }
      setVideoTaskStartedAt(submitted.startedAt);
      await pollFullVideoUntilDone(submitted.taskId);
    } catch (e) {
      if (isEcomUnauthorizedError(e)) {
        redirectEcomSessionRefresh();
        return;
      }
      setVidBusy(false);
      setVideoTaskStartedAt(null);
      dismissVideoPoll();
      await onAlert({
        title: "提交失败",
        message: e instanceof Error ? e.message : "视频任务提交失败",
        variant: "error",
      });
    }
  }

  async function handleGeneratePanelVideo(
    panelIndex: number,
    opts?: {
      /** 批量生成时由外层统一维护 busy 态 */
      deferBusy?: boolean;
      quietSuccess?: boolean;
      quietError?: boolean;
      /** 模型选择器刚确认的 modelKey（React state 尚未更新） */
      modelKeyOverride?: string;
      /** 批量并发时跳过逐镜 onProjectChange，由外层统一 reload */
      skipProjectUpdate?: boolean;
    },
  ): Promise<{ ok: boolean; error?: string }> {
    if (!project.sheet?.panels.find((p) => p.index === panelIndex)?.imageUrl) {
      const message = "请先生成该镜头分镜图。";
      if (!opts?.quietError) {
        await onAlert({ title: "提示", message });
      }
      return { ok: false, error: message };
    }
    const effectiveModel = opts?.modelKeyOverride?.trim() || videoModel;
    if (!opts?.deferBusy) {
      syncPanelVideoFlight([panelIndex], true);
      setPanelVidBusyPanels((prev) =>
        prev.includes(panelIndex) ? prev : [...prev, panelIndex],
      );
    }
    let keepBusyAfterSubmit = false;
    try {
      const result = await generateStoryboardPanelVideo(project.id, {
        panelIndex,
        aspectRatio,
        durationSec: panelDurationSec,
        resolution: videoResolution,
        modelKey: effectiveModel,
        generateAudio: videoGenerateAudio,
      });
      if ("status" in result && result.status === "submitted") {
        keepBusyAfterSubmit = true;
        try {
          const refreshed = await getStoryboardProject(project.id);
          onProjectChange(refreshed);
        } catch {
          /* ignore transient reload errors */
        }
        if (!opts?.quietSuccess) {
          toast({
            title: "已提交生成",
            message: `镜头 ${panelIndex} 视频任务已提交，完成后会自动更新。`,
            variant: "success",
          });
        }
        return { ok: true };
      }
      if (!("videoUrl" in result) || !result.videoUrl.trim()) {
        return { ok: false };
      }
      const videoUrl = result.videoUrl;
      if (!opts?.skipProjectUpdate && project.sheet) {
        const panels = project.sheet.panels.map((p) =>
          p.index === panelIndex ? { ...p, videoUrl } : p,
        );
        onProjectChange({ ...project, sheet: { ...project.sheet, panels } });
      }
      if (!opts?.skipProjectUpdate) {
        onVideoReady();
      }
      if (!opts?.quietSuccess) {
        toast({
          title: "镜头视频已生成",
          message: `镜头 ${panelIndex} 视频已保存，交付快照已更新。≥2 镜可点「合并分镜视频」。`,
          variant: "success",
        });
      }
      if (opts?.deferBusy) {
        syncPanelVideoFlight(
          panelVideoWatchRef.current.filter((i) => i !== panelIndex),
          panelVideoInFlightRef.current,
        );
        setPanelVidBusyPanels((prev) => prev.filter((i) => i !== panelIndex));
      }
      return { ok: true };
    } catch (e) {
      const raw = e instanceof Error ? e.message : "镜头视频生成失败";
      if (isStoryboardUpstreamTransportError(raw)) {
        try {
          const refreshed = await getStoryboardProject(project.id);
          if (
            storyboardPanelHasMedia(refreshed.sheet?.panels ?? [], panelIndex, "video")
          ) {
            if (!opts?.skipProjectUpdate) {
              onProjectChange(refreshed);
              onVideoReady();
            }
            if (!opts?.quietSuccess) {
              toast({
                title: "镜头视频已生成",
                message: `镜头 ${panelIndex} 视频已保存，交付快照已更新。≥2 镜可点「合并分镜视频」。`,
                variant: "success",
              });
            }
            if (opts?.deferBusy) {
              syncPanelVideoFlight(
                panelVideoWatchRef.current.filter((i) => i !== panelIndex),
                panelVideoInFlightRef.current,
              );
              setPanelVidBusyPanels((prev) => prev.filter((i) => i !== panelIndex));
            }
            return { ok: true };
          }
        } catch {
          /* 仍按传输失败处理 */
        }
      }
      const message = formatStoryboardVideoGenError(raw);
      if (!opts?.quietError) {
        await onAlert({
          title: "生成失败",
          message,
          variant: "error",
        });
      }
      return { ok: false, error: message };
    } finally {
      if (!opts?.deferBusy && !keepBusyAfterSubmit) {
        syncPanelVideoFlight(
          panelVideoWatchRef.current.filter((i) => i !== panelIndex),
          false,
        );
        setPanelVidBusyPanels((prev) => prev.filter((i) => i !== panelIndex));
        await syncGeneratingPanelVideos();
      } else if (keepBusyAfterSubmit) {
        await syncGeneratingPanelVideos();
      }
    }
  }

  async function handleGeneratePanelVideosBatch(
    panelIndexes: number[],
    modelKeyOverride?: string,
  ) {
    const queue = [...panelIndexes].sort((a, b) => a - b);
    if (queue.length === 0) return;
    const charMode =
      fashionResolvedCharModeRef.current ?? fashionCharacterMode(project);
    if (!(await ensureCharacterRefForMediaGen(charMode))) {
      return;
    }
    panelVideoWatchRef.current = queue;
    syncPanelVideoFlight(queue, true);
    setPanelVidBusyPanels(queue);
    const failures: { index: number; message: string }[] = [];
    let latestPanels = project.sheet?.panels ?? [];
    try {
      await Promise.all(
        queue.map(async (panelIndex) => {
          const result = await handleGeneratePanelVideo(panelIndex, {
            deferBusy: true,
            quietSuccess: true,
            quietError: true,
            modelKeyOverride,
            skipProjectUpdate: true,
          });
          if (result.ok) {
            try {
              const refreshed = await getStoryboardProject(project.id);
              onProjectChange(refreshed);
              onVideoReady();
              latestPanels = refreshed.sheet?.panels ?? latestPanels;
            } catch {
              /* ignore transient reload errors */
            }
          }
          if (!result.ok) {
            failures.push({ index: panelIndex, message: result.error ?? "生成失败" });
          }
        }),
      );
      try {
        const refreshed = await getStoryboardProject(project.id);
        onProjectChange(refreshed);
        onVideoReady();
        latestPanels = refreshed.sheet?.panels ?? latestPanels;
      } catch {
        /* 单镜已成功时仍尽量保留本地 sheet 更新 */
      }
    } finally {
      try {
        const refreshed = await getStoryboardProject(project.id);
        onProjectChange(refreshed);
        const pending = listStoryboardPendingPanelVideoIndices(refreshed.meta);
        syncPanelVideoFlight(pending, pending.length > 0);
        setPanelVidBusyPanels(pending);
      } catch {
        syncPanelVideoFlight([], false);
        setPanelVidBusyPanels([]);
      }
      await syncGeneratingPanelVideos();
    }
    const reconciledFailures = filterStoryboardBatchFailuresByPanelMedia(
      failures,
      latestPanels,
      "video",
    );
    reconciledFailures.sort((a, b) => a.index - b.index);
    if (reconciledFailures.length === 0) {
      toast({
        title: "批量完成",
        message: `已生成 ${queue.length} 镜视频。≥2 镜可点「合并分镜视频」。`,
        variant: "success",
      });
      return;
    }
    if (reconciledFailures.length < queue.length) {
      await onAlert({
        title: "部分镜头失败",
        message: reconciledFailures.map((f) => `镜头 ${f.index}：${f.message}`).join("\n"),
        variant: "error",
      });
      return;
    }
    await onAlert({
      title: "生成失败",
      message: reconciledFailures[0]?.message ?? "镜头视频生成失败",
      variant: "error",
    });
  }

  async function handleSaveFashionSellpoints(sellpoints: FashionSellpoint[]) {
    const patch = buildFashionSellpointsSavePatch(project, sellpoints);
    if (!patch) return;
    setFashionSellpointsSaving(true);
    try {
      const updated = await updateStoryboardProject(project.id, {
        meta: {
          ...project.meta,
          deliverable: patch.deliverable,
          workflow: {
            ...(project.meta?.workflow ?? {}),
            ...patch.workflow,
          },
        },
      });
      onProjectChange(updated);
    } catch (e) {
      await onAlert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "卖点保存失败，请稍后重试",
        variant: "error",
      });
    } finally {
      setFashionSellpointsSaving(false);
    }
  }

  async function handleSaveFashionPanels(panels: FashionPanelRow[]) {
    const deliverable = resolveProVerticalDeliverable(project);
    const patch = isStoryTheaterDeliverable(deliverable)
      ? buildStoryTheaterPanelsSavePatch(project, panels)
      : buildFashionStoryboardPanelsSavePatch(project, panels);
    if (!patch) return;
    setFashionPanelsSaving(true);
    try {
      const updated = await updateStoryboardProject(project.id, {
        meta: {
          ...project.meta,
          deliverable: patch.deliverable,
          workflow: {
            ...(project.meta?.workflow ?? {}),
            ...patch.workflow,
          },
        },
      });
      onProjectChange(updated);
    } catch (e) {
      await onAlert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "分镜表保存失败，请稍后重试",
        variant: "error",
      });
    } finally {
      setFashionPanelsSaving(false);
    }
  }

  async function handleSaveDeliverableSnapshot() {
    setSnapshotBusy(true);
    try {
      const { project: updated } = await saveStoryboardDeliverableSnapshot(project.id);
      onProjectChange(updated);
      toast({
        title: "快照已保存",
        message: "交付快照已更新，可点「交付查阅」预览全部图片与视频。",
        variant: "success",
      });
    } catch (e) {
      await onAlert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "快照保存失败",
        variant: "error",
      });
    } finally {
      setSnapshotBusy(false);
    }
  }

  async function handleMergePanelVideos(panelIndexes?: number[]) {
    setMergeBusy(true);
    try {
      try {
        const fresh = await getStoryboardProject(project.id);
        onProjectChange(fresh);
      } catch {
        /* 合并仍以服务端 getEcomStoryboardProject 为准；刷新失败不阻断 */
      }
      const profile = mergeBurnIn
        ? {
            subtitle: {
              mode: "script" as const,
              burnIn: true,
              style: mergeSubtitleStyle,
            },
          }
        : undefined;
      const submitted = await renderStoryboardPanelVideos(project.id, {
        profile,
        panelIndexes:
          panelIndexes && panelIndexes.length >= 2 ? panelIndexes : undefined,
      });
      const job = await waitStoryboardMediaRender(submitted.id);
      if (job.status !== "SUCCEEDED" || !job.downloadUrl) {
        throw new Error(job.errorMessage ?? "视频合并失败");
      }
      const expiresLabel = new Date(job.expiresAt).toLocaleString("zh-CN", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      onProjectChange({
        ...project,
        videoOssUrl: job.downloadUrl,
        videoAssetId: null,
        meta: {
          ...project.meta,
          deliverableSnapshot: {
            ...(project.meta?.deliverableSnapshot ?? {
              savedAt: new Date().toISOString(),
              title: project.sheet!.overview.title,
              sheet: project.sheet!,
              references,
              panelVideos: project.sheet!.panels
                .filter((p) => Boolean(p.videoUrl?.trim()))
                .map((p) => ({ index: p.index, videoUrl: p.videoUrl!.trim() })),
            }),
            videoUrl: job.downloadUrl,
            renderJobId: job.id,
            renderExpiresAt: job.expiresAt,
            videoMode: "merged_panels",
          },
        },
      });
      onVideoReady();
      try {
        const fresh = await getStoryboardProject(project.id);
        onProjectChange(fresh);
      } catch {
        /* 本地状态已更新，刷新失败不阻断 */
      }
      toast({
        title: "合并完成",
        message: `各镜头已云端合成（含转场）。成片请在 ${expiresLabel} 前下载，到期将自动清理；购买容量包可延期保留。`,
        variant: "success",
      });
    } catch (e) {
      await onAlert({
        title: "合并失败",
        message: e instanceof Error ? e.message : "视频合并失败",
        variant: "error",
      });
    } finally {
      setMergeBusy(false);
    }
  }

  const panelVideoCount =
    project.sheet?.panels.filter((p) => Boolean(p.videoUrl)).length ?? 0;
  const canMergePanels = panelVideoCount >= 2;

  const canShowGenerate =
    Boolean(project.sheet) ||
    schemes.length > 0 ||
    Boolean(project.meta?.deliverableMarkdown);
  const canGenerateImage = canShowGenerate;
  const canGenerateVideo = hasSheetImages;
  const deliverableSnapshot = project.meta?.deliverableSnapshot;
  const resolvedVideoUrl = (() => {
    const candidates = [
      videoOssUrl,
      project.videoOssUrl,
      deliverableSnapshot?.videoUrl,
    ];
    for (const u of candidates) {
      if (isStoryboardVideoUrl(u)) return u!.trim();
    }
    if (project.videoAssetId) {
      for (const u of candidates) {
        const t = typeof u === "string" ? u.trim() : "";
        if (t && /^https?:\/\//.test(t) && !isStoryboardImageUrl(t)) return t;
      }
    }
    return null;
  })();

  function formatTaskElapsed(startedAt: string | null) {
    if (!startedAt) return "";
    const sec = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`;
  }

  const panelMediaStrip =
    project.sheet != null ? (
      <StoryboardPanelMediaStrip
        sheet={project.sheet}
        aspectRatio={aspectRatio}
        selectedImagePanels={panelImageStripSelected}
        onToggleImagePanelSelect={togglePanelImageStripSelect}
        selectedVideoPanels={panelVideoStripSelected}
        onToggleVideoPanelSelect={togglePanelVideoStripSelect}
        activeImageGenPanels={activeImageGenPanels}
        panelVidBusyPanels={[...activePanelVideoPanels]}
        imgBusy={imgBusy}
        vidBusy={inlineFullVideoBusy || activePanelVideoPanels.size > 0}
        mergeBusy={mergeBusy}
        onGenerateAllImages={(panelIndexes) => {
          if (
            isProVerticalProject(project) &&
            isDirectVideoProduceReady(project)
          ) {
            beginFashionImageGeneration(
              panelIndexes && panelIndexes.length > 0
                ? { batchIndexes: panelIndexes }
                : {},
            );
            return;
          }
          clearPanelImageStripSelection();
          if (panelIndexes && panelIndexes.length > 0) {
            openImagePicker(undefined, panelIndexes);
            return;
          }
          openImagePicker();
        }}
        onGenerateSelectedVideos={(indexes) => openVideoPickerForPanelIndexes(indexes)}
        onMergeSelectedVideos={(indexes) => void handleMergePanelVideos(indexes)}
        onGeneratePanelImage={(panelIndex) => {
          if (
            isProVerticalProject(project) &&
            isDirectVideoProduceReady(project)
          ) {
            beginFashionImageGeneration({ panelIndex });
            return;
          }
          openImagePicker(panelIndex);
        }}
        onPreviewImage={openSheetPanelImagePreview}
        onPreviewPanelPrompt={openPanelPromptPreview}
        onPreviewPanelVideo={(_panelIndex, videoUrl) =>
          onPreviewVideo(videoUrl, `镜头 ${_panelIndex}`)
        }
        onRegeneratePanelVideo={(panelIndex) => openVideoPicker({ panelIndex })}
        mergedVideoUrl={resolvedVideoUrl}
        mergedVideoExpiresAt={deliverableSnapshot?.renderExpiresAt ?? undefined}
        onPreviewMergedVideo={
          resolvedVideoUrl
            ? () => onPreviewVideo(resolvedVideoUrl, "合并成片")
            : undefined
        }
      />
    ) : null;

  const canExport =
    references.length > 0 ||
    Boolean(project.sheet?.panels?.length) ||
    Boolean(project.meta?.deliverableMarkdown?.trim()) ||
    Boolean(videoOssUrl?.trim()) ||
    Boolean(project.sheetPngUrl?.trim()) ||
    Boolean(project.sheet?.panels?.some((p) => p.imageUrl?.trim() || p.videoUrl?.trim()));

  async function handleSaveWorkflow(projectName: string) {
    setSaveWorkflowBusy(true);
    try {
      const snapshot = await saveStoryboardWorkflow(project.id, projectName);
      setSaveDialogOpen(false);
      toast({
        title: "工作流已保存",
        message: `「${snapshot.title}」已保存到「我的资产 · 电商口播故事版」，可一键复用。`,
        variant: "success",
      });
    } catch (e) {
      await onAlert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setSaveWorkflowBusy(false);
    }
  }

  const defaultSaveProjectName =
    resolveProVerticalDeliverable(project)?.productName?.trim() ||
    deliverable?.productName?.trim() ||
    project.title?.trim() ||
    "电商口播故事版";
  const canSaveWorkflow =
    references.length > 0 ||
    Boolean(project.sheet?.panels?.length) ||
    Boolean(project.meta?.deliverableMarkdown?.trim()) ||
    (project.chatHistory?.length ?? 0) > 0 ||
    Boolean(resolveProVerticalDeliverable(project)?.sellpoints?.length) ||
    Boolean(resolveProVerticalDeliverable(project)?.storyboardVersions);

  async function handleExportZip() {
    setExportBusy(true);
    try {
      await downloadStoryboardExportZip(project.id);
    } catch (e) {
      await onAlert({
        title: "导出失败",
        message: e instanceof Error ? e.message : "未知错误",
        variant: "error",
      });
    } finally {
      setExportBusy(false);
    }
  }

  async function handleRetryFashionSheetSync() {
    if (!isProVerticalProject(project) || fashionSheetSyncing) return;
    setFashionSheetSyncing(true);
    try {
      const updated = await syncStoryboardSheet(project.id);
      onProjectChange(updated);
      if (!updated.sheet) {
        await onAlert({
          title: "故事版同步失败",
          message:
            "定稿分镜数据不完整。请回到中栏 12.1 分镜表确认已保存，再重新选择「故事版一键成片」。",
          variant: "error",
        });
      }
    } catch (e) {
      await onAlert({
        title: "故事版同步失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setFashionSheetSyncing(false);
    }
  }

  async function handleFashionClearPanelImages() {
    if (!project.sheet) return;
    const ok = await doubleConfirm({
      title: "清空分镜图",
      message: "确定清空故事版中所有分镜图？已生成的图片将被移除，脚本保留。",
      secondTitle: "不可恢复",
      secondMessage:
        "清空后各镜 imageUrl 将被移除；若图片已上传至云端存储（OSS），再次生成前需重新生图。",
      confirmLabel: "确认清空",
    });
    if (!ok) return;
    const panels = project.sheet.panels.map((p) => ({
      ...p,
      imageUrl: undefined,
      videoUrl: undefined,
    }));
    const updated = await updateStoryboardProject(project.id, {
      sheet: { ...project.sheet, panels },
      sheetPngUrl: null,
    });
    onProjectChange(updated);
  }

  function handleFashionSubmitStoryboardVideo() {
    if (!project.sheet || !hasAllPanelImages(project)) {
      void onAlert({ title: "提示", message: "请先生成全部 6 镜分镜图。" });
      return;
    }
    openVideoPicker({ fullSheet: true });
  }

  function openPanelPromptPreview(panelIndex: number) {
    if (!project.sheet?.panels.some((p) => p.index === panelIndex)) return;
    setPromptEditPanelIndex(panelIndex);
  }

  async function handlePromptSaveAndRegenerateImage(panel: StoryboardPanel) {
    await handlePanelSave(panel);
    if (
      isProVerticalProject(project) &&
      isDirectVideoProduceReady(project)
    ) {
      beginFashionImageGeneration({ panelIndex: panel.index });
      return;
    }
    openImagePicker(panel.index);
  }

  async function handlePromptSaveAndRegenerateVideo(panel: StoryboardPanel) {
    await handlePanelSave(panel);
    openVideoPicker({ panelIndex: panel.index });
  }

  async function runFashionCharacterGeneration(modelKeyOverride?: string) {
    if (!hasStoryboardProductRef(project)) {
      await onAlert({
        title: "缺少产品图",
        message: "生成模特参考图前须先上传产品图（必填）。",
        variant: "error",
      });
      return;
    }
    if (references.some((r) => r.role === "character")) {
      toast({
        title: "已有模特图",
        message: "左侧素材区已存在模特参考图，可直接生成分镜图。",
      });
      return;
    }
    const modelKey = modelKeyOverride?.trim() || "";
    if (!modelKey) {
      openImagePicker(undefined, undefined, "character");
      return;
    }
    beginFashionCharGenWatch();
    try {
      const { sheet: nextSheet, references: nextRefs } = await generateStoryboardSheetImage(
        project.id,
        {
          modelKey,
          aspectRatio,
          imageSize: resolvePanelImageGenSize(modelKey),
          autoGenCharacter: true,
          characterOnly: true,
        },
      );
      onProjectChange({
        ...project,
        sheet: nextSheet,
        references: nextRefs ?? project.references,
      });
      toast({
        title: "模特参考图已生成",
        message: "已写入左侧素材区「自动生成模特」，可继续生成分镜图。",
        variant: "success",
      });
    } catch (e) {
      await onAlert({
        title: "模特图生成失败",
        message: e instanceof Error ? e.message : "AI 生成模特参考图失败",
        variant: "error",
      });
    } finally {
      endFashionCharGenWatch();
    }
  }

  async function handleFashionCharacterModeChange(mode: FashionCharacterRefMode) {
    fashionResolvedCharModeRef.current = mode;
    try {
      await persistFashionProduceWorkflow({
        fashionCharacterMode: mode,
        ...(mode === "ai" || references.some((r) => r.role === "character")
          ? { fashionProduceSetupPending: false }
          : {}),
      });
      if (mode === "upload") {
        onUploadRoleChange?.("character");
        return;
      }
      if (references.some((r) => r.role === "character")) {
        toast({
          title: "已有模特图",
          message: "左侧素材区已存在模特参考图，可直接生成分镜图。",
        });
        return;
      }
      openImagePicker(undefined, undefined, "character");
    } catch (e) {
      await onAlert({
        title: "设置失败",
        message: e instanceof Error ? e.message : "无法保存模特参考方式",
        variant: "error",
      });
    }
  }

  function handleFashionGenerateSelected(indexes: number[]) {
    if (indexes.length === 0) return;
    beginFashionImageGeneration({ batchIndexes: indexes });
  }

  function handleFashionGenerateAll() {
    beginFashionImageGeneration({});
  }

  const fashionDeliverableResolved = resolveProVerticalDeliverable(project);
  const fashionDirectVideoProduce =
    isProVerticalProject(project) && isDirectVideoProduceReady(project);
  const fashionProjectKeywords = buildFashionProjectKeywords(fashionDeliverableResolved);
  const fashionCharMode = fashionCharacterMode(project);
  const fashionHasCharRef = references.some((r) => r.role === "character");
  const fashionSetupReady = isFashionProduceSetupReady(project);
  const fashionAllPanelImages = hasAllPanelImages(project);

  useEffect(() => {
    if (!isProVerticalProject(project)) return;
    if (!isDirectVideoProduceReady(project)) return;
    if (!fashionSheetNeedsScriptResync(project)) return;
    if (fashionSheetResyncRef.current || fashionSheetSyncing) return;
    fashionSheetResyncRef.current = true;
    void (async () => {
      try {
        const updated = await syncStoryboardSheet(project.id);
        onProjectChange(updated);
      } catch {
        fashionSheetResyncRef.current = false;
      }
    })();
  }, [project.id, project.sheet, project.meta, fashionSheetSyncing, onProjectChange]);

  const fashionProduceWorkspaceFallback =
    isDirectVideoProduceReady(project) && !project.sheet ? (
      <div className="space-y-3">
        <p className="text-sm text-[var(--ecom-subtle)]">
          正在将定稿分镜同步为故事版整页版式…若长时间无内容，请点下方按钮重试。
        </p>
        <EcomIconButton
          label={fashionSheetSyncing ? "同步中…" : "重新同步故事版"}
          icon={RefreshCw}
          busy={fashionSheetSyncing}
          disabled={fashionSheetSyncing}
          onClick={() => void handleRetryFashionSheetSync()}
        />
      </div>
    ) : undefined;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--ecom-workspace-bg)]">
      <div className="ecom-scrollbar-overlay h-full min-h-0 w-full overflow-x-hidden overflow-y-auto overscroll-y-contain [overflow-anchor:none]">
        <header className="sticky top-0 z-30 border-b border-[var(--ecom-divider)] bg-[var(--ecom-cream)] px-5 py-3 shadow-[0_1px_0_0_rgba(0,0,0,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <EcomWorkspaceTitleHeading
              guideModuleId="storyboard-micro-drama"
              title={resolveStoryboardPageTitle(project)}
            >
              <p className="text-[11px] text-[var(--ecom-muted)]">
                带货短视频分镜 · {durationSec}秒 · {aspectRatio}
                {project.sheet?.panels.length
                  ? ` · ${project.sheet.panels.length} 镜`
                  : ""}
                {" · 成图自动入库「我的资产 · 电商口播故事版」"}
              </p>
            </EcomWorkspaceTitleHeading>
            <EcomIconToolbar>
              <EcomIconToolbarGroup label="项目">
                {onNewProject ? (
                  <EcomIconButton
                    label="新建项目"
                    icon={Plus}
                    disabled={refBusy || Boolean(streaming)}
                    onClick={() => void onNewProject()}
                  />
                ) : null}
                {loadProjectList && onOpenProject ? (
                  <EcomProjectListButton
                    disabled={refBusy || Boolean(streaming)}
                    currentProjectId={project.id}
                    loadProjects={loadProjectList}
                    onSelectProject={onOpenProject}
                    title="电商口播故事版 · 项目列表"
                    emptyHint="还没有保存过的电商口播故事版项目。"
                  />
                ) : null}
              </EcomIconToolbarGroup>
              <EcomIconToolbarGroup label="工作流">
                <EcomIconButton
                  label="保存工作流"
                  icon={Save}
                  busy={saveWorkflowBusy}
                  disabled={!canSaveWorkflow || saveWorkflowBusy || Boolean(streaming)}
                  onClick={() => setSaveDialogOpen(true)}
                />
              </EcomIconToolbarGroup>
              <EcomIconToolbarGroup label="资产">
                <EcomIconButton
                  label="我的资产"
                  icon={Images}
                  onClick={() => router.push("/library")}
                />
              </EcomIconToolbarGroup>
              {onOpenSettings ? (
                <EcomIconToolbarGroup label="设置">
                  <EcomIconButton
                    label="影片参数"
                    icon={Settings2}
                    onClick={() => onOpenSettings()}
                  />
                </EcomIconToolbarGroup>
              ) : null}
              <EcomIconToolbarGroup label="交付">
                <EcomIconButton
                  label={exportBusy ? "打包中…" : "导出交付包"}
                  icon={Download}
                  busy={exportBusy}
                  disabled={!canExport || exportBusy || Boolean(streaming)}
                  onClick={() => void handleExportZip()}
                />
              </EcomIconToolbarGroup>
              {onShareWorkflow ? (
                <EcomIconToolbarGroup label="分享">
                  <EcomShareIconButton onClick={onShareWorkflow} />
                </EcomIconToolbarGroup>
              ) : null}
            </EcomIconToolbar>
          </div>
        </header>

        <section className="border-b border-[var(--ecom-divider)] px-5 py-4">
          <StoryboardRefUploader
            references={references}
            onUpload={onRefUpload}
            onRemove={onRefRemove}
            onAttachAssets={(assetIds, role) => Promise.resolve(onAttachAssets(assetIds, role))}
            onAttachModelFromLibrary={
              onAttachModelFromLibrary
                ? (entry) => Promise.resolve(onAttachModelFromLibrary(entry))
                : undefined
            }
            onGenerateRef={
              onGenerateRef
                ? (role, opts) => Promise.resolve(onGenerateRef(role, opts))
                : undefined
            }
            imageModels={imageModels}
            imageModelKey={settings.imageModelKey}
            onRetryLoadModels={onRetryLoadImageModels}
            genBusyRole={refGenBusyRole}
            busy={refBusy}
            uploadingRole={uploadingRole}
            uploadProgress={uploadProgress}
            activeRole={uploadRole}
            onActiveRoleChange={onUploadRoleChange}
            characterTitle="模特图"
          />
        </section>

      <StoryboardTaskStatus
        className="mx-6 mb-2"
        active={inlineFullVideoBusy}
        title="整图成片生成中"
        surface="content"
        detail={`Gateway 视频任务进行中，通常需 3–8 分钟。${videoTaskStartedAt ? `已等待 ${formatTaskElapsed(videoTaskStartedAt)}` : ""}${videoPollCount > 0 ? ` · 轮询 ${videoPollCount} 次` : ""}。请勿重复提交。`}
      />
      <StoryboardTaskStatus
        className="mx-6 mb-2"
        active={Boolean(refGenBusyRole)}
        surface="content"
        title={
          refGenBusyRole === "scene" ? "AI 场景参考图生成中" : "AI 模特参考图生成中"
        }
        detail="Gateway 图像任务进行中，完成后写入左侧素材区。"
      />
      <StoryboardTaskStatus
        className="mx-6 mb-2"
        active={fashionCharGenBusy}
        surface="content"
        title="AI 模特参考图生成中"
        detail="Gateway 图像任务进行中，完成后写入左侧素材区；可关闭模型弹层。"
      />
      <StoryboardTaskStatus
        className="mx-6 mb-2"
        active={Boolean(imgBusy || activeImageGenPanels.size > 0)}
        surface="content"
        title={
          imgBusy
            ? "分镜图生成中"
            : activeImageGenPanels.size > 0
              ? `镜头 ${[...activeImageGenPanels].sort((a, b) => a - b).join("、")} 分镜图生成中`
              : "分镜图生成中"
        }
        detail="图像任务进行中，可关闭弹层，进度显示于此与对应卡片；其它镜头可并行提交。"
      />
      <StoryboardTaskStatus
        className="mx-6 mb-2"
        active={!fashionDirectVideoProduce && activePanelVideoPanels.size > 0}
        surface="content"
        title={
          activePanelVideoPanels.size === 1
            ? `镜头 ${[...activePanelVideoPanels][0]} 单镜视频生成中`
            : `镜头 ${[...activePanelVideoPanels].sort((a, b) => a - b).join("、")} 单镜视频生成中`
        }
        detail="Gateway 视频任务进行中，通常每镜 3–8 分钟。进度显示于下方「单镜视频」区；可关闭模型弹层。"
      />
      <StoryboardTaskStatus
        className="mx-6 mb-2"
        active={!fashionDirectVideoProduce && mergeBusy}
        surface="content"
        title="合并分镜视频中"
        detail="云端合成各镜头视频（含转场），通常需 1–5 分钟…"
      />

      <div className="ecom-scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-[var(--ecom-workspace-bg)] p-4 sm:p-6">
        {streaming ? (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-[var(--ecom-primary)]/10 px-4 py-3 text-sm text-[var(--ecom-primary)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            助手正在流式输出，完成后将同步显示结构化结果…
          </div>
        ) : null}

        {isProVerticalProject(project) ? (
          <FashionStepResults
            project={project}
            sellpointsSaving={fashionSellpointsSaving}
            onSaveSellpoints={handleSaveFashionSellpoints}
            panelsSaving={fashionPanelsSaving}
            onSavePanels={handleSaveFashionPanels}
            produceWorkspace={
              isDirectVideoProduceReady(project) &&
              project.sheet ? (
                <FashionStoryboardSheetWorkspace
                  sheet={project.sheet}
                  references={references}
                  productName={fashionDeliverableResolved?.productName}
                  productHighlight={project.sheet.overview.productHighlight}
                  projectKeywords={fashionProjectKeywords}
                  activeImageGenPanels={activeImageGenPanels}
                  imgBusy={imgBusy}
                  charGenBusy={fashionCharGenBusy}
                  videoSubmitBusy={fullVideoTaskActive}
                  characterMode={fashionCharMode}
                  hasCharacterRef={fashionHasCharRef}
                  setupReady={fashionSetupReady}
                  allPanelsHaveImages={fashionAllPanelImages}
                  onCharacterModeChange={(mode) => void handleFashionCharacterModeChange(mode)}
                  onGeneratePanel={(panelIndex) =>
                    beginFashionImageGeneration({ panelIndex })
                  }
                  onGenerateSelected={handleFashionGenerateSelected}
                  onGenerateAll={handleFashionGenerateAll}
                  onClearPanelImages={() => void handleFashionClearPanelImages()}
                  onSubmitStoryboardVideo={handleFashionSubmitStoryboardVideo}
                  onResyncSheet={() => void handleRetryFashionSheetSync()}
                  resyncBusy={fashionSheetSyncing}
                  onOpenSheetPreview={openFullSheetPreview}
                  onPreviewImage={openSheetPanelImagePreview}
                  onPreviewPanelPrompt={openPanelPromptPreview}
                  sheetHeading={`${getProVerticalConfig(getProjectVertical(project) ?? "fashion_apparel")?.label ?? "专业版"}分镜故事版`}
                  panelAspectRatio={aspectRatio}
                />
              ) : (
                fashionProduceWorkspaceFallback
              )
            }
            imagesSlot={
              project.sheet &&
              resolveProVerticalDeliverable(project)?.outputMode === "script_compose"
                ? panelMediaStrip
                : undefined
            }
            videoSlot={
              fashionDirectVideoProduce && project.sheet ? (
                <StoryboardDeliverableSection
                  durationSec={durationSec}
                  panelVideoCount={panelVideoCount}
                  videoAspectRatio={videoAspectRatio}
                  panelAspectRatio={aspectRatio}
                  sheetPngUrl={project.sheetPngUrl}
                  sheet={project.sheet}
                  references={references}
                  productName={deliverable?.productName}
                  productHighlight={project.sheet?.overview.productHighlight}
                  projectKeywords={pickProjectKeywords()}
                  videoUrl={resolvedVideoUrl}
                  hasSheetImages={hasSheetImages}
                  canMergePanels={false}
                  fullSheetOnly
                  vidBusy={fullVideoTaskActive}
                  imageGenBusy={imgBusy}
                  sheetPngBusy={sheetPngBusy}
                  mergeBusy={mergeBusy}
                  mergeBurnIn={mergeBurnIn}
                  mergeSubtitleStyle={mergeSubtitleStyle}
                  onMergeBurnInChange={setMergeBurnIn}
                  onMergeSubtitleStyleChange={setMergeSubtitleStyle}
                  snapshotBusy={snapshotBusy}
                  hasDeliverableSnapshot={Boolean(deliverableSnapshot)}
                  onGenerateFullVideo={() => openVideoPicker({ fullSheet: true })}
                  onOpenDeliverableReview={() => setDeliverableReviewOpen(true)}
                  onSaveSnapshot={() => void handleSaveDeliverableSnapshot()}
                  onOpenImagePicker={() => openImagePicker()}
                  onOpenSheetPreview={openFullSheetPreview}
                  onReloadProject={handleReloadProject}
                  onMergePanelVideos={() => void handleMergePanelVideos()}
                  onPreviewVideo={onPreviewVideo}
                />
              ) : undefined
            }
          />
        ) : (
        <StoryboardStepResults
          project={project}
          references={references}
          onPreviewImage={openSheetPanelImagePreview}
          onEditScriptPanel={
            project.sheet ? (panelIndex) => setEditPanelIndex(panelIndex) : undefined
          }
          imagesSlot={panelMediaStrip}
          videoSlot={
            canShowGenerate ? (
              <StoryboardDeliverableSection
                durationSec={durationSec}
                panelVideoCount={panelVideoCount}
                videoAspectRatio={videoAspectRatio}
                panelAspectRatio={aspectRatio}
                sheetPngUrl={project.sheetPngUrl}
                sheet={project.sheet}
                references={references}
                productName={deliverable?.productName}
                productHighlight={
                  project.sheet?.overview.productHighlight ??
                  (typeof deliverable?.params?.卖点 === "string"
                    ? deliverable.params.卖点
                    : typeof deliverable?.params?.["核心卖点"] === "string"
                      ? deliverable.params["核心卖点"]
                      : undefined)
                }
                projectKeywords={pickProjectKeywords()}
                videoUrl={resolvedVideoUrl}
                hasSheetImages={hasSheetImages}
                canMergePanels={canMergePanels}
                vidBusy={fullVideoTaskActive}
                imageGenBusy={imgBusy}
                sheetPngBusy={sheetPngBusy}
                mergeBusy={mergeBusy}
                mergeBurnIn={mergeBurnIn}
                mergeSubtitleStyle={mergeSubtitleStyle}
                onMergeBurnInChange={setMergeBurnIn}
                onMergeSubtitleStyleChange={setMergeSubtitleStyle}
                snapshotBusy={snapshotBusy}
                hasDeliverableSnapshot={Boolean(deliverableSnapshot)}
                onGenerateFullVideo={() => openVideoPicker({ fullSheet: true })}
                onOpenDeliverableReview={() => setDeliverableReviewOpen(true)}
                onSaveSnapshot={() => void handleSaveDeliverableSnapshot()}
                onOpenImagePicker={() => openImagePicker()}
                onOpenSheetPreview={openFullSheetPreview}
                onReloadProject={handleReloadProject}
                onMergePanelVideos={() => void handleMergePanelVideos()}
                onPreviewVideo={onPreviewVideo}
              />
            ) : undefined
          }
        />
        )}
      </div>
      </div>

      <StoryboardModelPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        nativeOverlay
        mode={pickerMode}
        models={pickerMode === "image" ? imageModels : videoModels}
        value={pickerMode === "image" ? imageModel : videoModel}
        panelIndex={pendingPanelIndex}
        videoTarget={pendingVideoTarget}
        previewCount={pickerPreviewCount}
        aspectRatio={pickerMode === "video" ? videoAspectRatio : aspectRatio}
        onAspectRatioChange={(v) => {
          if (pickerMode === "video") onVideoAspectChange?.(v);
          else if (v === "16:9" || v === "9:16") {
            onAspectChange(v);
            onImageSizeChange?.(defaultImageSizeForModel(imageModel, v));
          }
        }}
        imageSize={imageSize}
        onImageSizeChange={onImageSizeChange}
        durationSec={durationSec}
        onDurationChange={onDurationChange}
        videoResolution={videoResolution}
        onVideoResolutionChange={onVideoResolutionChange}
        panelDurationSec={panelDurationSec}
        onPanelDurationChange={setPanelDurationSec}
        videoR2vRatio={videoR2vRatio}
        onVideoR2vRatioChange={(v) => {
          onVideoR2vRatioChange?.(v);
          const ar = aspectRatioFromR2vRatio(v);
          if (ar) onAspectChange(ar);
        }}
        videoSeed={videoSeed}
        onVideoSeedChange={onVideoSeedChange}
        videoPromptExtend={videoPromptExtend}
        onVideoPromptExtendChange={onVideoPromptExtendChange}
        videoGenerateAudio={videoGenerateAudio}
        onVideoGenerateAudioChange={onVideoGenerateAudioChange}
        onChange={(key) => {
          if (pickerMode === "image") onImageModelChange?.(key);
          else onVideoModelChange?.(key);
        }}
        confirming={
          pickerMode === "image"
            ? fashionCharGenBusy ||
              imgBusy ||
              (pendingPanelIndex != null && activeImageGenPanels.has(pendingPanelIndex))
            : pendingVideoTarget === "fullSheet"
              ? inlineFullVideoBusy
              : pendingPanelIndex != null && panelVidBusyPanels.includes(pendingPanelIndex)
        }
        onConfirm={(modelKey) => {
          const panelIdx = pendingPanelIndex;
          const mode = pickerMode;
          const videoTarget = pendingVideoTarget;
          const batch = pendingBatchPanelsRef.current;
          const batchVideo = pendingBatchVideoPanelsRef.current;
          pendingBatchPanelsRef.current = null;
          pendingBatchVideoPanelsRef.current = null;
          const intent = fashionImagePickerIntentRef.current;
          fashionImagePickerIntentRef.current = "generate";
          if (mode === "image") onImageModelChange?.(modelKey);
          else onVideoModelChange?.(modelKey);

          const stagedImageWatch =
            mode === "image" && intent !== "character"
              ? resolvePanelImageGenWatchTargets({
                  panelIndex: panelIdx,
                  batchIndexes: batch,
                  sheetPanelIndexes: project.sheet?.panels.map((p) => p.index),
                })
              : [];
          const stagedImageGen =
            stagedImageWatch.length > 0
              ? {
                  indexes: stagedImageWatch,
                  fullSheet: isFullSheetPanelImageGenWatch(
                    stagedImageWatch,
                    project.sheet?.panels.length ?? 0,
                  ),
                }
              : null;
          if (stagedImageGen) {
            clearPanelImageStripSelection();
            beginPanelImageGenWatch(stagedImageGen.indexes, {
              fullSheet: stagedImageGen.fullSheet,
            });
          }

          setPickerOpen(false);
          setPendingPanelIndex(null);
          void (async () => {
            try {
              if (
                mode === "image" &&
                isProVerticalProject(project) &&
                isDirectVideoProduceReady(project)
              ) {
                await persistFashionProduceWorkflow({
                  fashionImageModelKey: modelKey,
                  ...(fashionCharacterMode(project)
                    ? { fashionProduceSetupPending: false }
                    : {}),
                });
              }
              if (mode === "image" && intent === "character") {
                await runFashionCharacterGeneration(modelKey);
                return;
              }
              if (mode === "image") {
                const fashionCharMode =
                  fashionResolvedCharModeRef.current ?? fashionCharacterMode(project);
                if (batch && batch.length > 0) {
                  await handleGenerateImagesBatch(batch, modelKey, fashionCharMode ?? undefined, {
                    deferBusyBegin: Boolean(stagedImageGen),
                  });
                } else {
                  await handleGenerateImage(
                    panelIdx ?? undefined,
                    modelKey,
                    fashionCharMode ?? undefined,
                    { deferBusy: Boolean(stagedImageGen) },
                  );
                }
              } else if (mode === "video" && videoTarget === "fullSheet") {
                await handleGenerateFullVideo(modelKey);
              } else if (batchVideo && batchVideo.length > 0) {
                syncPanelVideoFlight(batchVideo, true);
                setPanelVidBusyPanels((prev) =>
                  [...new Set([...prev, ...batchVideo])].sort((a, b) => a - b),
                );
                await handleGeneratePanelVideosBatch(batchVideo, modelKey);
              } else if (panelIdx != null) {
                syncPanelVideoFlight([panelIdx], true);
                setPanelVidBusyPanels((prev) =>
                  prev.includes(panelIdx) ? prev : [...prev, panelIdx],
                );
                await handleGeneratePanelVideo(panelIdx, { modelKeyOverride: modelKey });
              } else {
                await handleGenerateFullVideo(modelKey);
              }
            } catch (e) {
              if (stagedImageGen) {
                endPanelImageGenWatch(stagedImageGen.indexes);
              }
              await onAlert({
                title: mode === "video" ? "视频提交失败" : "生成失败",
                message:
                  e instanceof Error
                    ? e.message
                    : mode === "video"
                      ? "视频任务提交失败"
                      : "分镜图生成失败",
                variant: "error",
              });
            }
          })();
        }}
      />

      <FashionCharacterRefChoiceDialog
        open={fashionCharChoiceOpen}
        onOpenChange={(open) => {
          if (!open) closeFashionCharChoiceDialog();
        }}
        onChoose={(choice) => void handleFashionCharChoice(choice)}
      />

      {deliverableSnapshot ? (
        <StoryboardDeliverableReviewDialog
          open={deliverableReviewOpen}
          onOpenChange={setDeliverableReviewOpen}
          snapshot={deliverableSnapshot}
          onPreviewVideo={onPreviewVideo}
        />
      ) : null}

      {project.sheet ? (
        <StoryboardSheetPreviewDialog
          open={sheetPreviewOpen}
          onOpenChange={setSheetPreviewOpen}
          sheet={project.sheet}
          references={references}
          productName={deliverable?.productName}
          productHighlight={
            project.sheet.overview.productHighlight ??
            (typeof deliverable?.params?.卖点 === "string"
              ? deliverable.params.卖点
              : undefined)
          }
          projectKeywords={
            isProVerticalProject(project) &&
            isDirectVideoProduceReady(project)
              ? buildFashionProjectKeywords(resolveProVerticalDeliverable(project))
              : pickProjectKeywords()
          }
          sheetHeading={
            isProVerticalProject(project)
              ? `${getProVerticalConfig(getProjectVertical(project) ?? "fashion_apparel")?.label ?? "专业版"}分镜故事版`
              : undefined
          }
          sheetPngUrl={project.sheetPngUrl}
          panelAspectRatio={aspectRatio}
        />
      ) : null}

      <EcomImagePreviewHost
        preview={imagePreview}
        galleryItems={deliverableImageGalleryItems}
        onClose={closeImagePreview}
        nativeOverlay
      />

      <StoryboardPanelPromptEditDialog
        open={promptEditPanelIndex != null}
        onOpenChange={(open) => {
          if (!open) setPromptEditPanelIndex(null);
        }}
        panel={
          promptEditPanelIndex != null && project.sheet
            ? project.sheet.panels.find((p) => p.index === promptEditPanelIndex) ?? null
            : null
        }
        references={references}
        globalSceneAnchor={
          isProVerticalProject(project)
            ? resolveProVerticalDeliverable(project)?.dimensions?.customScene?.trim()
            : undefined
        }
        onSave={handlePanelSave}
        onSaveAndRegenerateImage={handlePromptSaveAndRegenerateImage}
        onSaveAndRegenerateVideo={handlePromptSaveAndRegenerateVideo}
        saving={savingPanel}
        canRegenerateVideo={Boolean(
          promptEditPanelIndex != null &&
            project.sheet?.panels.find((p) => p.index === promptEditPanelIndex)?.imageUrl?.trim(),
        )}
      />

      <StoryboardPanelEditDialog
        open={editPanelIndex != null}
        onOpenChange={(open) => {
          if (!open) setEditPanelIndex(null);
        }}
        panel={
          editPanelIndex != null && project.sheet
            ? project.sheet.panels.find((p) => p.index === editPanelIndex) ?? null
            : null
        }
        onSave={handlePanelSave}
        saving={savingPanel}
      />

      <StoryboardSaveDialog
        open={saveDialogOpen}
        onOpenChange={setSaveDialogOpen}
        defaultProjectName={defaultSaveProjectName}
        busy={saveWorkflowBusy}
        onConfirm={handleSaveWorkflow}
      />
    </div>
  );
}
