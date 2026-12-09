"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Images, Plus, Save } from "lucide-react";

import { EcomProjectListButton } from "@/components/layout/ecom-project-list-button";
import { EcomDeliverableVideoPreview } from "@/components/media/ecom-deliverable-video-preview";
import { EcomVideoSlot } from "@/components/media/ecom-video-slot";
import { ECOM_WORKSPACE_RESULT_GRID_CLASS } from "@/lib/ecom-workspace-result-grid";
import { ProductDesignPromptMentionTextarea } from "@/components/product-design/product-design-prompt-mention-textarea";
import { SeedVideoComposeDialog } from "@/components/seed-video/seed-video-compose-dialog";
import { SeedVideoRenderProgressPanel } from "@/components/seed-video/seed-video-render-progress-panel";
import { SeedVideoSaveDialog } from "@/components/seed-video/seed-video-save-dialog";
import { StoryboardModelPickerDialog } from "@/components/storyboard/storyboard-model-picker-dialog";
import { SeedVideoProductionStrategyDialog } from "@/components/seed-video/seed-video-production-strategy-dialog";
import type { SeedVideoProductionStrategy } from "@/components/seed-video/seed-video-production-strategy-dialog";
import { SeedVideoRefUploader } from "@/components/seed-video/seed-video-ref-uploader";
import { SeedVideoShotTable } from "@/components/seed-video/seed-video-shot-table";
import { SeedVideoStoryboardDraftEditor } from "@/components/seed-video/seed-video-storyboard-draft-editor";
import { EcomIconButton, EcomShareIconButton } from "@/components/ui/ecom-icon-button";
import { EcomWorkspaceTitleHeading } from "@/components/layout/ecom-workspace-title-heading";
import { EcomIconToolbar, EcomIconToolbarGroup } from "@/components/ui/ecom-icon-toolbar";
import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";
import { useDialogs } from "@/components/dialogs/dialog-provider";
import {
  generateSeedVideoDirect,
  generateSeedVideoShot,
  generateSeedVideoTts,
  getSeedVideoProject,
  resumeSeedVideoPendingShots,
  pollSeedVideoDirect,
  pollSeedVideoMediaRenderJob,
  renderSeedVideo,
  saveSeedVideoDeliverableSnapshot,
  downloadSeedVideoExportZip,
  updateSeedVideoProject,
} from "@/lib/ecom-seed-video-api";
import type { EcomProjectListItem } from "@/lib/ecom-project-list-types";
import { resolveSeedVideoDirectVideos } from "@/lib/seed-video-direct-videos";
import { buildSeedVideoMentionRefs } from "@/lib/seed-video-mention-refs";
import {
  getSeedVideoSkillDefinition,
  resolveSeedVideoSkillKey,
} from "@/lib/seed-video-skills";
import { pickBoundStoryboardModelKey } from "@/lib/storyboard-model-pick";
import { buildSeedVideoDirectPlanFromShots } from "@/lib/seed-video-direct-plan";
import { resolveSeedVideoTargetDurationSec } from "@/lib/seed-video-duration";
import { mergeSeedVideoShots } from "@/lib/seed-video-shot-merge";
import {
  appendSeedVideoRenderStepLog,
  resolveSeedVideoRenderPhase,
  type SeedVideoRenderProgressState,
} from "@/lib/seed-video-render-progress";
import { buildSeedVideoComposeProfile } from "@/lib/seed-video-render-profile";
import { DEFAULT_SUBTITLE_STYLE, type SubtitleBurnInStyle } from "@private/media-render-subtitle-style";
import {
  isShotVideoPending,
} from "@/lib/seed-video-pending-shots";
import {
  mergeOptimisticGeneratingShots,
  buildActiveGeneratingIndices,
  seedVideoShotsHaveVoiceover,
  addGeneratingShot,
  removeGeneratingShot,
  listEffectivePendingShotIndices,
  clearGeneratingShotsWithVideo,
} from "@/lib/seed-video-generating-shots";
import {
  batchComposeButtonLabel,
  batchTtsButtonLabel,
  listSelectedComposeShotIndices,
  listSelectedTtsShotIndices,
} from "@/lib/seed-video-tts-selection";
import {
  filterVideoModelsForMode,
  hasSeedVideoDirectPlanReady,
  isDirectMode,
  resolveSeedVideoVideoModelKey,
} from "@/lib/seed-video-workflow";
import {
  hasSeedVideoProductionContent,
  resolveSeedVideoMiddleWorkspaceContent,
  resolveSeedVideoProductionShots,
  type SeedVideoStoryboardDraftRow,
} from "@/lib/seed-video-storyboard-parse";
import {
  SEED_VIDEO_DIRECT_MAX_DURATION_SEC,
  type SeedVideoPlan,
  type SeedVideoProject,
  type SeedVideoShot,
} from "@/lib/seed-video-types";
import type { StoryboardGatewayModel } from "@/lib/storyboard-types";
import {
  type StoryboardVideoResolution,
} from "@/lib/storyboard-gen-params";
import { videoModelSupportsGenerateAudio } from "@/lib/storyboard-video-params";

const DIRECT_POLL_MS = 4000;
const DIRECT_POLL_MAX = 180;
const RENDER_POLL_MS = 3000;
const RENDER_POLL_MAX = 120;
const SHOT_POLL_MS = 4000;

type PendingDirectVideoMeta = {
  taskId?: string;
  startedAt?: string;
};

function readPendingDirectVideo(meta: SeedVideoProject["meta"]): PendingDirectVideoMeta | null {
  const raw = meta?.pendingDirectVideo as PendingDirectVideoMeta | undefined;
  if (!raw?.taskId?.trim()) return null;
  return raw;
}

type Props = {
  project: SeedVideoProject;
  videoModels: StoryboardGatewayModel[];
  videoModelKey: string;
  onVideoModelChange: (key: string) => void;
  onProjectChange: () => void | Promise<void>;
  onPreviewVideo: (src: string, title?: string) => void;
  onAlert: (opts: { title: string; message: string; variant?: "error" }) => Promise<void>;
  onUploadRef: (file: File) => Promise<void>;
  onRemoveRef?: (id: string) => void | Promise<void>;
  onAttachRefs?: (assetIds: string[]) => Promise<void>;
  refBusy?: boolean;
  planningPrompt: string;
  onPlanningPromptChange: (value: string) => void;
  onStartPlanning: () => void;
  onNewProject?: () => void | Promise<void>;
  skillLabel?: string;
  loadProjectList?: () => Promise<EcomProjectListItem[]>;
  onOpenProject?: (id: string) => void | Promise<void>;
  streaming?: boolean;
  storyboardDraft?: SeedVideoStoryboardDraftRow[];
  editingStoryboard?: boolean;
  onSaveStoryboardDraft?: (rows: SeedVideoStoryboardDraftRow[]) => void | Promise<void>;
  onProceedFromStoryboardEdit?: (rows: SeedVideoStoryboardDraftRow[]) => void;
  openProductionAfterSyncToken?: number;
  onShareWorkflow?: () => void;
};

