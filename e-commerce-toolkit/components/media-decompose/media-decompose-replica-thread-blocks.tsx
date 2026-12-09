"use client";

import { ChevronDown, ChevronUp, ImageIcon, Loader2, Save, Sparkles, UserRound } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { EcomRefUploadCard } from "@/components/media/ecom-ref-upload-card";
import { EcomMediaGeneratingBusy } from "@/components/media/ecom-media-generating-busy";
import { EcomButtonSecondary } from "@/components/ui/ecom-button";
import type { ReplicaVoiceoverDraft } from "@/lib/media-decompose-replica-workflow";
import {
  findReplicaSlotRef,
  listReplicaSlotRefs,
} from "@/lib/media-decompose-replica-refs";
import {
  listReplicaAssetPlanSlots,
  replicaAssetCategoryTitle,
  replicaAssetSlotToken,
  type ReplicaAssetCategory,
  type ReplicaAssetPlan,
  type ReplicaAssetPlanSlot,
} from "@/lib/replica-asset-plan";
import { IMAGE_UPLOAD_DROP_HINT } from "@/lib/image-upload-utils";
import type { SeedVideoReference } from "@/lib/seed-video-types";
import { cn } from "@/lib/utils";

type RefSlotProps = {
  label: string;
  url?: string;
  previewUrl?: string;
  uploading?: boolean;
  generating?: boolean;
  required?: boolean;
};

function ReplicaRefSlot({
  label,
  url,
  previewUrl,
  uploading,
  generating,
  required,
}: RefSlotProps) {
  const displayUrl = url?.trim() || previewUrl;
  const busy = uploading || generating;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <p className="text-[11px] font-medium text-[var(--ecom-muted)]">
        {label}
        {required ? <span className="text-[#c0392b]"> *</span> : null}
      </p>
      <div
        className={cn(
          "relative aspect-[3/4] w-full max-w-[9.5rem] overflow-hidden rounded-xl border bg-[var(--ecom-media-well-bg)]",
          displayUrl ? "border-[var(--ecom-border-soft)]" : "border-dashed border-[#c7c7cc]",
          busy && "ecom-media-generating-sweep",
        )}
        aria-busy={busy || undefined}
      >
        {displayUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={displayUrl} alt={label} className="size-full object-cover" />
            {busy ? (
              <EcomMediaGeneratingBusy
                label={generating ? "AI 生成中…" : "上传中…"}
              />
            ) : null}
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1.5 px-2 text-center">
            <ImageIcon className="h-6 w-6 text-[#aeaeb2]" aria-hidden />
            <span className="text-[10px] leading-tight text-[var(--ecom-subtle)]">待上传</span>
          </div>
        )}
      </div>
    </div>
  );
}

type RefGridProps = {
  modelUrl?: string;
  productUrl?: string;
  modelPreviewUrl?: string;
  productPreviewUrl?: string;
  uploadingRole?: "model" | "product" | null;
  modelGenerating?: boolean;
};

/** 内容区 · 模特 / 产品参考图占位（旧版两槽） */
export function ReplicaRefSlotGrid({
  modelUrl,
  productUrl,
  modelPreviewUrl,
  productPreviewUrl,
  uploadingRole,
  modelGenerating,
}: RefGridProps) {
  return (
    <div className="rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-4">
      <p className="mb-3 text-xs font-semibold text-[var(--ecom-ink)]">复刻参考图</p>
      <div className="flex flex-wrap gap-4">
        <ReplicaRefSlot
          label="模特 @图片1"
          url={modelUrl}
          previewUrl={modelPreviewUrl}
          uploading={uploadingRole === "model" && !modelGenerating}
          generating={modelGenerating}
          required
        />
        <ReplicaRefSlot
          label="产品 @图片2"
          url={productUrl}
          previewUrl={productPreviewUrl}
          uploading={uploadingRole === "product"}
          required
        />
      </div>
    </div>
  );
}

type AssetPlanGridProps = {
  plan: ReplicaAssetPlan;
  references: SeedVideoReference[];
  activeSlotId?: string | null;
  uploadingSlotId?: string | null;
  uploadProgress?: number | null;
  uploadProgressLabel?: string;
  onActiveSlotChange?: (slotId: string) => void;
  onUploadSlot?: (slot: ReplicaAssetPlanSlot, files: File[]) => void;
  onRemoveSlot?: (slot: ReplicaAssetPlanSlot, refId: string) => void;
  onOpenAssetPicker?: (slot: ReplicaAssetPlanSlot) => void;
  onOpenModelLibrary?: (slot: ReplicaAssetPlanSlot) => void;
  slotInputRef?: (slotId: string, el: HTMLInputElement | null) => void;
  disabled?: boolean;
  supportsAssets?: boolean;
  supportsModelLibrary?: boolean;
};

