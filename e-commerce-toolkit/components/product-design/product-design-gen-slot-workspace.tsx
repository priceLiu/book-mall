"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { FileText, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EcomMediaGeneratingBusy } from "@/components/media/ecom-media-generating-busy";
import {
  ECOM_WORKSPACE_RESULT_GRID_CLASS,
  ecomWorkspaceResultShellClass,
} from "@/lib/ecom-workspace-result-grid";
import { isProductDesignBrandMarkSlot } from "@/lib/media/ecom-media-display-spec";
import { EcomSlotImageHoverActions } from "@/components/media/ecom-slot-image-hover-actions";
import { productDesignGenSlotExportWidth } from "@/lib/product-design-gen-slot-layout";

const ProductDesignGenSlotEditDialog = dynamic(
  () =>
    import("@/components/product-design/product-design-gen-slot-edit-dialog").then(
      (m) => m.ProductDesignGenSlotEditDialog,
    ),
  { ssr: false },
);
import { ProductDesignPromptDialog } from "@/components/product-design/product-design-prompt-dialog";
import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";
import { buildProductDesignPromptMentionRefs } from "@/lib/product-design-mention-refs";
import { useDialogs } from "@/components/dialogs/dialog-provider";
import {
  appendProductDesignImagePlan,
  deriveProductDesignImagePlan,
  patchProductDesignImagePlan,
  updateProductDesignProject,
} from "@/lib/ecom-product-design-api";
import type {
  ImageGenPlanItem,
  ProductDesignDetailPage,
  ProductDesignMainImage,
  ProductDesignProject,
} from "@/lib/product-design-types";
import {
  isProductDesignPlanPromptReady,
  productDesignPlanPromptForSave,
  productDesignPlanPromptForUi,
} from "@/lib/product-design-plan-prompt";
import { getImageGenPlan } from "@/lib/product-design-workflow";
import {
  productDesignCssAspectRatio,
  productDesignRatioClass,
} from "@/lib/product-design-ratio-display";
import { cn } from "@/lib/utils";

export type GenSlotRow = {
  index: number;
  title: string;
  purpose?: string;
  prompt: string;
  imageUrl?: string;
  assetId?: string;
  /** 用户手改过 Prompt：重新拆解时会被保留 */
  promptEdited?: boolean;
  slotCopy?: string;
  copyOverlay?: ProductDesignMainImage["copy_overlay"];
};

type Props = {
  project: ProductDesignProject;
  target: "main" | "detail";
  ratio: string;
  title: string;
  disabled?: boolean;
  mode: "decompose" | "derive";
  onProjectChange: () => void | Promise<void>;
  /** 保存 plan 后直接用 PATCH 返回体更新项目，避免 reload 与 Step4 同步抢写 */
  onProjectPatched?: (project: ProductDesignProject) => void | Promise<void>;
  onRequestAnalyze?: () => void | Promise<void>;
  onGenerate: (indexes: number[]) => void | Promise<void>;
  cardGeneratingFor: (index: number) => boolean;
  beforeSlots?: React.ReactNode;
  onPreview?: (index: number) => void;
  onDownload?: (index: number) => void;
  onGoToVideo?: (index: number) => void;
  /** 打开/关闭 Prompt 弹层时通知父级（用于关闭大图预览等底层浮层） */
  onPromptEditorOpenChange?: (open: boolean) => void;
};

