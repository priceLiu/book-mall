"use client";

import { ChevronDown, Clapperboard, Eye, Film, ImagePlus, RefreshCw, Save } from "lucide-react";
import { useState } from "react";

import {
  SubtitleBurnInFields,
  type SubtitleBurnInStyle,
} from "@private/media-render-subtitle-style";

import { EcomIconButton } from "@/components/ui/ecom-icon-button";
import { EcomIconToolbar, EcomIconToolbarGroup } from "@/components/ui/ecom-icon-toolbar";
import { StoryboardFullSheetCard } from "@/components/storyboard/storyboard-full-sheet-card";
import { StoryboardResultCard } from "@/components/storyboard/storyboard-result-card";
import { isStoryboardVideoUrl } from "@/lib/storyboard-media";
import type { StoryboardReference, StoryboardSheet } from "@/lib/storyboard-types";

type Props = {
  durationSec: number;
  panelVideoCount: number;
  videoAspectRatio: "16:9" | "9:16" | "1:1";
  panelAspectRatio?: "16:9" | "9:16";
  sheetPngUrl?: string | null;
  sheet: StoryboardSheet | null;
  references?: StoryboardReference[];
  productName?: string;
  productHighlight?: string;
  projectKeywords?: string;
  videoUrl?: string | null;
  hasSheetImages: boolean;
  canMergePanels: boolean;
  vidBusy: boolean;
  /** 成片预览区扫光；默认跟 vidBusy，可单独稳定（避免轮询抖动） */
  videoOverlayBusy?: boolean;
  imageGenBusy: boolean;
  sheetPngBusy: boolean;
  mergeBusy: boolean;
  mergeBurnIn?: boolean;
  mergeSubtitleStyle?: SubtitleBurnInStyle;
  onMergeBurnInChange?: (value: boolean) => void;
  onMergeSubtitleStyleChange?: (style: SubtitleBurnInStyle) => void;
  snapshotBusy: boolean;
  hasDeliverableSnapshot: boolean;
  onGenerateFullVideo: () => void;
  onOpenDeliverableReview: () => void;
  onSaveSnapshot: () => void;
  onOpenImagePicker: () => void;
  onOpenSheetPreview: () => void;
  onReloadProject: () => void;
  onMergePanelVideos: () => void;
  onPreviewVideo: (src: string, title?: string) => void;
  /** 路径 B：故事版工作区已负责生图，此处仅整页预览 + 一键成片 */
  fullSheetOnly?: boolean;
};