const REF_TOOLBAR_BTN_CLASS = "h-7 px-2 text-[10px]";

/** 四槽复刻方案 · 全身人物/产品/道具/场景（对齐 EcomRefUploadCard 上传交互） */
export function ReplicaAssetPlanGrid({
  plan,
  references,
  activeSlotId,
  uploadingSlotId,
  uploadProgress,
  uploadProgressLabel,
  onActiveSlotChange,
  onUploadSlot,
  onRemoveSlot,
  onOpenAssetPicker,
  onOpenModelLibrary,
  slotInputRef,
  disabled,
  supportsAssets,
  supportsModelLibrary,
}: AssetPlanGridProps) {
  const slotInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const sections = useMemo(() => {
    const groups: Array<{ category: ReplicaAssetCategory; slots: ReplicaAssetPlanSlot[] }> = [
      { category: "character", slots: plan.characters },
      { category: "product", slots: plan.products },
      { category: "prop", slots: plan.props },
      { category: "scene", slots: plan.scenes },
    ];
    return groups.filter((g) => g.slots.length > 0);
  }, [plan]);

  if (sections.length === 0) return null;

  return (
    <div className="rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-4">
      <p className="mb-1 text-xs font-semibold text-[var(--ecom-ink)]">复刻资产方案</p>
      <p className="mb-3 text-[11px] text-[var(--ecom-muted)]">
        按拆解结果列出全身人物 / 产品 / 道具 / 场景；支持上传、粘贴、拖入与「我的资产」。上传即 replace（Prompt 用 @token），不上传则 inherit 原片描述。
        {IMAGE_UPLOAD_DROP_HINT}
      </p>
      <div className="space-y-4">
        {sections.map(({ category, slots }) => (
          <div key={category}>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--ecom-muted)]">
              {replicaAssetCategoryTitle(category)}
            </p>
            <div className="space-y-3">
              {slots.map((slot) => {
                const ref = findReplicaSlotRef(references, slot.id);
                const uploading = uploadingSlotId === slot.id;
                const title = `${slot.label} ${replicaAssetSlotToken(slot)}`;
                return (
                  <div key={slot.id} className="max-w-xl">
                    <EcomRefUploadCard
                      title={title}
                      suggested={activeSlotId === slot.id}
                      listenPaste={false}
                      items={
                        ref?.ossUrl?.trim()
                          ? [
                              {
                                id: ref.id,
                                ossUrl: ref.ossUrl,
                                label: slot.label,
                              },
                            ]
                          : []
                      }
                      emptyHint={`${slot.description || "（原片无描述）"} · 可选上传，否则沿用原片`}
                      busy={disabled}
                      uploadProgress={uploading ? uploadProgress : null}
                      uploadProgressLabel={uploading ? uploadProgressLabel : undefined}
                      onUploadFiles={(files) => onUploadSlot?.(slot, files)}
                      onOpenFilePicker={() => {
                        onActiveSlotChange?.(slot.id);
                        slotInputRefs.current[slot.id]?.click();
                      }}
                      onMouseEnterCard={() => onActiveSlotChange?.(slot.id)}
                      onOpenAssetPicker={
                        supportsAssets && onOpenAssetPicker
                          ? () => {
                              onActiveSlotChange?.(slot.id);
                              onOpenAssetPicker(slot);
                            }
                          : undefined
                      }
                      onRemove={
                        ref && onRemoveSlot ? (id) => onRemoveSlot(slot, id) : undefined
                      }
                      removeLabel={`删除${slot.label}`}
                      onTitleClick={() => onActiveSlotChange?.(slot.id)}
                      inputRef={(el) => {
                        slotInputRefs.current[slot.id] = el;
                        slotInputRef?.(slot.id, el);
                      }}
                      toolbarPrefix={
                        category === "character" && supportsModelLibrary && onOpenModelLibrary ? (
                          <EcomButtonSecondary
                            size="sm"
                            type="button"
                            disabled={disabled}
                            className={REF_TOOLBAR_BTN_CLASS}
                            onClick={() => {
                              onActiveSlotChange?.(slot.id);
                              onOpenModelLibrary(slot);
                            }}
                          >
                            <UserRound className="h-3 w-3 shrink-0" />
                            模特库
                          </EcomButtonSecondary>
                        ) : undefined
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {listReplicaSlotRefs(references).length > 0 ? (
        <p className="mt-3 text-[10px] text-[var(--ecom-primary)]">
          已上传 {listReplicaSlotRefs(references).length} 张替换图；未上传槽位将沿用原片文字描述。
        </p>
      ) : (
        <p className="mt-3 text-[10px] text-[var(--ecom-subtle)]">尚未上传替换图，可直接生成脚本（全部 inherit）。</p>
      )}
    </div>
  );
}

type ProductBriefCardProps = {
  value: string;
  onChange: (value: string) => void;
  onSave: () => void | Promise<void>;
  onRecognize?: () => void | Promise<void>;
  saving?: boolean;
  recognizing?: boolean;
  disabled?: boolean;
  recognizeDisabled?: boolean;
  dirty?: boolean;
};

/** 内容区 · 产品描述（识产品结果可编辑保存） */
export function ReplicaProductBriefCard({
  value,
  onChange,
  onSave,
  onRecognize,
  saving,
  recognizing,
  disabled,
  recognizeDisabled,
  dirty,
}: ProductBriefCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-4",
        recognizing && "ecom-media-generating-sweep",
      )}
      aria-busy={recognizing || undefined}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[var(--ecom-ink)]">产品描述</p>
          <p className="text-[11px] text-[var(--ecom-muted)]">
            根据产品图 AI 识别，或结合已填文字润色补全；确认后保存并用于生成复刻脚本。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {onRecognize ? (
            <EcomButtonSecondary
              size="sm"
              type="button"
              disabled={disabled || saving || recognizing || recognizeDisabled}
              className="h-7 px-2 text-[10px]"
              onClick={() => void onRecognize()}
            >
              {recognizing ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3 shrink-0" />
              )}
              AI 识别产品
            </EcomButtonSecondary>
          ) : null}
          <EcomButtonSecondary
            size="sm"
            type="button"
            disabled={disabled || saving || recognizing || !dirty}
            className="h-7 px-2 text-[10px]"
            onClick={() => void onSave()}
          >
            {saving ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
            ) : (
              <Save className="h-3 w-3 shrink-0" />
            )}
            保存
          </EcomButtonSecondary>
        </div>
      </div>
      <div className="relative">
        <textarea
          value={value}
          disabled={disabled || saving || recognizing}
          rows={6}
          placeholder="例如：产品：驼色无袖收腰大摆长款连衣裙&#10;品类：女装/连衣裙&#10;材质/工艺：…"
          className="w-full resize-y rounded-lg border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream-muted)] px-3 py-2.5 text-sm leading-relaxed text-[var(--ecom-ink)] outline-none placeholder:text-[var(--ecom-subtle)] focus:border-[var(--ecom-outline-border)] focus:bg-white focus:ring-2 focus:ring-[var(--ecom-ink)]/15 disabled:opacity-60"
          onChange={(e) => onChange(e.target.value)}
        />
        {recognizing ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-white/70 backdrop-blur-[1px]">
            <div className="flex items-center gap-2 rounded-full border border-[var(--ecom-divider)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--ecom-ink)] shadow-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ecom-chrome-accent)]" />
              AI 识产品中…
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type SellingPointsCardProps = {
  value: string;
  onChange: (value: string) => void;
  onSave?: () => void | Promise<void>;
  onGenerate?: () => void | Promise<void>;
  onGenerateVoiceover?: () => void | Promise<void>;
  saving?: boolean;
  generating?: boolean;
  voiceoverGenerating?: boolean;
  disabled?: boolean;
  generateDisabled?: boolean;
  voiceoverDisabled?: boolean;
  dirty?: boolean;
  showVoiceover?: boolean;
  /** 原片拆解中的产品/服装描述，仅展示为参考 */
  decomposeHint?: string;
};

/** 内容区 · 卖点（可选单行/短段） */
export function ReplicaSellingPointsCard({
  value,
  onChange,
  onSave,
  onGenerate,
  onGenerateVoiceover,
  saving,
  generating,
  voiceoverGenerating,
  disabled,
  generateDisabled,
  voiceoverDisabled,
  dirty,
  showVoiceover = false,
  decomposeHint,
}: SellingPointsCardProps) {
  const generateLabel = value.trim() ? "AI 润色卖点" : "AI 生成卖点";
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-4",
        generating && "ecom-media-generating-sweep",
      )}
      aria-busy={generating || voiceoverGenerating || undefined}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[var(--ecom-ink)]">卖点</p>
          <p className="text-[11px] text-[var(--ecom-muted)]">
            描述<strong>你上传的替换产品</strong>的卖点（非拆解原片文案）。可手动填写，或上传产品图后点「AI
            生成卖点」；与拆解无关的旧内容请清空。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {onGenerate ? (
            <EcomButtonSecondary
              size="sm"
              type="button"
              disabled={disabled || saving || generating || voiceoverGenerating || generateDisabled}
              className="h-7 px-2 text-[10px]"
              onClick={() => void onGenerate()}
            >
              {generating ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3 shrink-0" />
              )}
              {generateLabel}
            </EcomButtonSecondary>
          ) : null}
          {showVoiceover && onGenerateVoiceover ? (
            <EcomButtonSecondary
              size="sm"
              type="button"
              disabled={
                disabled || saving || generating || voiceoverGenerating || voiceoverDisabled
              }
              className="h-7 px-2 text-[10px]"
              onClick={() => void onGenerateVoiceover()}
            >
              {voiceoverGenerating ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3 shrink-0" />
              )}
              AI 口播方案
            </EcomButtonSecondary>
          ) : null}
          {onSave ? (
            <EcomButtonSecondary
              size="sm"
              type="button"
              disabled={disabled || saving || generating || voiceoverGenerating || !dirty}
              className="h-7 px-2 text-[10px]"
              onClick={() => void onSave()}
            >
              {saving ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Save className="h-3 w-3 shrink-0" />
              )}
              保存
            </EcomButtonSecondary>
          ) : null}
        </div>
      </div>
      {decomposeHint?.trim() && !value.trim() ? (
        <p className="mb-2 text-[10px] leading-relaxed text-[var(--ecom-subtle)]">
          原片拆解 · 产品/服装描述（仅供参考，非卖点）：{decomposeHint.trim()}
        </p>
      ) : null}
      <input
        type="text"
        value={value}
        disabled={disabled || saving || generating || voiceoverGenerating}
        placeholder={
          decomposeHint?.trim()
            ? "填写你上传替换产品的卖点；或点 AI 生成卖点"
            : "例如：轻薄透气、莫兰迪配色、通勤百搭（可不填）"
        }
        className="w-full rounded-lg border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream-muted)] px-3 py-2 text-sm text-[var(--ecom-ink)] outline-none placeholder:text-[var(--ecom-subtle)] focus:border-[var(--ecom-outline-border)] focus:bg-white focus:ring-2 focus:ring-[var(--ecom-ink)]/15 disabled:opacity-60"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** 内容区 · AI 口播方案（默认折叠，展开为紧凑列表） */