function mergeGenSlots(project: ProductDesignProject, target: "main" | "detail"): GenSlotRow[] {
  const design = project.design;
  if (!design) return [];

  const plan = getImageGenPlan(project, target);
  const slots =
    target === "main" ? design.mainImages : design.detailPages;

  if (plan?.items.length) {
    return plan.items.map((item) => {
      const slot = slots.find((s) => s.index === item.index);
      return {
        index: item.index,
        title: item.title,
        purpose: item.purpose,
        prompt: productDesignPlanPromptForUi(item.prompt),
        imageUrl: slot?.imageUrl,
        assetId: slot?.assetId,
        promptEdited: slot?.promptEdited,
        slotCopy: slot?.slot_copy ?? (target === "main" && slot && "layers" in slot ? slot.layers?.title : slot && "title" in slot ? slot.title : undefined),
        copyOverlay: slot?.copy_overlay,
      };
    });
  }

  return slots.map((slot) => {
    if (target === "main") {
      const m = slot as ProductDesignMainImage;
      return {
        index: m.index,
        title: m.layers?.title || `主图 ${m.index}`,
        purpose: m.purpose,
        prompt: m.genPrompt ?? "",
        imageUrl: m.imageUrl,
        assetId: m.assetId,
        promptEdited: m.promptEdited,
        slotCopy: m.slot_copy ?? m.layers?.title,
        copyOverlay: m.copy_overlay,
      };
    }
    const d = slot as ProductDesignDetailPage;
    return {
      index: d.index,
      title: d.title || `详情 ${d.index}`,
      purpose: d.purpose,
      prompt: d.genPrompt ?? "",
      imageUrl: d.imageUrl,
      assetId: d.assetId,
      promptEdited: d.promptEdited,
      slotCopy: d.slot_copy ?? d.title,
      copyOverlay: d.copy_overlay,
    };
  });
}

function emptyPlanItem(index: number, target: "main" | "detail"): ImageGenPlanItem {
  return {
    index,
    title: target === "main" ? `主图 ${index}` : `详情 ${index}`,
    purpose: "",
    prompt: "",
  };
}

function buildPlanItemsFromRows(
  nextRows: GenSlotRow[],
  label: string,
  plan: ReturnType<typeof getImageGenPlan>,
): ImageGenPlanItem[] | null {
  if (nextRows.length === 0) return null;
  const styleSliceByIndex = new Map(
    plan?.items.map((item) => [item.index, item.styleSliceOssUrl]) ?? [],
  );
  const items: ImageGenPlanItem[] = [];
  for (const row of nextRows) {
    const item: ImageGenPlanItem = {
      index: row.index,
      title: row.title.trim() || `${label} ${row.index}`,
      purpose: row.purpose?.trim() || undefined,
      prompt: productDesignPlanPromptForSave(row.prompt),
    };
    const slice = styleSliceByIndex.get(row.index);
    if (slice) item.styleSliceOssUrl = slice;
    items.push(item);
  }
  return items;
}