/** 成片区：工具条 + 分镜图/成片双栏（左只读预览，右视频播放器） */
export function StoryboardDeliverableSection({
  durationSec,
  panelVideoCount,
  videoAspectRatio,
  panelAspectRatio = "9:16",
  sheetPngUrl,
  sheet,
  references = [],
  productName,
  productHighlight,
  projectKeywords,
  videoUrl,
  hasSheetImages,
  canMergePanels,
  vidBusy,
  videoOverlayBusy,
  imageGenBusy,
  sheetPngBusy,
  mergeBusy,
  mergeBurnIn = false,
  mergeSubtitleStyle,
  onMergeBurnInChange,
  onMergeSubtitleStyleChange,
  snapshotBusy,
  hasDeliverableSnapshot,
  onGenerateFullVideo,
  onOpenDeliverableReview,
  onSaveSnapshot,
  onOpenImagePicker,
  onOpenSheetPreview,
  onReloadProject,
  onMergePanelVideos,
  onPreviewVideo,
  fullSheetOnly = false,
}: Props) {
  const resolvedVideo = isStoryboardVideoUrl(videoUrl) ? videoUrl!.trim() : null;
  const [mergeSettingsOpen, setMergeSettingsOpen] = useState(false);
  const showVideoGenerating = vidBusy || Boolean(videoOverlayBusy);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)] px-4 py-3">
        <p className="text-xs text-[var(--ecom-muted)]">
          {fullSheetOnly
            ? `一键成片 ${durationSec}s · 各镜分镜图与分镜脚本一并提交视频模型`
            : `整图成片 ${durationSec}s · 已生成 ${panelVideoCount} 镜单镜视频${canMergePanels ? " · 可合并" : ""}`}
        </p>
        <EcomIconToolbar>
          <EcomIconToolbarGroup label="同步">
            <EcomIconButton label="刷新项目" icon={RefreshCw} onClick={onReloadProject} />
          </EcomIconToolbarGroup>
          <EcomIconToolbarGroup label="交付">
            {hasDeliverableSnapshot ? (
              <EcomIconButton label="交付查阅" icon={Eye} onClick={onOpenDeliverableReview} />
            ) : null}
            <EcomIconButton
              label={snapshotBusy ? "保存中…" : "保存交付快照"}
              icon={Save}
              busy={snapshotBusy}
              disabled={snapshotBusy || !sheet}
              onClick={onSaveSnapshot}
            />
            {!fullSheetOnly ? (
              <EcomIconButton
                label="重新生图"
                icon={ImagePlus}
                disabled={!hasSheetImages}
                onClick={onOpenImagePicker}
              />
            ) : null}
            <EcomIconButton
              label={vidBusy ? "生成中…" : fullSheetOnly ? "一键成片" : "生成完整视频"}
              icon={Film}
              variant="accent"
              busy={vidBusy}
              disabled={!hasSheetImages || vidBusy}
              onClick={onGenerateFullVideo}
            />
          </EcomIconToolbarGroup>
        </EcomIconToolbar>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:items-stretch">
        <div className="flex min-h-0 min-w-0 flex-col">
          <StoryboardFullSheetCard
            label="完整分镜图"
            aspectRatio={videoAspectRatio}
            sheet={sheet}
            references={references}
            productName={productName}
            productHighlight={productHighlight}
            projectKeywords={projectKeywords}
            sheetPngUrl={sheetPngUrl}
            panelAspectRatio={panelAspectRatio}
            imageGenBusy={imageGenBusy}
            sheetPngBusy={sheetPngBusy}
            emptyHint={fullSheetOnly ? "请先在故事版工作区生成各镜分镜图" : "请先生成分镜图"}
            onPreview={
              sheet || sheetPngUrl?.trim() ? onOpenSheetPreview : undefined
            }
            onRegenerateImage={
              fullSheetOnly ? undefined : hasSheetImages ? onOpenImagePicker : undefined
            }
            onGenerateVideo={
              fullSheetOnly
                ? undefined
                : hasSheetImages && !vidBusy
                  ? onGenerateFullVideo
                  : undefined
            }
            onDownloadPng={
              sheetPngUrl?.trim()
                ? () => {
                    const a = document.createElement("a");
                    a.href = sheetPngUrl!.trim();
                    a.download = "storyboard-sheet.png";
                    a.target = "_blank";
                    a.rel = "noopener noreferrer";
                    a.click();
                  }
                : undefined
            }
            primaryActionLabel={
              fullSheetOnly || hasSheetImages ? undefined : "生成分镜图"
            }
            onPrimaryAction={
              fullSheetOnly || hasSheetImages ? undefined : onOpenImagePicker
            }
          />
        </div>

        <div className="flex min-h-0 min-w-0 flex-col">
          <StoryboardResultCard
            label="完整视频"
            aspectRatio={videoAspectRatio}
            videoSrc={resolvedVideo}
            emptyHint={
              fullSheetOnly
                ? "故事版 6 镜图就绪后，一键提交 Gateway 视频模型"
                : "整图成片或合并分镜视频"
            }
            busy={showVideoGenerating}
            matchSheetPreview={fullSheetOnly && hasSheetImages}
            disabled={!hasSheetImages && !canMergePanels}
            primaryActionLabel={
              hasSheetImages && !resolvedVideo
                ? fullSheetOnly
                  ? "一键成片"
                  : "整图成片"
                : undefined
            }
            onPrimaryAction={hasSheetImages && !resolvedVideo ? onGenerateFullVideo : undefined}
            secondaryActionLabel={canMergePanels ? "合并分镜视频" : undefined}
            onSecondaryAction={canMergePanels ? onMergePanelVideos : undefined}
            mergeBusy={mergeBusy}
            canMerge={canMergePanels}
            onMergePanels={canMergePanels ? onMergePanelVideos : undefined}
            onPreviewVideo={
              resolvedVideo ? () => onPreviewVideo(resolvedVideo, sheet?.overview.title) : undefined
            }
          />
        </div>
      </div>

      {canMergePanels ? (
        <div className="space-y-2 rounded-lg border border-[var(--ecom-divider)] bg-white px-4 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[var(--ecom-muted)]">
              <Clapperboard className="mr-1 inline h-3.5 w-3.5" />
              已有 {panelVideoCount} 个镜头视频可拼接
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onMergeBurnInChange && onMergeSubtitleStyleChange && mergeSubtitleStyle ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs text-[var(--ecom-primary)] hover:underline"
                  onClick={() => setMergeSettingsOpen((v) => !v)}
                >
                  合并设置
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition ${mergeSettingsOpen ? "rotate-180" : ""}`}
                  />
                </button>
              ) : null}
              <EcomIconButton
                label={mergeBusy ? "合并中…" : "合并分镜视频"}
                icon={Clapperboard}
                busy={mergeBusy}
                disabled={mergeBusy}
                onClick={onMergePanelVideos}
              />
            </div>
          </div>
          {mergeSettingsOpen &&
          onMergeBurnInChange &&
          onMergeSubtitleStyleChange &&
          mergeSubtitleStyle ? (
            <SubtitleBurnInFields
              variant="ecom-light"
              burnIn={mergeBurnIn}
              onBurnInChange={onMergeBurnInChange}
              style={mergeSubtitleStyle}
              onStyleChange={onMergeSubtitleStyleChange}
              disabled={mergeBusy}
              burnInLabel="合并时烧录台词字幕"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