export function ReplicaVoiceoverDraftCard({
  draft,
}: {
  draft: ReplicaVoiceoverDraft;
}) {
  const [expanded, setExpanded] = useState(false);
  const filledCount = useMemo(
    () => draft.shots.filter((s) => s.voiceover.trim()).length,
    [draft.shots],
  );
  const preview = useMemo(() => {
    const first = draft.shots.find((s) => s.voiceover.trim());
    return first?.voiceover.trim() ?? "";
  }, [draft.shots]);

  return (
    <div className="rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] px-3 py-2.5">
      <button
        type="button"
        className="flex w-full items-start gap-2 text-left"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <p className="text-xs font-semibold text-[var(--ecom-ink)]">AI 口播方案</p>
            <span className="text-[10px] text-[var(--ecom-subtle)]">
              {filledCount}/{draft.shots.length} 段
            </span>
          </div>
          {!expanded && preview ? (
            <p className="mt-0.5 truncate text-[11px] leading-snug text-[var(--ecom-muted)]">{preview}</p>
          ) : !expanded ? (
            <p className="mt-0.5 text-[10px] text-[var(--ecom-subtle)]">点击展开各段口播</p>
          ) : null}
        </div>
        {expanded ? (
          <ChevronUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ecom-subtle)]" aria-hidden />
        ) : (
          <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ecom-subtle)]" aria-hidden />
        )}
      </button>
      {expanded ? (
        <div
          className={cn(
            "mt-2 max-h-36 overflow-y-auto rounded-lg border border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)]",
            "divide-y divide-[#ececef]",
          )}
        >
          {draft.shots.map((row) => (
            <div key={row.index} className="flex gap-2 px-2 py-1.5 text-[11px] leading-snug">
              <span className="w-7 shrink-0 font-medium tabular-nums text-[var(--ecom-subtle)]">
                段{row.index}
              </span>
              <span className="min-w-0 flex-1 text-[var(--ecom-ink)]">
                {row.voiceover.trim() || "—"}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      <p className="mt-1.5 text-[10px] leading-snug text-[#aeaeb2]">
        生成复刻脚本后，可在分镜表口播列「应用新口播」。
      </p>
    </div>
  );
}

type AttachmentTileProps = {
  url: string;
  label?: string;
  status?: "uploading" | "done" | "error";
};

/** 对话气泡内 · 图片附件（含上传态） */
export function ReplicaAttachmentTile({ url, label, status }: AttachmentTileProps) {
  const uploading = status === "uploading";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-black/10 bg-black/5",
        uploading && "ecom-media-generating-sweep",
      )}
      aria-busy={uploading || undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={label ?? "图片"} className="max-h-36 max-w-[11rem] object-cover" />
      {uploading ? <EcomMediaGeneratingBusy label="上传中…" /> : null}
      {label ? (
        <p className="px-2 py-1 text-[10px] leading-tight text-[var(--ecom-muted)]">{label}</p>
      ) : null}
    </div>
  );
}