export function SeedVideoContentPanel({
  project,
  videoModels,
  videoModelKey,
  onVideoModelChange,
  onProjectChange,
  onPreviewVideo,
  onAlert,
  onUploadRef,
  onRemoveRef,
  onAttachRefs,
  refBusy,
  planningPrompt,
  onPlanningPromptChange,
  onStartPlanning,
  onNewProject,
  skillLabel,
  loadProjectList,
  onOpenProject,
  streaming,
  storyboardDraft = [],
  editingStoryboard = false,
  onSaveStoryboardDraft,
  onProceedFromStoryboardEdit,
  openProductionAfterSyncToken = 0,
  onShareWorkflow,
}: Props) {
  const router = useRouter();
  const { toast } = useDialogs();
  const workspace = useMemo(
    () => resolveSeedVideoMiddleWorkspaceContent(project),
    [project],
  );
  const directMode = isDirectMode(project);
  const direct = directMode;
  const resolvedShots = useMemo(
    () => resolveSeedVideoProductionShots(project),
    [project],
  );
  const directPlan = project.plan?.directVideo;
  const projectTargetDurationSec = useMemo(
    () =>
      resolveSeedVideoTargetDurationSec({
        texts:
          typeof project.meta?.planningPrompt === "string"
            ? [project.meta.planningPrompt]
            : [],
        planDurationSec: directPlan?.durationSec,
        settingsTargetDurationSec: project.settings.targetDurationSec,
      }),
    [directPlan?.durationSec, project.meta?.planningPrompt, project.settings.targetDurationSec],
  );
  const needsConfirmPreview = workspace.needsConfirm && Boolean(workspace.mode);
  const [localRenderedFinalUrl, setLocalRenderedFinalUrl] = useState<string | null>(null);
  const finalUrl =
    localRenderedFinalUrl?.trim() ||
    project.plan?.render?.finalVideoUrl?.trim() ||
    project.videoOssUrl?.trim() ||
    directPlan?.videoUrl?.trim() ||
    null;

  useEffect(() => {
    setLocalRenderedFinalUrl(null);
  }, [project.id]);

  useEffect(() => {
    const fromPlan = project.plan?.render?.finalVideoUrl?.trim();
    if (fromPlan) setLocalRenderedFinalUrl(fromPlan);
  }, [project.plan?.render?.finalVideoUrl]);

  const filteredModels = useMemo(() => {
    const keys = filterVideoModelsForMode(
      videoModels.map((m) => m.modelKey),
      direct,
    );
    return videoModels.filter((m) => keys.includes(m.modelKey));
  }, [videoModels, direct]);

  const videoModelKeyRef = useRef(videoModelKey);
  videoModelKeyRef.current = videoModelKey;
  const prevDirectRef = useRef(direct);

  useEffect(() => {
    if (filteredModels.length === 0) return;
    if (prevDirectRef.current === direct) return;
    prevDirectRef.current = direct;
    const next = resolveSeedVideoVideoModelKey(
      filteredModels,
      videoModelKeyRef.current,
      direct,
    );
    if (next !== videoModelKeyRef.current) onVideoModelChange(next);
  }, [direct, filteredModels, onVideoModelChange]);

  const [localShots, setLocalShots] = useState<SeedVideoShot[]>(() =>
    resolvedShots.length > 0
      ? resolvedShots
      : workspace.mode === "fine"
        ? workspace.shots
        : [],
  );

  useEffect(() => {
    if (resolvedShots.length >= 2) {
      setLocalShots((prev) => mergeSeedVideoShots(prev, resolvedShots));
      return;
    }
    if (resolvedShots.length > 0) {
      setLocalShots(resolvedShots);
      return;
    }
    if (workspace.mode === "fine" && workspace.shots.length > 0) {
      setLocalShots((prev) => mergeSeedVideoShots(prev, workspace.shots));
      return;
    }
    if (resolvedShots.length === 0 && workspace.mode !== "fine") {
      setLocalShots([]);
    }
  }, [project.id, resolvedShots, workspace.mode, workspace.shots]);

  const effectiveDirectPlan = useMemo(() => {
    if (directPlan?.globalPrompt?.trim()) return directPlan;
    if (workspace.mode === "direct" && workspace.directPlan) return workspace.directPlan;
    const shots =
      localShots.length >= 1
        ? localShots
        : resolvedShots.length >= 1
          ? resolvedShots
          : workspace.shots;
    return buildSeedVideoDirectPlanFromShots(shots, {
      settings: project.settings,
      stylePack: project.plan?.stylePack,
      existing: directPlan ?? undefined,
    });
  }, [
    directPlan,
    workspace.mode,
    workspace.directPlan,
    workspace.shots,
    localShots,
    resolvedShots,
    project.settings,
    project.plan?.stylePack,
  ]);

  const [localStoryboardDraft, setLocalStoryboardDraft] =
    useState<SeedVideoStoryboardDraftRow[]>(storyboardDraft);
  const [storyboardDraftBusy, setStoryboardDraftBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [strategyDialogOpen, setStrategyDialogOpen] = useState(false);
  const [productionStrategy, setProductionStrategy] = useState<SeedVideoProductionStrategy | null>(
    null,
  );
  const [pickerPanelIndex, setPickerPanelIndex] = useState<number | null>(null);
  const [pickerTarget, setPickerTarget] = useState<"panel" | "fullSheet">("fullSheet");
  const [pickerGenerateAllParallel, setPickerGenerateAllParallel] = useState(false);
  const [pickerSelectedShotIndices, setPickerSelectedShotIndices] = useState<number[]>([]);
  const [selectedShotIndices, setSelectedShotIndices] = useState<Set<number>>(() => new Set());
  const [generatingShots, setGeneratingShots] = useState<Set<number>>(
    () =>
      new Set(listEffectivePendingShotIndices(project.meta, project.plan?.shots)),
  );
  const [syncedProjectMeta, setSyncedProjectMeta] = useState<SeedVideoProject["meta"]>(
    project.meta,
  );
  const [batchShotBusy, setBatchShotBusy] = useState(false);
  const [ttsBusy, setTtsBusy] = useState(false);
  const [renderBusy, setRenderBusy] = useState(false);
  const [renderProgress, setRenderProgress] = useState<SeedVideoRenderProgressState | null>(
    null,
  );
  const [composeDialogOpen, setComposeDialogOpen] = useState(false);
  const [pendingComposeIndices, setPendingComposeIndices] = useState<number[] | null>(null);
  const [composeSubtitleStyle, setComposeSubtitleStyle] =
    useState<SubtitleBurnInStyle>(DEFAULT_SUBTITLE_STYLE);
  const renderResumeLockRef = useRef(false);
  const [directBusy, setDirectBusy] = useState(false);
  const [pickerDurationSec, setPickerDurationSec] = useState(
    () => directPlan?.durationSec ?? projectTargetDurationSec,
  );
  const [pickerPanelDurationSec, setPickerPanelDurationSec] = useState(8);
  const [pickerVideoResolution, setPickerVideoResolution] =
    useState<StoryboardVideoResolution>("1080p");
  const [pickerVideoR2vRatio, setPickerVideoR2vRatio] = useState<string>(
    () => project.settings.aspectRatio ?? "9:16",
  );
  const [pickerVideoSeed, setPickerVideoSeed] = useState("");
  const [pickerVideoPromptExtend, setPickerVideoPromptExtend] = useState(true);
  const [pickerVideoGenerateAudio, setPickerVideoGenerateAudio] = useState(true);
  const directPollLock = useRef(false);
  const generatingShotsRef = useRef(generatingShots);
  generatingShotsRef.current = generatingShots;
  /** 各镜号乐观 generating 的起始时间，用于过期清理从未到达服务端的标记 */
  const generatingSinceRef = useRef<Map<number, number> | null>(null);
  if (generatingSinceRef.current === null) {
    generatingSinceRef.current = new Map([...generatingShots].map((i) => [i, Date.now()]));
  }
  const syncShotVideosLockRef = useRef(false);
  const submitInFlightRef = useRef(false);
  const projectChangeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setPickerVideoR2vRatio(project.settings.aspectRatio ?? "9:16");
  }, [project.id, project.settings.aspectRatio]);

  useEffect(() => {
    setPickerDurationSec(directPlan?.durationSec ?? projectTargetDurationSec);
  }, [directPlan?.durationSec, projectTargetDurationSec, project.id]);

  useEffect(() => {
    setSelectedShotIndices(new Set());
  }, [project.id]);

  useEffect(() => {
    setSyncedProjectMeta(project.meta);
  }, [project.id]);

  useEffect(() => {
    const initial = new Set(listEffectivePendingShotIndices(project.meta, project.plan?.shots));
    generatingSinceRef.current = new Map([...initial].map((i) => [i, Date.now()]));
    setGeneratingShots(initial);
  }, [project.id]);

  useEffect(() => {
    const shots = project.plan?.shots;
    if (!shots?.length) return;
    setLocalShots((prev) => mergeSeedVideoShots(prev, shots));
    setGeneratingShots((prev) => clearGeneratingShotsWithVideo(prev, shots));
  }, [project.plan?.shots, project.updatedAt, project.id]);

  const pendingShotIndices = useMemo(
    () => listEffectivePendingShotIndices(syncedProjectMeta, localShots),
    [syncedProjectMeta, localShots],
  );

  const activeGeneratingIndices = useMemo(
    () =>
      buildActiveGeneratingIndices({
        generatingShots,
        pendingIndices: pendingShotIndices,
        shots: localShots,
      }),
    [generatingShots, pendingShotIndices, localShots],
  );

  const selectedGeneratableIndices = useMemo(
    () => [...selectedShotIndices].filter((index) => !activeGeneratingIndices.has(index)),
    [selectedShotIndices, activeGeneratingIndices],
  );
  const generatingSelectionKey = useMemo(
    () => [...activeGeneratingIndices].sort((a, b) => a - b).join(","),
    [activeGeneratingIndices],
  );
  const selectedGeneratableCount = selectedGeneratableIndices.length;

  const selectedTtsIndices = useMemo(
    () => listSelectedTtsShotIndices(localShots, selectedGeneratableIndices),
    [localShots, selectedGeneratableIndices],
  );
  const selectedTtsCount = selectedTtsIndices.length;
  const batchTtsLabel = batchTtsButtonLabel({ busy: ttsBusy, selectedCount: selectedTtsCount });

  const selectedComposeIndices = useMemo(
    () => listSelectedComposeShotIndices(localShots, selectedGeneratableIndices),
    [localShots, selectedGeneratableIndices],
  );
  const selectedComposeCount = selectedComposeIndices.length;
  const batchComposeLabel = batchComposeButtonLabel({
    busy: renderBusy,
    selectedCount: selectedComposeCount,
  });

  const pickerPanelHasVoiceover = useMemo(() => {
    if (!pickerOpen || direct) return false;
    if (pickerPanelIndex != null) {
      return seedVideoShotsHaveVoiceover(localShots, [pickerPanelIndex]);
    }
    if (pickerSelectedShotIndices.length > 0) {
      return seedVideoShotsHaveVoiceover(localShots, pickerSelectedShotIndices);
    }
    if (selectedGeneratableCount > 0) {
      return seedVideoShotsHaveVoiceover(localShots, selectedGeneratableIndices);
    }
    return seedVideoShotsHaveVoiceover(localShots);
  }, [
    pickerOpen,
    direct,
    pickerPanelIndex,
    pickerSelectedShotIndices,
    localShots,
    selectedGeneratableCount,
    selectedGeneratableIndices,
  ]);

  useEffect(() => {
    setSelectedShotIndices((prev) => {
      let changed = false;
      const next = new Set<number>();
      for (const i of prev) {
        if (activeGeneratingIndices.has(i)) changed = true;
        else next.add(i);
      }
      return changed ? next : prev;
    });
  }, [generatingSelectionKey, activeGeneratingIndices]);

  const pendingDirectVideo = readPendingDirectVideo(project.meta);
  const isDirectGenerating = directBusy || Boolean(pendingDirectVideo?.taskId);

  const batchProductionBusy =
    isDirectGenerating || batchShotBusy || ttsBusy || renderBusy;
  const singleShotBusy = activeGeneratingIndices.size > 0;
  const productionBusy = batchProductionBusy || singleShotBusy;

  const mentionRefs = useMemo(
    () => buildSeedVideoMentionRefs(project.references),
    [project.references],
  );
  const skillDef = getSeedVideoSkillDefinition(
    resolveSeedVideoSkillKey(project.settings.skillKey),
  );
  const displaySkillLabel = skillLabel ?? skillDef.label;
  const directPreviewBgUrl = useMemo(
    () =>
      project.references.find((r) => r.role === "seed-material" && r.ossUrl?.trim())?.ossUrl?.trim(),
    [project.references],
  );
  const directVideos = useMemo(
    () => resolveSeedVideoDirectVideos(effectiveDirectPlan ?? directPlan),
    [directPlan, effectiveDirectPlan],
  );
  const hasDirectVideos = directVideos.length > 0;
  const materialCount = project.references.filter((r) => r.role === "seed-material").length;
  const canStartPlanning =
    materialCount > 0 && planningPrompt.trim().length > 0 && !streaming;
  const canSave =
    materialCount > 0 &&
    planningPrompt.trim().length > 0 &&
    (hasSeedVideoProductionContent(project) ||
      Boolean(effectiveDirectPlan?.globalPrompt?.trim()) ||
      localShots.length >= 1) &&
    !streaming &&
    !productionBusy;

  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  const shotsAutosaveRef = useRef<number | null>(null);
  const shotsAutosaveSkipRef = useRef(true);

  useEffect(() => {
    shotsAutosaveSkipRef.current = true;
  }, [project.id]);

  useEffect(() => {
    setLocalStoryboardDraft(storyboardDraft);
  }, [storyboardDraft]);

  const showStoryboardEdit =
    editingStoryboard && localStoryboardDraft.length > 0;

  const savePlan = useCallback(
    async (patch: Partial<SeedVideoPlan>) => {
      await updateSeedVideoProject(project.id, {
        plan: { ...(project.plan ?? {}), ...patch },
      });
      await onProjectChange();
    },
    [onProjectChange, project.id, project.plan],
  );

  const persistPlanShotsQuiet = useCallback(
    async (shots: SeedVideoShot[]) => {
      await updateSeedVideoProject(project.id, {
        plan: {
          ...(project.plan ?? {}),
          shots: mergeSeedVideoShots(shots, project.plan?.shots ?? []),
        },
      });
    },
    [project.id, project.plan],
  );

  const scheduleProjectChange = useCallback(() => {
    if (projectChangeTimerRef.current) {
      window.clearTimeout(projectChangeTimerRef.current);
    }
    projectChangeTimerRef.current = window.setTimeout(() => {
      projectChangeTimerRef.current = null;
      void onProjectChange();
    }, 500);
  }, [onProjectChange]);

  useEffect(() => {
    if (shotsAutosaveSkipRef.current) {
      shotsAutosaveSkipRef.current = false;
      return;
    }
    if (localShots.length < 2) return;
    if (shotsAutosaveRef.current) window.clearTimeout(shotsAutosaveRef.current);
    const serverShots = project.plan?.shots ?? [];
    shotsAutosaveRef.current = window.setTimeout(() => {
      void savePlan({
        shots: mergeSeedVideoShots(localShots, serverShots),
      }).catch(() => {
        /* 静默失败，用户仍可点保存编辑 */
      });
    }, 800);
    return () => {
      if (shotsAutosaveRef.current) window.clearTimeout(shotsAutosaveRef.current);
    };
  }, [localShots, project.plan?.shots, savePlan]);

  const applyRemoteShotVideo = useCallback(
    (panelIndex: number, remote: SeedVideoShot | undefined) => {
      if (!remote?.videoUrl?.trim()) return false;
      setLocalShots((prev) =>
        prev.map((s) =>
          s.index === panelIndex
            ? { ...s, videoUrl: remote.videoUrl, videoTaskId: remote.videoTaskId }
            : s,
        ),
      );
      return true;
    },
    [],
  );

  const syncGeneratingShotVideos = useCallback(async () => {
    if (syncShotVideosLockRef.current || submitInFlightRef.current) return;
    syncShotVideosLockRef.current = true;
    try {
      let fresh = await getSeedVideoProject(project.id, { resumePending: false });
      setSyncedProjectMeta(fresh.meta);

      const serverPending = listEffectivePendingShotIndices(fresh.meta, fresh.plan?.shots);
      const watch = new Set<number>(generatingShotsRef.current);
      for (const idx of serverPending) watch.add(idx);

      if (fresh.plan?.shots?.length) {
        setLocalShots((prev) => mergeSeedVideoShots(prev, fresh.plan?.shots ?? prev));
      }

      setGeneratingShots((prev) => {
        const merged = clearGeneratingShotsWithVideo(
          mergeOptimisticGeneratingShots({
            previous: prev,
            serverPending,
            shots: fresh.plan?.shots,
            previousStartedAt: generatingSinceRef.current ?? undefined,
          }),
          fresh.plan?.shots,
        );
        const since = generatingSinceRef.current;
        if (since) for (const key of [...since.keys()]) if (!merged.has(key)) since.delete(key);
        return merged;
      });

      if (serverPending.length > 0 && !submitInFlightRef.current) {
        fresh = await resumeSeedVideoPendingShots(project.id);
        setSyncedProjectMeta(fresh.meta);
        if (fresh.plan?.shots?.length) {
          setLocalShots((prev) => mergeSeedVideoShots(prev, fresh.plan?.shots ?? prev));
        }
        setGeneratingShots((prev) => {
          const merged = clearGeneratingShotsWithVideo(
            mergeOptimisticGeneratingShots({
              previous: prev,
              serverPending: listEffectivePendingShotIndices(fresh.meta, fresh.plan?.shots),
              shots: fresh.plan?.shots,
              previousStartedAt: generatingSinceRef.current ?? undefined,
            }),
            fresh.plan?.shots,
          );
          const since = generatingSinceRef.current;
          if (since) for (const key of [...since.keys()]) if (!merged.has(key)) since.delete(key);
          return merged;
        });
      }

      let videoChanged = false;
      for (const idx of watch) {
        const remote = fresh.plan?.shots?.find((s) => s.index === idx);
        if (!remote?.videoUrl?.trim()) continue;
        if (applyRemoteShotVideo(idx, remote)) {
          videoChanged = true;
        }
      }

      if (videoChanged) scheduleProjectChange();
    } catch {
      /* ignore */
    } finally {
      syncShotVideosLockRef.current = false;
    }
  }, [applyRemoteShotVideo, project.id, scheduleProjectChange]);

  useEffect(() => {
    void syncGeneratingShotVideos();
  }, [project.id, syncGeneratingShotVideos]);

  useEffect(() => {
    if (generatingShots.size === 0 && pendingShotIndices.length === 0) return;
    void syncGeneratingShotVideos();
    const timer = window.setInterval(() => {
      void syncGeneratingShotVideos();
    }, SHOT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [
    generatingShots.size,
    pendingShotIndices.length,
    syncGeneratingShotVideos,
  ]);

  useEffect(
    () => () => {
      if (projectChangeTimerRef.current) {
        window.clearTimeout(projectChangeTimerRef.current);
      }
    },
    [],
  );

  async function handleSaveShots() {
    await savePlan({
      shots: mergeSeedVideoShots(localShots, project.plan?.shots ?? []),
    });
  }

  function beginFineProduction(opts: {
    panelIndex?: number;
    fullSheet?: boolean;
    strategy?: SeedVideoProductionStrategy;
    generateAllParallel?: boolean;
    generateSelected?: boolean;
    selectedShotIndices?: number[];
  }) {
    setPickerGenerateAllParallel(Boolean(opts.generateAllParallel));
    setPickerSelectedShotIndices(
      opts.generateSelected ? (opts.selectedShotIndices ?? []) : [],
    );
    if (opts.strategy) setProductionStrategy(opts.strategy);
    setPickerTarget(opts.fullSheet ? "fullSheet" : "panel");
    setPickerPanelIndex(opts.panelIndex ?? null);
    if (opts.panelIndex != null) {
      const shot = localShots.find((s) => s.index === opts.panelIndex);
      setPickerPanelDurationSec(shot?.durationSec ?? 8);
    }
    if (opts.fullSheet) {
      setPickerDurationSec(directPlan?.durationSec ?? projectTargetDurationSec);
    }
    if (!direct && opts.panelIndex == null && !opts.strategy && productionStrategy == null) {
      setPickerTarget("fullSheet");
      setPickerPanelIndex(null);
    }
    setPickerOpen(true);
  }

  function openVideoPicker(opts: {
    panelIndex?: number;
    fullSheet?: boolean;
    strategy?: SeedVideoProductionStrategy;
    generateAllParallel?: boolean;
    generateSelected?: boolean;
    selectedShotIndices?: number[];
  }) {
    if (filteredModels.length > 0) {
      const validKeys = new Set(filteredModels.map((m) => m.modelKey));
      if (!validKeys.has(videoModelKey)) {
        const next = resolveSeedVideoVideoModelKey(filteredModels, videoModelKey, direct);
        if (next !== videoModelKey) onVideoModelChange(next);
      }
    }
    if (
      !direct &&
      opts.panelIndex == null &&
      !opts.fullSheet &&
      !opts.strategy &&
      !opts.generateAllParallel &&
      !opts.generateSelected &&
      productionStrategy == null
    ) {
      setStrategyDialogOpen(true);
      return;
    }
    beginFineProduction(opts);
  }

  const openProductionAfterSyncRef = useRef(0);
  useEffect(() => {
    if (openProductionAfterSyncToken <= openProductionAfterSyncRef.current) return;
    openProductionAfterSyncRef.current = openProductionAfterSyncToken;
    if (direct && hasSeedVideoDirectPlanReady(directPlan ?? workspace.directPlan)) {
      if (filteredModels.length > 0) {
        const next = resolveSeedVideoVideoModelKey(filteredModels, videoModelKey, true);
        if (next !== videoModelKey) onVideoModelChange(next);
      }
      setPickerTarget("fullSheet");
      setPickerPanelIndex(null);
      setPickerOpen(true);
    }
  }, [direct, directPlan, workspace, openProductionAfterSyncToken, filteredModels, videoModelKey, onVideoModelChange]);

  async function recoverShotFromServer(panelIndex: number): Promise<boolean> {
    try {
      const fresh = await getSeedVideoProject(project.id);
      const remote = fresh.plan?.shots?.find((s) => s.index === panelIndex);
      if (remote?.videoUrl) {
        setLocalShots((prev) =>
          prev.map((s) =>
            s.index === panelIndex ? { ...s, videoUrl: remote.videoUrl, videoTaskId: remote.videoTaskId } : s,
          ),
        );
        await onProjectChange();
        return true;
      }
    } catch {
      /* ignore */
    }
    return false;
  }

  async function runPanelGenerate(modelKey: string, panelIndex: number) {
    submitInFlightRef.current = true;
    try {
      await persistPlanShotsQuiet(
        mergeSeedVideoShots(localShots, project.plan?.shots ?? []),
      );
      setGeneratingShots((prev) => addGeneratingShot(prev, panelIndex));
      generatingSinceRef.current?.set(panelIndex, Date.now());
      const result = await generateSeedVideoShot({
        projectId: project.id,
        shotIndex: panelIndex,
        modelKey,
        durationSec: pickerPanelDurationSec,
        aspectRatio: project.settings.aspectRatio ?? "9:16",
        resolution: pickerVideoResolution,
        generateAudio: pickerVideoGenerateAudio,
      });
      if ("status" in result) {
        void syncGeneratingShotVideos();
        scheduleProjectChange();
        return;
      }
      setLocalShots((prev) =>
        prev.map((s) =>
          s.index === panelIndex ? { ...s, videoUrl: result.videoUrl } : s,
        ),
      );
      setGeneratingShots((prev) => removeGeneratingShot(prev, panelIndex));
      scheduleProjectChange();
    } catch (e) {
      const recovered = await recoverShotFromServer(panelIndex);
      if (recovered) {
        setGeneratingShots((prev) => removeGeneratingShot(prev, panelIndex));
        scheduleProjectChange();
        return;
      }
      const fresh = await getSeedVideoProject(project.id, { resumePending: false });
      const remote = fresh.plan?.shots?.find((s) => s.index === panelIndex);
      if (remote?.videoUrl?.trim()) {
        applyRemoteShotVideo(panelIndex, remote);
        setGeneratingShots((prev) => removeGeneratingShot(prev, panelIndex));
        scheduleProjectChange();
        return;
      }
      if (isShotVideoPending(fresh.meta, panelIndex)) {
        void syncGeneratingShotVideos();
        return;
      }
      const msg = e instanceof Error ? e.message : "请稍后重试";
      if (/upstream_fetch_failed/i.test(msg)) {
        void syncGeneratingShotVideos();
        return;
      }
      setGeneratingShots((prev) => removeGeneratingShot(prev, panelIndex));
      await onAlert({
        title: "镜头生成失败",
        message: msg,
        variant: "error",
      });
    } finally {
      submitInFlightRef.current = false;
    }
  }

  async function runAllShotsInternal(modelKey: string) {
    let current = localShots;
    for (const shot of [...current].sort((a, b) => a.index - b.index)) {
      const fresh = await getSeedVideoProject(project.id);
      current = mergeSeedVideoShots(current, fresh.plan?.shots ?? current);
      setLocalShots(current);
      const target = current.find((s) => s.index === shot.index);
      if (target?.videoUrl) continue;
      await runPanelGenerate(modelKey, shot.index);
      const after = await getSeedVideoProject(project.id);
      current = mergeSeedVideoShots(current, after.plan?.shots ?? current);
      setLocalShots(current);
    }
  }

  async function runSelectedShotsParallel(modelKey: string, shotIndices: number[]) {
    const unique = [...new Set(shotIndices)].sort((a, b) => a - b);
    if (unique.length === 0) return;
    await persistPlanShotsQuiet(
      mergeSeedVideoShots(localShots, project.plan?.shots ?? []),
    );
    const pending = unique.filter((index) => !generatingShotsRef.current.has(index));
    if (pending.length === 0) return;
    void Promise.all(pending.map((index) => runPanelGenerate(modelKey, index)));
  }

  async function runAllShotsParallel(modelKey: string) {
    setBatchShotBusy(true);
    try {
      await persistPlanShotsQuiet(
        mergeSeedVideoShots(localShots, project.plan?.shots ?? []),
      );
      const fresh = await getSeedVideoProject(project.id);
      let current = mergeSeedVideoShots(localShots, fresh.plan?.shots ?? localShots);
      setLocalShots(current);
      const pending = [...current]
        .sort((a, b) => a.index - b.index)
        .filter((s) => !s.videoUrl?.trim());
      if (pending.length === 0) return;
      await Promise.all(pending.map((shot) => runPanelGenerate(modelKey, shot.index)));
      const after = await getSeedVideoProject(project.id);
      current = mergeSeedVideoShots(current, after.plan?.shots ?? current);
      setLocalShots(current);
      await onProjectChange();
    } finally {
      setBatchShotBusy(false);
    }
  }

  async function runAllShots(modelKey: string) {
    setBatchShotBusy(true);
    try {
      await runAllShotsInternal(modelKey);
    } finally {
      setBatchShotBusy(false);
    }
  }

  async function runAutoPipeline(modelKey: string) {
    setBatchShotBusy(true);
    try {
      await runAllShotsInternal(modelKey);
      await onProjectChange();
      const fresh = await getSeedVideoProject(project.id);
      const shotsForTts = fresh.plan?.shots ?? localShots;
      setLocalShots(shotsForTts);
      setTtsBusy(true);
      try {
        await savePlan({ shots: shotsForTts });
        await generateSeedVideoTts({ projectId: project.id });
        await onProjectChange();
      } finally {
        setTtsBusy(false);
      }
      setRenderBusy(true);
      const startedAt = Date.now();
      setRenderProgress({
        panelOpen: true,
        collapsed: false,
        jobId: "",
        progress: 0,
        progressLabel: "提交合成任务…",
        stepLog: ["自动流程：提交合成任务"],
        startedAt,
        phase: "queued",
      });
      try {
        const { jobId } = await renderSeedVideo(project.id, {
          profile: buildSeedVideoComposeProfile(composeSubtitleStyle),
        });
        const videoUrl = await waitForRenderJob(jobId, startedAt);
        await persistRenderFinalVideo(jobId, videoUrl);
        await onProjectChange();
      } finally {
        setRenderBusy(false);
      }
    } catch (e) {
      await onAlert({
        title: "自动出片失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setBatchShotBusy(false);
    }
  }

  const applyRenderJobUpdate = useCallback(
    (
      job: {
        id: string;
        status: string;
        progress: number;
        progressLabel: string | null;
      },
      startedAt: number,
    ) => {
      const label = job.progressLabel?.trim() || "处理中…";
      setRenderProgress((prev) => {
        const base: SeedVideoRenderProgressState = prev ?? {
          panelOpen: true,
          collapsed: false,
          jobId: job.id,
          progress: 0,
          progressLabel: label,
          stepLog: [],
          startedAt,
          phase: "queued",
        };
        return {
          ...base,
          jobId: job.id,
          progress: job.progress,
          progressLabel: label,
          stepLog: appendSeedVideoRenderStepLog(base.stepLog, label),
          phase: resolveSeedVideoRenderPhase(job.status, job.progress),
        };
      });
    },
    [],
  );

  const persistRenderFinalVideo = useCallback(
    async (jobId: string, videoUrl: string) => {
      const url = videoUrl.trim();
      if (!url) return;
      setLocalRenderedFinalUrl(url);
      const prevWorkflow =
        (project.meta?.workflow as Record<string, unknown> | undefined) ?? {};
      await updateSeedVideoProject(project.id, {
        plan: {
          ...(project.plan ?? {}),
          render: {
            ...(project.plan?.render ?? {}),
            jobId,
            finalVideoUrl: url,
          },
        },
        status: "done",
        meta: {
          ...(project.meta ?? {}),
          workflow: { ...prevWorkflow, phase: "done" },
        },
      });
    },
    [project.id, project.meta, project.plan],
  );

  const waitForRenderJob = useCallback(
    async (jobId: string, startedAt: number): Promise<string> => {
      for (let i = 0; i < RENDER_POLL_MAX; i++) {
        await new Promise((r) => setTimeout(r, RENDER_POLL_MS));
        const job = await pollSeedVideoMediaRenderJob(jobId);
        applyRenderJobUpdate(job, startedAt);
        if (job.status === "SUCCEEDED" && job.downloadUrl) {
          setRenderProgress((prev) =>
            prev
              ? {
                  ...prev,
                  phase: "done",
                  progress: 100,
                  progressLabel: "合成完成",
                  stepLog: appendSeedVideoRenderStepLog(prev.stepLog, "合成完成"),
                }
              : prev,
          );
          return job.downloadUrl;
        }
        if (job.status === "FAILED" || job.status === "EXPIRED") {
          setRenderProgress((prev) =>
            prev
              ? {
                  ...prev,
                  phase: "failed",
                  progressLabel: job.errorMessage ?? "合成失败",
                }
              : prev,
          );
          throw new Error(job.errorMessage ?? "合成失败");
        }
      }
      const last = await pollSeedVideoMediaRenderJob(jobId);
      applyRenderJobUpdate(last, startedAt);
      if (last.status === "SUCCEEDED" && last.downloadUrl) {
        setRenderProgress((prev) =>
          prev
            ? {
                ...prev,
                phase: "done",
                progress: 100,
                progressLabel: "合成完成",
                stepLog: appendSeedVideoRenderStepLog(prev.stepLog, "合成完成"),
              }
            : prev,
        );
        return last.downloadUrl;
      }
      throw new Error("合成超时，请稍后刷新页面查看是否已完成");
    },
    [applyRenderJobUpdate],
  );

  useEffect(() => {
    renderResumeLockRef.current = false;
  }, [project.id]);

  useEffect(() => {
    const jobId = project.plan?.render?.jobId?.trim();
    if (!jobId || finalUrl || renderBusy || renderResumeLockRef.current) return;

    let cancelled = false;
    void (async () => {
      try {
        const job = await pollSeedVideoMediaRenderJob(jobId);
        if (cancelled) return;
        if (job.status === "SUCCEEDED" && job.downloadUrl) {
          await persistRenderFinalVideo(jobId, job.downloadUrl);
          await onProjectChange();
          return;
        }
        if (job.status === "FAILED" || job.status === "EXPIRED") return;

        renderResumeLockRef.current = true;
        setRenderBusy(true);
        const startedAt = Date.now();
        setRenderProgress({
          panelOpen: true,
          collapsed: false,
          jobId,
          progress: job.progress,
          progressLabel: job.progressLabel?.trim() || "恢复合成进度…",
          stepLog: [job.progressLabel?.trim() || "恢复合成进度…"],
          startedAt,
          phase: resolveSeedVideoRenderPhase(job.status, job.progress),
        });
        const videoUrl = await waitForRenderJob(jobId, startedAt);
        await persistRenderFinalVideo(jobId, videoUrl);
        await onProjectChange();
      } catch {
        /* 用户刷新后可再次查看成片区 */
      } finally {
        if (!cancelled) setRenderBusy(false);
        renderResumeLockRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    finalUrl,
    onProjectChange,
    persistRenderFinalVideo,
    project.plan?.render?.jobId,
    project.id,
    renderBusy,
    waitForRenderJob,
  ]);

  async function runTts(shotIndices: number[]) {
    if (shotIndices.length === 0) {
      await onAlert({
        title: "请先勾选镜头",
        message: "勾选含口播文案的镜头后再点「批量 TTS」；口播列为空的不计入。",
        variant: "error",
      });
      return;
    }
    setTtsBusy(true);
    try {
      await savePlan({
        shots: mergeSeedVideoShots(localShots, project.plan?.shots ?? []),
      });
      await generateSeedVideoTts({ projectId: project.id, shotIndices });
      await onProjectChange();
    } catch (e) {
      await onAlert({
        title: "TTS 失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setTtsBusy(false);
    }
  }

  function requestCompose(shotIndices: number[]) {
    if (shotIndices.length === 0) {
      void onAlert({
        title: "请先勾选镜头",
        message:
          "勾选状态为「就绪」或「视频 OK」（无口播）的镜头后再合成；缺视频或未 TTS 的不计入。",
        variant: "error",
      });
      return;
    }
    const merged = mergeSeedVideoShots(localShots, project.plan?.shots ?? []);
    const selectedSet = new Set(shotIndices);
    const targets = merged.filter((s) => selectedSet.has(s.index));
    if (targets.some((s) => !s.videoUrl?.trim())) {
      void onAlert({
        title: "暂不能合成",
        message: "所选镜头须已有镜头视频（状态「视频 OK」或「就绪」）。",
        variant: "error",
      });
      return;
    }
    if (
      targets.some(
        (s) => s.videoUrl?.trim() && s.voiceover?.trim() && !s.ttsUrl?.trim(),
      )
    ) {
      void onAlert({
        title: "暂不能合成",
        message: "所选镜头中有口播尚未 TTS，请先对勾选镜头批量 TTS。",
        variant: "error",
      });
      return;
    }
    setPendingComposeIndices(shotIndices);
    setComposeDialogOpen(true);
  }

  async function runRender(shotIndices: number[], subtitleStyle: SubtitleBurnInStyle) {
    if (shotIndices.length === 0) return;
    setComposeSubtitleStyle(subtitleStyle);
    setComposeDialogOpen(false);
    setPendingComposeIndices(null);
    setRenderBusy(true);
    const startedAt = Date.now();
    setRenderProgress({
      panelOpen: true,
      collapsed: false,
      jobId: "",
      progress: 0,
      progressLabel: "校验镜头与口播…",
      stepLog: ["校验镜头与口播素材"],
      startedAt,
      phase: "queued",
    });
    try {
      const merged = mergeSeedVideoShots(localShots, project.plan?.shots ?? []);
      const selectedSet = new Set(shotIndices);
      const targets = merged.filter((s) => selectedSet.has(s.index));
      if (targets.some((s) => !s.videoUrl?.trim())) {
        setRenderProgress(null);
        await onAlert({
          title: "暂不能合成",
          message: "所选镜头须已有镜头视频（状态「视频 OK」或「就绪」）。",
          variant: "error",
        });
        return;
      }
      if (
        targets.some(
          (s) => s.videoUrl?.trim() && s.voiceover?.trim() && !s.ttsUrl?.trim(),
        )
      ) {
        setRenderProgress(null);
        await onAlert({
          title: "暂不能合成",
          message: "所选镜头中有口播尚未 TTS，请先对勾选镜头批量 TTS。",
          variant: "error",
        });
        return;
      }
      setRenderProgress((prev) =>
        prev
          ? {
              ...prev,
              progressLabel: "保存镜头参数…",
              stepLog: appendSeedVideoRenderStepLog(prev.stepLog, "保存镜头参数"),
            }
          : prev,
      );
      await savePlan({ shots: merged });
      setRenderProgress((prev) =>
        prev
          ? {
              ...prev,
              progressLabel: "提交合成任务…",
              stepLog: appendSeedVideoRenderStepLog(prev.stepLog, "提交合成任务"),
            }
          : prev,
      );
      const { jobId } = await renderSeedVideo(project.id, {
        shotIndices,
        profile: buildSeedVideoComposeProfile(subtitleStyle),
      });
      setRenderProgress((prev) =>
        prev
          ? {
              ...prev,
              jobId,
              progressLabel: "排队中…",
              stepLog: appendSeedVideoRenderStepLog(prev.stepLog, "任务已提交，排队中"),
            }
          : prev,
      );
      const videoUrl = await waitForRenderJob(jobId, startedAt);
      await persistRenderFinalVideo(jobId, videoUrl);
      await onProjectChange();
      toast({
        title: "合成完成",
        message: "最终成片已就绪，可在下方「成片视频」区域预览。",
        variant: "success",
      });
    } catch (e) {
      await onAlert({
        title: "合成失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setRenderBusy(false);
    }
  }

  const pollDirect = useCallback(async () => {
    if (directPollLock.current) return;
    directPollLock.current = true;
    setDirectBusy(true);
    try {
      for (let i = 0; i < DIRECT_POLL_MAX; i++) {
        const status = await pollSeedVideoDirect(project.id);
        if (status.status === "done" && status.videoUrl) {
          await onProjectChange();
          return;
        }
        if (status.status === "failed") {
          throw new Error("直接生成失败");
        }
        await new Promise((r) => setTimeout(r, DIRECT_POLL_MS));
      }
      throw new Error("直接生成超时");
    } catch (e) {
      const fresh = await getSeedVideoProject(project.id).catch(() => null);
      const stillPending = readPendingDirectVideo(fresh?.meta ?? null);
      if (!stillPending?.taskId) {
        await onAlert({
          title: "生成失败",
          message: e instanceof Error ? e.message : "请稍后重试",
          variant: "error",
        });
      }
    } finally {
      const fresh = await getSeedVideoProject(project.id).catch(() => null);
      const stillPending = readPendingDirectVideo(fresh?.meta ?? project.meta);
      if (!stillPending?.taskId) {
        setDirectBusy(false);
      }
      directPollLock.current = false;
    }
  }, [onAlert, onProjectChange, project.id, project.meta]);

  useEffect(() => {
    const pending = readPendingDirectVideo(project.meta);
    if (!pending?.taskId) return;
    if (directPollLock.current) return;
    void pollDirect();
  }, [pollDirect, project.meta?.pendingDirectVideo]);

  async function runDirectGenerate(modelKey: string) {
    setDirectBusy(true);
    try {
      const built = effectiveDirectPlan;
      if (!built?.globalPrompt?.trim()) {
        throw new Error("请先完成脚本与视频 Prompt");
      }
      await savePlan({
        shots: mergeSeedVideoShots(localShots, project.plan?.shots ?? []),
        directVideo: built,
      });
      await generateSeedVideoDirect({
        projectId: project.id,
        modelKey,
        durationSec: pickerDurationSec,
        aspectRatio: project.settings.aspectRatio ?? "9:16",
        resolution: pickerVideoResolution,
        generateAudio: pickerVideoGenerateAudio,
      });
      await onProjectChange();
      await pollDirect();
    } catch (e) {
      setDirectBusy(false);
      await onAlert({
        title: "提交失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    }
  }

  async function onPickerConfirm(modelKey: string) {
    setPickerOpen(false);
    onVideoModelChange(modelKey);
    if (direct && pickerTarget === "fullSheet") {
      await runDirectGenerate(modelKey);
      return;
    }
    if (pickerPanelIndex != null) {
      setSelectedShotIndices((prev) => {
        if (!prev.has(pickerPanelIndex)) return prev;
        const next = new Set(prev);
        next.delete(pickerPanelIndex);
        return next;
      });
      void runPanelGenerate(modelKey, pickerPanelIndex);
      return;
    }
    if (pickerGenerateAllParallel) {
      setPickerGenerateAllParallel(false);
      await runAllShotsParallel(modelKey);
      return;
    }
    if (pickerSelectedShotIndices.length > 0) {
      const indices = pickerSelectedShotIndices;
      setPickerSelectedShotIndices([]);
      setSelectedShotIndices((prev) => {
        const submitting = new Set(indices);
        const next = new Set<number>();
        for (const i of prev) {
          if (!submitting.has(i)) next.add(i);
        }
        return next;
      });
      void runSelectedShotsParallel(modelKey, indices);
      return;
    }
    if (productionStrategy === "auto") {
      await runAutoPipeline(modelKey);
      return;
    }
    await runAllShots(modelKey);
  }

  async function handleSaveDeliverable(workName: string) {
    setSaveBusy(true);
    try {
      await saveSeedVideoDeliverableSnapshot(project.id, workName);
      setSaveDialogOpen(false);
      await onProjectChange();
      toast({
        title: "已保存到资产库",
        message: "可在「我的资产 → 种草视频」一键复用：换参考图后直接生成。",
        variant: "success",
      });
    } catch (e) {
      await onAlert({
        title: "保存失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleExportZip() {
    setExportBusy(true);
    try {
      await downloadSeedVideoExportZip(project.id);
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

  const hasShots = localShots.length > 0;
  const finePlanSynced = (project.plan?.shots?.length ?? 0) >= 1 && !needsConfirmPreview;
  const directPlanSynced = Boolean(directPlan?.globalPrompt?.trim());
  const showDirectProduction =
    direct && Boolean(effectiveDirectPlan?.globalPrompt?.trim() || directPlan || needsConfirmPreview);
  const showFineProduction = !direct && hasShots;
  const showProduction =
    hasSeedVideoProductionContent(project) || showStoryboardEdit;

  return (
    <>
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--ecom-workspace-bg)]">
      <div className="ecom-scrollbar-overlay h-full min-h-0 w-full overflow-x-hidden overflow-y-auto overscroll-y-contain [overflow-anchor:none]">
        <header className="sticky top-0 z-20 border-b border-[var(--ecom-divider)] bg-[var(--ecom-cream)] px-5 py-3 shadow-[0_1px_0_0_rgba(0,0,0,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <EcomWorkspaceTitleHeading
              guideModuleId="seed-video"
              title={project.title ?? "服装种草视频"}
            >
              <p className="text-[11px] text-[var(--ecom-muted)]">{displaySkillLabel} · 素材策划与成片</p>
            </EcomWorkspaceTitleHeading>
            <EcomIconToolbar>
              <EcomIconToolbarGroup label="项目">
                {onNewProject ? (
                  <EcomIconButton
                    label="新建项目"
                    icon={Plus}
                    disabled={Boolean(refBusy) || streaming}
                    onClick={() => void onNewProject()}
                  />
                ) : null}
                {loadProjectList && onOpenProject ? (
                  <EcomProjectListButton
                    disabled={Boolean(refBusy) || streaming}
                    currentProjectId={project.id}
                    loadProjects={loadProjectList}
                    onSelectProject={onOpenProject}
                    title="种草视频 · 项目列表"
                    emptyHint="还没有保存过的种草视频项目。"
                  />
                ) : null}
              </EcomIconToolbarGroup>
              <EcomIconToolbarGroup label="工作流">
                <EcomIconButton
                  label="保存工作流"
                  icon={Save}
                  busy={saveBusy}
                  disabled={!canSave || saveBusy}
                  onClick={() => setSaveDialogOpen(true)}
                />
              </EcomIconToolbarGroup>
              <EcomIconToolbarGroup label="资产与交付">
                <EcomIconButton
                  label="我的资产"
                  icon={Images}
                  onClick={() => router.push("/library")}
                />
                <EcomIconButton
                  label={exportBusy ? "打包中…" : "导出交付包"}
                  icon={Download}
                  busy={exportBusy}
                  disabled={!canSave || exportBusy || streaming || productionBusy}
                  onClick={() => void handleExportZip()}
                />
              </EcomIconToolbarGroup>
              {onShareWorkflow ? (
                <EcomIconToolbarGroup label="分享">
                  <EcomShareIconButton
                    disabled={streaming || productionBusy}
                    onClick={onShareWorkflow}
                  />
                </EcomIconToolbarGroup>
              ) : null}
            </EcomIconToolbar>
          </div>
        </header>

        <section className="border-b border-[var(--ecom-divider)] px-5 py-4">
          <SeedVideoRefUploader
            references={project.references}
            onUpload={onUploadRef}
            onRemove={onRemoveRef}
            onAttachAssets={onAttachRefs}
            busy={refBusy}
          />
        </section>

        <section className="border-b border-[var(--ecom-divider)] px-5 py-4">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-[var(--ecom-muted)]">
            素材 + Prompt
          </p>
          <p className="mb-4 text-[11px] leading-relaxed text-[var(--ecom-muted)]">
            上传素材后填写 Prompt（可 @ 图片），点击「开始策划」进入 Skill 流程；脚本、模式与风格点选请在右侧助手完成。
          </p>
          <p className="mb-2 text-[11px] font-semibold text-[var(--ecom-ink)]">Prompt（可 @ 图片）</p>
          <ProductDesignPromptMentionTextarea
            value={planningPrompt}
            referenceImages={mentionRefs}
            disabled={Boolean(refBusy) || streaming}
            onChange={onPlanningPromptChange}
            onBlur={() => {
              const prompt = planningPrompt.trim();
              if (!prompt) return;
              void updateSeedVideoProject(project.id, {
                meta: { ...(project.meta ?? {}), planningPrompt: prompt },
              }).catch(() => {});
            }}
          />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <EcomButtonPrimary
              size="sm"
              type="button"
              disabled={!canStartPlanning || Boolean(refBusy)}
              onClick={onStartPlanning}
            >
              开始策划
            </EcomButtonPrimary>
            {!planningPrompt.trim() ? (
              <button
                type="button"
                className="text-[11px] text-[var(--ecom-primary)] hover:underline disabled:opacity-50"
                disabled={Boolean(refBusy) || streaming}
                onClick={() => onPlanningPromptChange(skillDef.defaultPlanningPrompt)}
              >
                填入示例 Prompt
              </button>
            ) : null}
          </div>
        </section>

        {!showProduction && !streaming ? (
          <div className="flex min-h-[24vh] flex-col items-center justify-center px-6 py-10 text-center">
            <p className="max-w-md text-sm text-[var(--ecom-muted)]">
              完成素材上传与 Prompt 并点击「开始策划」后，定稿脚本、镜头表与视频 Prompt 将显示在此。
            </p>
          </div>
        ) : (
          <div className="px-4 py-4 sm:px-6">
      {showStoryboardEdit ? (
        <section className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ecom-ink)]">正式脚本 · 手动编辑</h2>
              <p className="text-[11px] text-[var(--ecom-muted)]">
                表头与中间工作区一致；完成后将直接同步，无需再确认一轮。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <EcomButtonSecondary
                type="button"
                disabled={storyboardDraftBusy || streaming}
                onClick={() => {
                  setStoryboardDraftBusy(true);
                  void Promise.resolve(onSaveStoryboardDraft?.(localStoryboardDraft)).finally(
                    () => setStoryboardDraftBusy(false),
                  );
                }}
              >
                保存修改
              </EcomButtonSecondary>
              <EcomButtonPrimary
                type="button"
                disabled={storyboardDraftBusy || streaming}
                onClick={() => {
                  setStoryboardDraftBusy(true);
                  void Promise.resolve(onProceedFromStoryboardEdit?.(localStoryboardDraft)).finally(
                    () => setStoryboardDraftBusy(false),
                  );
                }}
              >
                完成修改，提交正式脚本
              </EcomButtonPrimary>
            </div>
          </div>
          <SeedVideoStoryboardDraftEditor
            rows={localStoryboardDraft}
            onChange={setLocalStoryboardDraft}
            disabled={storyboardDraftBusy || streaming}
          />
        </section>
      ) : null}

      {finalUrl && !showDirectProduction && !showFineProduction ? (
        <section className="mb-6 mx-auto w-full max-w-md">
          <h2 className="mb-2 text-sm font-semibold text-[var(--ecom-ink)]">成片预览</h2>
          <EcomDeliverableVideoPreview
            videoSrc={finalUrl}
            onPreview={() => onPreviewVideo(finalUrl, project.title ?? "种草视频")}
          />
        </section>
      ) : null}

      {showDirectProduction ? (
        <section className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--ecom-ink)]">方案① · 直接连贯生成</h2>
            {localShots.length >= 2 ? (
              <EcomButtonSecondary
                type="button"
                disabled={productionBusy}
                onClick={() => void handleSaveShots()}
              >
                保存编辑
              </EcomButtonSecondary>
            ) : null}
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--ecom-muted)]">
            将脚本与参考图一次性交给视频模型，生成一条连贯成片（时长由策划方案决定；单次生成受模型上限约 {SEED_VIDEO_DIRECT_MAX_DURATION_SEC} 秒约束，非逐镜单独生成）。
          </p>
          {!directPlanSynced && needsConfirmPreview ? (
            <p className="rounded-lg bg-[var(--ecom-parchment)] px-3 py-2 text-xs leading-relaxed text-[var(--ecom-muted)]">
              以下为参数预览。请在右侧点「确认成片参数」同步到此工作区后再生成视频。
            </p>
          ) : null}
          {localShots.length >= 2 ? (
            <SeedVideoShotTable
              shots={localShots}
              references={project.references}
              onChange={setLocalShots}
              disabled={productionBusy}
              hideVideoColumn
              hideStatusColumn
            />
          ) : effectiveDirectPlan?.shotSequence && effectiveDirectPlan.shotSequence.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-[var(--ecom-divider)]">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="bg-[var(--ecom-ink)] text-white">
                    <th className="px-3 py-2">镜号</th>
                    <th className="px-3 py-2">时间</th>
                    <th className="px-3 py-2">参考素材</th>
                    <th className="px-3 py-2">画面设计</th>
                    <th className="px-3 py-2">口播</th>
                  </tr>
                </thead>
                <tbody>
                  {effectiveDirectPlan.shotSequence.map((s) => (
                    <tr key={s.index} className="border-t border-[var(--ecom-divider)]">
                      <td className="px-3 py-2">{s.index}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{s.timeSlice}</td>
                      <td className="px-3 py-2">{s.refImageLabel}</td>
                      <td className="px-3 py-2">{s.sceneDescription}</td>
                      <td className="px-3 py-2">{s.voiceover}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {effectiveDirectPlan ? (
            <>
              <label className="block text-xs text-[var(--ecom-muted)]">全局视频 Prompt</label>
              <textarea
                className="ecom-scrollbar-thin w-full min-h-[6rem] rounded-xl border border-[var(--ecom-divider)] px-3 py-2 text-sm"
                value={effectiveDirectPlan.globalPrompt}
                readOnly={!directPlanSynced && needsConfirmPreview}
                onChange={(e) => {
                  if (!directPlan) return;
                  void savePlan({
                    directVideo: { ...directPlan, globalPrompt: e.target.value },
                  });
                }}
              />
              <label className="block text-xs text-[var(--ecom-muted)]">完整口播</label>
              <textarea
                className="ecom-scrollbar-thin w-full min-h-[4rem] rounded-xl border border-[var(--ecom-divider)] px-3 py-2 text-sm"
                value={effectiveDirectPlan.fullVoiceover}
                readOnly={!directPlanSynced && needsConfirmPreview}
                onChange={(e) => {
                  if (!directPlan) return;
                  void savePlan({
                    directVideo: { ...directPlan, fullVoiceover: e.target.value },
                  });
                }}
              />
            </>
          ) : null}
          <div className="pt-1">
            <p className="mb-2 text-xs font-medium text-[var(--ecom-muted)]">成片视频</p>
            <div className={ECOM_WORKSPACE_RESULT_GRID_CLASS}>
              {directVideos.map((item, index) => (
                <EcomVideoSlot
                  key={item.id}
                  src={item.videoUrl}
                  layout="workspace"
                  aspectRatio="9:16"
                  onPreview={() =>
                    onPreviewVideo(
                      item.videoUrl,
                      `${project.title ?? "种草视频"} · 第 ${index + 1} 条`,
                    )
                  }
                  playSize="lg"
                />
              ))}
              {isDirectGenerating ? (
                <EcomVideoSlot
                  layout="workspace"
                  aspectRatio="9:16"
                  generating
                  generatingPosterUrl={directPreviewBgUrl}
                  playSize="lg"
                />
              ) : null}
              {!isDirectGenerating && !hasDirectVideos ? (
                <EcomVideoSlot
                  layout="workspace"
                  aspectRatio="9:16"
                  emptyLabel="点击「视频生成」开始"
                  playSize="lg"
                />
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <EcomButtonPrimary
              type="button"
              disabled={isDirectGenerating || !directPlanSynced}
              onClick={() => openVideoPicker({ fullSheet: true })}
            >
              {hasDirectVideos ? "重新生成" : "视频生成"}
            </EcomButtonPrimary>
          </div>
        </section>
      ) : null}

      {showFineProduction ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--ecom-ink)]">方案② · 精细成片</h2>
            <div className="flex flex-wrap gap-2">
              <EcomButtonSecondary
                type="button"
                disabled={batchProductionBusy}
                onClick={() => void handleSaveShots()}
              >
                保存编辑
              </EcomButtonSecondary>
              <EcomButtonSecondary
                type="button"
                disabled={batchProductionBusy || singleShotBusy || !finePlanSynced}
                onClick={() => openVideoPicker({})}
              >
                逐镜生成视频
              </EcomButtonSecondary>
              <EcomButtonSecondary
                type="button"
                disabled={
                  batchProductionBusy ||
                  singleShotBusy ||
                  !finePlanSynced ||
                  ttsBusy ||
                  selectedTtsCount === 0
                }
                onClick={() => void runTts(selectedTtsIndices)}
              >
                {batchTtsLabel}
              </EcomButtonSecondary>
              <EcomButtonPrimary
                type="button"
                disabled={
                  batchProductionBusy ||
                  singleShotBusy ||
                  !finePlanSynced ||
                  renderBusy ||
                  selectedComposeCount === 0
                }
                onClick={() => requestCompose(selectedComposeIndices)}
              >
                {batchComposeLabel}
              </EcomButtonPrimary>
            </div>
          </div>
          {!finePlanSynced && needsConfirmPreview ? (
            <p className="rounded-lg bg-[var(--ecom-parchment)] px-3 py-2 text-xs leading-relaxed text-[var(--ecom-muted)]">
              以下为脚本预览。请在右侧点「确认逐镜参数表」同步后再逐镜生成。
            </p>
          ) : (
            <p className="text-[11px] leading-relaxed text-[var(--ecom-muted)]">
              推荐顺序：① 勾选后「生成 (N)」→ ② 含口播「批量 TTS (N)」→ ③ 就绪镜头「合成成片 (N)」。
            </p>
          )}
          <SeedVideoShotTable
            shots={localShots}
            references={project.references}
            onChange={setLocalShots}
            disabled={batchProductionBusy || !finePlanSynced}
            generatingIndices={activeGeneratingIndices}
            onPreviewVideo={onPreviewVideo}
            showGenerateActions
            selectDisabled={!finePlanSynced}
            selectedShotIndices={selectedShotIndices}
            selectedCount={selectedGeneratableCount}
            onToggleShotSelected={(index, checked) => {
              if (activeGeneratingIndices.has(index)) return;
              setSelectedShotIndices((prev) => {
                const next = new Set(prev);
                if (checked) next.add(index);
                else next.delete(index);
                return next;
              });
            }}
            onGenerateSelected={() => {
              if (selectedGeneratableCount === 0) return;
              openVideoPicker({
                generateSelected: true,
                selectedShotIndices: [...selectedGeneratableIndices].sort((a, b) => a - b),
              });
            }}
            generateSelectedDisabled={
              selectedGeneratableCount === 0 ||
              !finePlanSynced ||
              ttsBusy ||
              renderBusy
            }
            onBatchTtsSelected={() => void runTts(selectedTtsIndices)}
            batchTtsDisabled={
              selectedTtsCount === 0 ||
              !finePlanSynced ||
              batchProductionBusy ||
              singleShotBusy
            }
            batchTtsLabel={batchTtsLabel}
            onBatchComposeSelected={() => requestCompose(selectedComposeIndices)}
            batchComposeDisabled={
              selectedComposeCount === 0 ||
              !finePlanSynced ||
              batchProductionBusy ||
              singleShotBusy
            }
            batchComposeLabel={batchComposeLabel}
          />
          {finalUrl ? (
            <div className="space-y-2 border-t border-[var(--ecom-divider)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--ecom-ink)]">成片视频</h3>
              <p className="text-[11px] text-[var(--ecom-muted)]">
                逐镜合成已完成，可预览或保存到「我的资产」。
              </p>
              <EcomDeliverableVideoPreview
                videoSrc={finalUrl}
                onPreview={() => onPreviewVideo(finalUrl, project.title ?? "种草视频")}
              />
            </div>
          ) : null}
        </section>
      ) : null}

      <SeedVideoProductionStrategyDialog
        open={strategyDialogOpen}
        onOpenChange={setStrategyDialogOpen}
        onSelect={(strategy) => {
          setProductionStrategy(strategy);
          beginFineProduction({ strategy });
        }}
      />

      <StoryboardModelPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        mode="video"
        videoTarget={pickerTarget}
        panelIndex={pickerPanelIndex}
        models={filteredModels.length ? filteredModels : videoModels}
        value={videoModelKey}
        onChange={(key) => {
          onVideoModelChange(key);
          if (videoModelSupportsGenerateAudio(key)) {
            setPickerVideoGenerateAudio(true);
          }
        }}
        onConfirm={(modelKey) => void onPickerConfirm(modelKey)}
        durationSec={pickerDurationSec}
        onDurationChange={setPickerDurationSec}
        panelDurationSec={pickerPanelDurationSec}
        onPanelDurationChange={setPickerPanelDurationSec}
        videoResolution={pickerVideoResolution}
        onVideoResolutionChange={setPickerVideoResolution}
        videoR2vRatio={pickerVideoR2vRatio}
        onVideoR2vRatioChange={setPickerVideoR2vRatio}
        videoSeed={pickerVideoSeed}
        onVideoSeedChange={setPickerVideoSeed}
        videoPromptExtend={pickerVideoPromptExtend}
        onVideoPromptExtendChange={setPickerVideoPromptExtend}
        videoGenerateAudio={pickerVideoGenerateAudio}
        onVideoGenerateAudioChange={setPickerVideoGenerateAudio}
        panelHasVoiceover={pickerPanelHasVoiceover}
        aspectRatio={project.settings.aspectRatio ?? "9:16"}
        previewCount={
          pickerTarget === "fullSheet" || pickerPanelIndex != null
            ? 1
            : pickerSelectedShotIndices.length > 0
              ? pickerSelectedShotIndices.length
              : Math.max(1, localShots.length)
        }
      />

      <SeedVideoSaveDialog
        open={saveDialogOpen}
        onOpenChange={setSaveDialogOpen}
        defaultWorkName={project.title ?? "种草视频"}
        busy={saveBusy}
        onConfirm={handleSaveDeliverable}
      />
          </div>
        )}
      </div>
    </div>
    <SeedVideoComposeDialog
      open={composeDialogOpen}
      shotCount={pendingComposeIndices?.length ?? 0}
      busy={renderBusy}
      initialStyle={composeSubtitleStyle}
      onOpenChange={(open) => {
        if (!open && !renderBusy) {
          setComposeDialogOpen(false);
          setPendingComposeIndices(null);
        }
      }}
      onConfirm={(style) => {
        if (!pendingComposeIndices?.length) return;
        void runRender(pendingComposeIndices, style);
      }}
    />
    <SeedVideoRenderProgressPanel
      state={renderProgress}
      onPanelOpenChange={(open) =>
        setRenderProgress((prev) => (prev ? { ...prev, panelOpen: open } : prev))
      }
      onCollapsedChange={(collapsed) =>
        setRenderProgress((prev) => (prev ? { ...prev, collapsed } : prev))
      }
      onDismiss={() => setRenderProgress(null)}
    />
    </>
  );
}