export function ProductDesignGenSlotWorkspace({
  project,
  target,
  ratio,
  title,
  disabled,
  mode,
  onProjectChange,
  onProjectPatched,
  onRequestAnalyze,
  onGenerate,
  cardGeneratingFor,
  beforeSlots,
  onPreview,
  onDownload,
  onGoToVideo,
  onPromptEditorOpenChange,
}: Props) {
  const { alert, doubleConfirm } = useDialogs();
  const [busy, setBusy] = useState<string | null>(null);
  const [rows, setRows] = useState<GenSlotRow[]>(() => mergeGenSlots(project, target));
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [promptDialogIndex, setPromptDialogIndex] = useState<number | null>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const rowsSyncLockRef = useRef(0);

  useEffect(() => {
    if (rowsSyncLockRef.current > 0) return;
    setRows(mergeGenSlots(project, target));
  }, [project, target, project.design?.imageGenPlans, project.design?.mainImages, project.design?.detailPages]);

  const label = target === "main" ? "主图" : "详情屏";
  const doneCount = rows.filter((r) => r.imageUrl).length;
  const editedCount = rows.filter((r) => r.promptEdited).length;
  const promptDialogRow =
    promptDialogIndex != null
      ? rows.find((r) => r.index === promptDialogIndex) ?? null
      : null;
  const promptMentionRefs = useMemo(
    () => buildProductDesignPromptMentionRefs(project, target),
    [project, target],
  );

  const saveRows = useCallback(
    async (nextRows: GenSlotRow[], opts?: { quiet?: boolean }) => {
      const plan = getImageGenPlan(project, target);
      const items = buildPlanItemsFromRows(nextRows, label, plan);
      if (!items) {
        if (!opts?.quiet) {
          await alert({
            title: "无法保存",
            message: "至少需要保留 1 个出图槽位。",
            variant: "error",
          });
        }
        return;
      }
      if (!opts?.quiet) setBusy("正在保存…");
      try {
        const { project: updated } = await patchProductDesignImagePlan(project.id, {
          target,
          items,
        });
        if (onProjectPatched) {
          await onProjectPatched(updated);
        } else if (opts?.quiet) {
          void onProjectChange();
        } else {
          await onProjectChange();
        }
        if (rowsSyncLockRef.current === 0) {
          setRows(mergeGenSlots(updated, target));
        }
      } catch (e) {
        await alert({
          title: "保存失败",
          message: e instanceof Error ? e.message : "未知错误",
          variant: "error",
        });
        throw e;
      } finally {
        if (!opts?.quiet) setBusy(null);
      }
    },
    [alert, label, onProjectChange, onProjectPatched, project, target],
  );

  const runDerive = useCallback(async () => {
    setBusy("正在从文案生成 Prompt…");
    try {
      await deriveProductDesignImagePlan(project.id, { target });
      await onProjectChange();
    } catch (e) {
      await alert({
        title: "生成草稿失败",
        message: e instanceof Error ? e.message : "未知错误",
        variant: "error",
      });
    } finally {
      setBusy(null);
    }
  }, [alert, onProjectChange, project.id, target]);

  const handleAnalyze = useCallback(async () => {
    if (onRequestAnalyze) {
      await onRequestAnalyze();
      return;
    }
    await runDerive();
  }, [onRequestAnalyze, runDerive]);

  const toggleSelect = (index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === rows.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(rows.map((r) => r.index)));
    }
  };

  const selectedIndexes = useMemo(
    () => rows.filter((r) => selected.has(r.index)).map((r) => r.index),
    [rows, selected],
  );

  const selectedSlotCount = selectedIndexes.length;
  const promptReadyCount = rows.filter((r) =>
    isProductDesignPlanPromptReady(r.prompt),
  ).length;
  const selectedImageGenCount = rows.filter(
    (r) => selected.has(r.index) && isProductDesignPlanPromptReady(r.prompt),
  ).length;

  const handleGenerateSelected = async () => {
    const current = rowsRef.current;
    const indexes = current
      .filter((r) => selected.has(r.index) && isProductDesignPlanPromptReady(r.prompt))
      .map((r) => r.index);
    if (selectedSlotCount === 0) {
      await alert({
        title: "无法出图",
        message: "请先勾选要生成的点位。",
        variant: "error",
      });
      return;
    }
    if (indexes.length === 0) {
      await alert({
        title: "无法出图",
        message: "所选点位还没有生图 Prompt，请先编辑 Prompt 或重新分析。",
        variant: "error",
      });
      return;
    }
    await saveRows(current, { quiet: true });
    await onGenerate(indexes);
  };

  const handleGenerateOne = async (index: number) => {
    const row = rowsRef.current.find((r) => r.index === index);
    if (!row || !isProductDesignPlanPromptReady(row.prompt)) {
      await alert({
        title: "无法出图",
        message: "请先填写本条生图 Prompt。",
        variant: "error",
      });
      return;
    }
    await saveRows(rowsRef.current, { quiet: true });
    await onGenerate([index]);
  };

  const updateRow = (index: number, patch: Partial<GenSlotRow>) => {
    setRows((prev) =>
      prev.map((row) => (row.index === index ? { ...row, ...patch } : row)),
    );
  };

  const commitPrompt = (index: number, prompt: string) => {
    const next = rowsRef.current.map((row) =>
      row.index === index ? { ...row, prompt, promptEdited: true } : row,
    );
    setRows(next);
    void saveRows(next);
  };

  const commitSlotLayout = async (
    index: number,
    prompt: string,
    extras?: {
      slotCopy?: string;
      copyOverlay?: ProductDesignMainImage["copy_overlay"];
    },
    composedImageUrl?: string,
  ) => {
    const next = rowsRef.current.map((row) =>
      row.index === index
        ? {
            ...row,
            prompt,
            promptEdited: true,
            slotCopy: extras?.slotCopy ?? row.slotCopy,
            copyOverlay: extras?.copyOverlay ?? row.copyOverlay,
            ...(composedImageUrl ? { imageUrl: composedImageUrl } : {}),
          }
        : row,
    );
    setRows(next);
    await saveRows(next, { quiet: true });
    const design = project.design;
    if (!design) return;
    if (target === "main") {
      const mainImages = design.mainImages.map((m) =>
        m.index === index
          ? {
              ...m,
              genPrompt: prompt,
              promptEdited: true,
              ...(composedImageUrl ? { imageUrl: composedImageUrl } : {}),
              ...(extras?.slotCopy
                ? { slot_copy: extras.slotCopy.trim(), layers: { ...m.layers, title: extras.slotCopy.trim() } }
                : {}),
              ...(extras?.copyOverlay ? { copy_overlay: extras.copyOverlay } : {}),
            }
          : m,
      );
      await updateProductDesignProject(project.id, { designPatch: { mainImages } });
    } else {
      const detailPages = design.detailPages.map((d) =>
        d.index === index
          ? {
              ...d,
              genPrompt: prompt,
              promptEdited: true,
              ...(composedImageUrl ? { imageUrl: composedImageUrl } : {}),
              ...(extras?.slotCopy ? { slot_copy: extras.slotCopy.trim(), title: extras.slotCopy.trim() } : {}),
              ...(extras?.copyOverlay ? { copy_overlay: extras.copyOverlay } : {}),
            }
          : d,
      );
      await updateProductDesignProject(project.id, { designPatch: { detailPages } });
    }
    await onProjectChange();
  };

  const removeRow = async (index: number) => {
    if (rows.length <= 1) {
      await alert({
        title: "无法删除",
        message: "至少需要保留 1 个槽位。",
        variant: "error",
      });
      return;
    }
    const row = rows.find((r) => r.index === index);
    const ok = await doubleConfirm({
      title: `删除${label} #${index}`,
      message: `将删除「${row?.title ?? index}」的 Prompt 与占位。`,
      secondTitle: "不可恢复",
      secondMessage: row?.imageUrl
        ? "删除后槽位与 Prompt 不可恢复；已出图文件仍在资产库中。"
        : "删除后槽位与 Prompt 不可恢复。",
    });
    if (!ok) return;
    const next = rows
      .filter((r) => r.index !== index)
      .map((r, i) => ({ ...r, index: i + 1 }));
    setRows(next);
    await saveRows(next);
  };

  const workspaceDisabled = Boolean(disabled) || Boolean(busy);

  return (
    <section
      id={target === "main" ? "pdt-gen-slots-main" : "pdt-gen-slots-detail"}
      className="scroll-mt-20 rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] px-4 py-4"
    >
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-[var(--ecom-ink)]">{title}</h3>
        <p className="mt-0.5 text-[11px] text-[var(--ecom-muted)]">
          勾选点位后点「生图」批量出图；格子内可编辑 Prompt，已出图悬停可预览、下载与重新生成。
          {rows.length > 0 ? (
            <span className="ml-1">
              已出 {doneCount}/{rows.length}
            </span>
          ) : null}
          {editedCount > 0 ? (
            <span className="ml-1 text-[var(--ecom-ink)]">
              · 已手改 {editedCount} 条，重新分析时保留
            </span>
          ) : null}
        </p>
      </div>

      {beforeSlots}

      {rows.length === 0 && !busy ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-[var(--ecom-subtle)]">
            {mode === "decompose"
              ? "上传参考图并（可选）填写意图后，点击「分析」生成 Prompt 与占位。"
              : "完成 Step 文案后，点击「从文案生成草稿」。"}
          </p>
          <EcomButtonSecondary
            size="sm"
            type="button"
            disabled={workspaceDisabled}
            onClick={() => void handleAnalyze()}
          >
            {busy?.includes("Prompt") || busy?.includes("拆解") ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
            )}
            {mode === "decompose" ? "分析" : "从文案生成草稿"}
          </EcomButtonSecondary>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--ecom-muted)]">
              <input
                type="checkbox"
                className="rounded border-[var(--ecom-border-soft)]"
                checked={selected.size === rows.length && rows.length > 0}
                onChange={toggleSelectAll}
                disabled={workspaceDisabled}
              />
              全选
            </label>
            <EcomButtonSecondary
              size="sm"
              type="button"
              disabled={workspaceDisabled}
              onClick={() => void handleAnalyze()}
            >
              {busy?.includes("Prompt") || busy?.includes("拆解") ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
              )}
              {mode === "decompose" ? "重新分析" : "重新生成草稿"}
            </EcomButtonSecondary>
            <EcomButtonPrimary
              size="sm"
              type="button"
              disabled={workspaceDisabled || selectedImageGenCount === 0}
              onClick={() => void handleGenerateSelected()}
            >
              {`生图（${selectedImageGenCount}）`}
            </EcomButtonPrimary>
          </div>
          <p className="mb-3 text-[11px] text-[var(--ecom-subtle)]">
            已选 {selectedSlotCount}/{rows.length} 个点位 · 提示词 {promptReadyCount}/
            {rows.length}
            {selectedSlotCount > 0 && selectedImageGenCount < selectedSlotCount
              ? " · 出图时将跳过无 Prompt 的勾选点位"
              : ""}
          </p>
        </>
      ) : null}

      <div className={ECOM_WORKSPACE_RESULT_GRID_CLASS}>
        {rows.map((row) => {
          const generating = cardGeneratingFor(row.index);
          const rowLocked = generating;
          return (
            <article
              key={row.index}
              className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)]"
            >
              <div className="flex items-center gap-1.5 border-b border-[#f0f0f2] px-2.5 py-1.5">
                <input
                  type="checkbox"
                  className="rounded border-[var(--ecom-border-soft)]"
                  checked={selected.has(row.index)}
                  onChange={() => toggleSelect(row.index)}
                  disabled={workspaceDisabled || rowLocked}
                />
                <span className="shrink-0 text-[10px] font-semibold text-[var(--ecom-subtle)]">
                  #{row.index}
                </span>
                <input
                  className="min-w-0 flex-1 rounded border border-[var(--ecom-divider)] px-1.5 py-0.5 text-[11px] font-medium"
                  value={row.title}
                  disabled={workspaceDisabled || rowLocked}
                  onChange={(e) => updateRow(row.index, { title: e.target.value })}
                  onBlur={() => void saveRows(rowsRef.current)}
                />
                {rows.length > 1 ? (
                  <button
                    type="button"
                    className="shrink-0 rounded p-0.5 text-[var(--ecom-subtle)] hover:bg-[var(--ecom-parchment)] hover:text-red-600"
                    disabled={workspaceDisabled || rowLocked}
                    onClick={() => void removeRow(row.index)}
                    aria-label="删除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {row.purpose ? (
                <p className="line-clamp-2 border-b border-[#f0f0f2] px-2.5 py-1 text-[10px] leading-snug text-[var(--ecom-subtle)]">
                  {row.purpose}
                </p>
              ) : null}

              <GenSlotPreview
                ratio={ratio}
                label={label}
                slotTitle={row.title}
                slotPurpose={row.purpose}
                index={row.index}
                imageUrl={row.imageUrl}
                generating={generating}
                disabled={rowLocked}
                showVideo={target === "main" && Boolean(row.assetId && onGoToVideo)}
                onEditPrompt={() => {
                  setPromptDialogIndex(row.index);
                  onPromptEditorOpenChange?.(true);
                }}
                onGenerate={() => void handleGenerateOne(row.index)}
                onPreview={onPreview ? () => onPreview(row.index) : undefined}
                onDownload={onDownload ? () => onDownload(row.index) : undefined}
                onGoToVideo={
                  onGoToVideo && row.assetId ? () => onGoToVideo(row.index) : undefined
                }
              />

              {row.promptEdited ? (
                <p className="border-t border-[#f0f0f2] px-2.5 py-1 text-[10px] text-[var(--ecom-subtle)]">
                  已手改 Prompt
                </p>
              ) : null}
            </article>
          );
        })}

        <button
          type="button"
          className="col-span-full flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--ecom-border-soft)] py-2.5 text-[11px] text-[var(--ecom-muted)] hover:border-[var(--ecom-chrome-accent)] hover:text-[var(--ecom-ink)]"
          disabled={workspaceDisabled}
          onClick={async () => {
            const prev = rowsRef.current;
            const busyLabel =
              target === "main" ? "正在生成新主图 Prompt…" : "正在生成新详情屏 Prompt…";
            setBusy(busyLabel);
            rowsSyncLockRef.current += 1;
            try {
              const { project: updated, newIndex } = await appendProductDesignImagePlan(
                project.id,
                { target },
              );
              if (!isProductDesignPlanPromptReady(
                mergeGenSlots(updated, target).find((r) => r.index === newIndex)?.prompt,
              )) {
                throw new Error("AI 未生成有效 Prompt，请重试");
              }
              setRows(mergeGenSlots(updated, target));
              setSelected((s) => new Set(s).add(newIndex));
              if (onProjectPatched) {
                await onProjectPatched(updated);
              } else {
                await onProjectChange();
              }
            } catch (e) {
              setRows(prev);
              await alert({
                title: "增加失败",
                message: e instanceof Error ? e.message : "未知错误",
                variant: "error",
              });
            } finally {
              rowsSyncLockRef.current = Math.max(0, rowsSyncLockRef.current - 1);
              setBusy(null);
            }
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          增加一张
        </button>
      </div>

      {busy ? (
        <p className="mt-2 flex items-center gap-2 text-[11px] text-[var(--ecom-muted)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {busy}
        </p>
      ) : null}

      {promptDialogRow && promptDialogIndex != null ? (
        promptDialogRow.imageUrl?.trim() ? (
          <ProductDesignGenSlotEditDialog
            open
            onOpenChange={(open) => {
              if (!open) setPromptDialogIndex(null);
              onPromptEditorOpenChange?.(open);
            }}
            title={label}
            subtitle={`${promptDialogRow.title} #${promptDialogRow.index}`}
            prompt={promptDialogRow.prompt}
            baseImageUrl={promptDialogRow.imageUrl ?? null}
            slotCopy={promptDialogRow.slotCopy ?? promptDialogRow.title}
            copyOverlay={promptDialogRow.copyOverlay ?? null}
            ratio={ratio}
            exportWidthPx={productDesignGenSlotExportWidth(ratio)}
            referenceImages={promptMentionRefs}
            disabled={workspaceDisabled || cardGeneratingFor(promptDialogRow.index)}
            onRegenerateImage={async (prompt) => {
              await commitSlotLayout(promptDialogRow.index, prompt);
              await onGenerate([promptDialogRow.index]);
            }}
            onSave={async (prompt, extras) => {
              await commitSlotLayout(promptDialogRow.index, prompt, extras);
              setPromptDialogIndex(null);
              onPromptEditorOpenChange?.(false);
            }}
            onConfirmCompose={async (prompt, extras, url) => {
              await commitSlotLayout(promptDialogRow.index, prompt, extras, url);
              setPromptDialogIndex(null);
              onPromptEditorOpenChange?.(false);
            }}
          />
        ) : (
          <ProductDesignPromptDialog
            open
            nativeOverlay
            pickerZIndex={6100}
            onOpenChange={(open) => {
              if (!open) setPromptDialogIndex(null);
              onPromptEditorOpenChange?.(open);
            }}
            value={promptDialogRow.prompt}
            onCommit={(prompt) => commitPrompt(promptDialogRow.index, prompt)}
            disabled={workspaceDisabled || cardGeneratingFor(promptDialogRow.index)}
            title={`编辑 ${label} #${promptDialogRow.index} Prompt`}
            subtitle={promptDialogRow.title}
            referenceImages={promptMentionRefs}
          />
        )
      ) : null}
    </section>
  );
}

function GenSlotPreview({
  ratio,
  label,
  slotTitle,
  slotPurpose,
  index,
  imageUrl,
  generating,
  disabled,
  showVideo,
  onEditPrompt,
  onGenerate,
  onPreview,
  onDownload,
  onGoToVideo,
}: {
  ratio: string;
  label: string;
  slotTitle?: string;
  slotPurpose?: string;
  index: number;
  imageUrl?: string;
  generating?: boolean;
  disabled?: boolean;
  showVideo?: boolean;
  onEditPrompt: () => void;
  onGenerate: () => void;
  onPreview?: () => void;
  onDownload?: () => void;
  onGoToVideo?: () => void;
}) {
  const isBrandMark = isProductDesignBrandMarkSlot(ratio, label, slotTitle, slotPurpose);
  const imageFitClass = isBrandMark ? "object-contain object-center" : "object-cover";
  const aspectStyle = { aspectRatio: productDesignCssAspectRatio(ratio) };
  const actionDisabled = Boolean(disabled) || Boolean(generating);

  return (
    <div
      className={cn(
        "group/image relative w-full shrink-0 overflow-hidden bg-[var(--ecom-cream-muted)]",
        ecomWorkspaceResultShellClass({ running: generating }),
        productDesignRatioClass(ratio),
      )}
      style={aspectStyle}
    >
      {imageUrl ? (
        <span className="absolute left-1.5 top-1.5 z-20 rounded bg-black/60 px-1 py-0.5 text-[9px] font-medium text-white">
          {label} {index}
        </span>
      ) : null}

      {generating ? (
        <>
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={`${label} ${index}`}
              fill
              className={imageFitClass}
              sizes="(max-width: 1024px) 33vw, 280px"
              unoptimized
            />
          ) : null}
          <EcomMediaGeneratingBusy className="absolute inset-0" />
        </>
      ) : imageUrl ? (
        <>
          <Image
            src={imageUrl}
            alt={`${label} ${index}`}
            fill
            className={imageFitClass}
            sizes="(max-width: 1024px) 33vw, 280px"
            unoptimized
          />
          <EcomSlotImageHoverActions
            disabled={actionDisabled}
            onPreview={onPreview}
            onRegenerate={onGenerate}
            onDownload={onDownload}
            onEditPrompt={onEditPrompt}
            onGoToVideo={showVideo ? onGoToVideo : undefined}
          />
        </>
      ) : (
        <button
          type="button"
          disabled={actionDisabled}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[11px] text-[var(--ecom-subtle)] transition-colors hover:bg-[#f0f0f2] hover:text-[var(--ecom-ink)] disabled:pointer-events-none disabled:opacity-50"
          onClick={onEditPrompt}
        >
          <FileText className="h-5 w-5 opacity-60" />
          点击编辑 Prompt
        </button>
      )}
    </div>
  );
}
