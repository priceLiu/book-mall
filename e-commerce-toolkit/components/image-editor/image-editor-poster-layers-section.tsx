"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, GripVertical, Loader2, Sparkles } from "lucide-react";

import { StoryboardTaskStatus } from "@/components/storyboard/storyboard-task-status";
import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";
import {
  imageEditorLayerPanelRowSelected,
  type ImageEditorLayerPanelRow,
} from "@/lib/image-editor-layer-panel-rows";
import type { ImageEditorTextLayerExtras } from "@/lib/image-editor-text";
import type { EcomCopyOverlayLayer } from "@private/ecom-copy-overlay";
import { cn } from "@/lib/utils";

const POSTER_LAYER_PICK_BTN_CLASS =
  "w-full rounded-lg border border-[var(--ie-border-soft)] bg-white py-1.5 text-[11px] font-medium text-[var(--ie-ink)] transition-colors hover:bg-[var(--ie-cream-muted)] disabled:opacity-40";

export type ImageEditorPosterLayerEntry = {
  row: ImageEditorLayerPanelRow;
  prompt: string;
  editable: boolean;
  isBackground: boolean;
  canPickFromAssets: boolean;
  canPickFromBackgrounds: boolean;
};

type Props = {
  entries: ImageEditorPosterLayerEntry[];
  selectedLayerId?: string | null;
  selectedLayerIds?: string[];
  busy: boolean;
  editingLayerId?: string | null;
  busyDetail?: string;
  disabled?: boolean;
  onSelectLayer: (layerId: string) => void;
  onPromptChange: (layerId: string, value: string) => void;
  onSubmitAll: () => void;
  submitCount: number;
  layers: EcomCopyOverlayLayer[];
  extras: Record<string, ImageEditorTextLayerExtras>;
  replacePending: Record<string, string>;
  onOpenAssetPicker: (layerId: string) => void;
  onOpenBackgroundPicker: (layerId: string) => void;
  onClearReplacePending: (layerId: string) => void;
  onApplyReplace: (layerId: string) => void;
  /** 视觉顺序：数组第一项在最前 */
  onReorderLayers: (visualFrontToBackIds: string[]) => void;
  onToggleLayerHidden: (layerId: string) => void;
};

export function ImageEditorPosterLayersSection({
  entries,
  selectedLayerId,
  selectedLayerIds = [],
  busy,
  editingLayerId,
  busyDetail,
  disabled = false,
  onSelectLayer,
  onPromptChange,
  onSubmitAll,
  submitCount,
  layers,
  extras,
  replacePending,
  onOpenAssetPicker,
  onOpenBackgroundPicker,
  onClearReplacePending,
  onApplyReplace,
  onReorderLayers,
  onToggleLayerHidden,
}: Props) {
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  useEffect(() => {
    const activeEntry = entries.find((entry) =>
      imageEditorLayerPanelRowSelected(
        entry.row,
        layers,
        extras,
        selectedLayerId ?? null,
        selectedLayerIds,
      ),
    );
    const scrollId = activeEntry?.row.selectId ?? selectedLayerId;
    if (!scrollId) return;
    const el = document.querySelector<HTMLElement>(`[data-poster-layer-card="${scrollId}"]`);
    if (!el) return;
    const scrollParent = findVerticalScrollParent(el);
    if (scrollParent && isElementVisibleInScrollContainer(el, scrollParent)) return;
    el.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [entries, extras, layers, selectedLayerId, selectedLayerIds]);

  const list = entries.filter((e) => e.row.selectId);

  return (
    <section className="space-y-3 border-t border-[var(--ie-divider)] pt-3">
      <div>
        <p className="text-[12px] font-semibold text-[var(--ie-ink)]">图层</p>
        <p className="mt-0.5 text-[10px] text-[var(--ie-subtle)]">按住左侧手柄上下拖动排序；小眼睛可隐藏图层（背景除外）</p>
      </div>

      <div>
        {busy ? (
          <StoryboardTaskStatus
            active
            surface="content"
            sweep
            title="AI 修改图层"
            detail={busyDetail}
            className="mx-0 mb-3"
          />
        ) : null}

        {list.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--ie-border-soft)] bg-white px-3 py-4 text-[11px] text-[var(--ie-subtle)]">
            套用模板并完成拆层后，各图层会显示在这里
          </div>
        ) : (
          <div className="space-y-2.5">
            {list.map(({ row, prompt, editable, isBackground, canPickFromAssets, canPickFromBackgrounds }) => {
              const id = row.selectId!;
              const selected = imageEditorLayerPanelRowSelected(
                row,
                layers,
                extras,
                selectedLayerId ?? null,
                selectedLayerIds,
              );
              const rowBusy = busy && editingLayerId === id;
              const pendingSrc = replacePending[id]?.trim();
              const hidden = Boolean(extras[id]?.layerHidden);
              return (
                <div
                  key={row.key}
                  data-poster-layer-card={id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectLayer(id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectLayer(id);
                    }
                  }}
                  className={cn(
                    "rounded-xl bg-white p-2.5 shadow-sm outline-none",
                    "focus-visible:ring-2 focus-visible:ring-[var(--ie-ink)]/15",
                    selected
                      ? "border-2 border-[var(--ie-ink)]"
                      : "border border-[var(--ie-border-soft)] transition-colors hover:border-[var(--ie-border)]",
                    dragOverId === id && "ring-2 ring-[#3d7eff]",
                    hidden && "opacity-55",
                    disabled && "pointer-events-none opacity-50",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="拖动调整图层顺序"
                      title="按住上下拖动"
                      disabled={busy || disabled}
                      className="grid h-8 w-5 shrink-0 cursor-grab place-items-center text-[var(--ie-subtle)] active:cursor-grabbing disabled:cursor-not-allowed"
                      onClick={(event) => event.stopPropagation()}
                      onPointerDown={(event) => {
                        if (busy || disabled) return;
                        event.stopPropagation();
                        event.preventDefault();
                        const pointerId = event.pointerId;
                        const startId = id;
                        const onMove = (ev: PointerEvent) => {
                          if (ev.pointerId !== pointerId) return;
                          const hit = document
                            .elementFromPoint(ev.clientX, ev.clientY)
                            ?.closest("[data-poster-layer-card]");
                          const over = hit?.getAttribute("data-poster-layer-card") ?? null;
                          setDragOverId(over && over !== startId ? over : null);
                        };
                        const onUp = (ev: PointerEvent) => {
                          if (ev.pointerId !== pointerId) return;
                          const hit = document
                            .elementFromPoint(ev.clientX, ev.clientY)
                            ?.closest("[data-poster-layer-card]");
                          const over = hit?.getAttribute("data-poster-layer-card") ?? null;
                          if (over && over !== startId) {
                            const ids = list.map((entry) => entry.row.selectId).filter((layerId): layerId is string => Boolean(layerId));
                            const from = ids.indexOf(startId);
                            const to = ids.indexOf(over);
                            if (from >= 0 && to >= 0) {
                              const next = [...ids];
                              const [moved] = next.splice(from, 1);
                              if (moved) next.splice(to, 0, moved);
                              onReorderLayers(next);
                            }
                          }
                          setDragOverId(null);
                          document.removeEventListener("pointermove", onMove);
                          document.removeEventListener("pointerup", onUp);
                          document.removeEventListener("pointercancel", onUp);
                        };
                        document.addEventListener("pointermove", onMove);
                        document.addEventListener("pointerup", onUp);
                        document.addEventListener("pointercancel", onUp);
                      }}
                    >
                      <GripVertical className="h-4 w-4" aria-hidden />
                    </button>
                    {row.imageSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.imageSrc}
                        alt=""
                        className={cn(
                          "h-12 w-12 shrink-0 rounded-md bg-[var(--ie-cream-muted)] object-cover",
                          selected && "ring-2 ring-[var(--ie-ink)]",
                        )}
                        draggable={false}
                      />
                    ) : (
                      <span
                        className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-[var(--ie-cream-muted)] px-0.5 text-center text-[9px] font-medium leading-tight"
                        style={{ color: row.color || "var(--ie-ink)" }}
                      >
                        {row.label.slice(0, 4)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-[var(--ie-ink)]">{row.label}</p>
                      {selected ? (
                        <p className="text-[10px] font-medium text-[var(--ie-ink)]">已选中</p>
                      ) : (
                        <p className="text-[10px] text-[var(--ie-subtle)]">{hidden ? "已隐藏" : "图片"}</p>
                      )}
                    </div>
                    {isBackground ? null : (
                      <button
                        type="button"
                        aria-label={hidden ? "显示图层" : "隐藏图层"}
                        title={hidden ? "显示图层" : "隐藏图层"}
                        disabled={busy || disabled}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[var(--ie-muted)] hover:bg-[var(--ie-cream-muted)] disabled:opacity-40"
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleLayerHidden(id);
                        }}
                      >
                        {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    )}
                  </div>

                  {canPickFromBackgrounds ? (
                    <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                      <p className="text-[11px] text-[var(--ie-subtle)]">底图不可 AI 改层，可从背景库替换。</p>
                      <button
                        type="button"
                        className={POSTER_LAYER_PICK_BTN_CLASS}
                        disabled={busy || disabled}
                        onClick={() => onOpenBackgroundPicker(id)}
                      >
                        从背景库选择
                      </button>
                      {pendingSrc ? (
                        <PosterLayerReplacePending
                          previewSrc={pendingSrc}
                          disabled={busy || disabled}
                          onCancel={() => onClearReplacePending(id)}
                          onApply={() => onApplyReplace(id)}
                        />
                      ) : null}
                    </div>
                  ) : canPickFromAssets ? (
                    <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={POSTER_LAYER_PICK_BTN_CLASS}
                        disabled={busy || disabled}
                        onClick={() => onOpenAssetPicker(id)}
                      >
                        从资产库选择
                      </button>
                      {pendingSrc ? (
                        <PosterLayerReplacePending
                          previewSrc={pendingSrc}
                          disabled={busy || disabled}
                          onCancel={() => onClearReplacePending(id)}
                          onApply={() => onApplyReplace(id)}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  {isBackground ? null : editable ? (
                    <div className="mt-2">
                      <label className="mb-1 block text-[10px] font-medium text-[var(--ie-muted)]">
                        修改描述
                      </label>
                      <textarea
                        value={prompt}
                        rows={2}
                        placeholder="例如：去掉文字 / 换成红色标题"
                        disabled={busy || disabled}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onPromptChange(id, e.target.value)}
                        className={cn(
                          "w-full resize-none rounded-lg border border-[var(--ie-border-soft)] bg-white px-2.5 py-1.5 text-[11px] text-[var(--ie-ink)] outline-none",
                          "focus:border-[var(--ie-ink)] focus:ring-1 focus:ring-[var(--ie-ink)]/20",
                          busy && "opacity-60",
                        )}
                      />
                      {rowBusy ? (
                        <p className="mt-1 text-[10px] text-[var(--ie-ink)]">正在修改本层…</p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {list.length > 0 ? (
        <div className="pt-1">
          <EcomButtonPrimary
            type="button"
            size="sm"
            className="w-full"
            disabled={disabled || busy || submitCount === 0}
            onClick={onSubmitAll}
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            )}
            {submitCount > 0
              ? `AI 提交全部修改（${submitCount} 层）`
              : "AI 提交全部修改"}
          </EcomButtonPrimary>
          <p className="mt-1.5 text-center text-[10px] text-[var(--ie-subtle)]">
            仅提交已填写描述的图层
          </p>
        </div>
      ) : null}
    </section>
  );
}

function findVerticalScrollParent(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll|overlay)/.test(overflowY) && node.scrollHeight > node.clientHeight) return node;
    node = node.parentElement;
  }
  return null;
}

function isElementVisibleInScrollContainer(el: HTMLElement, container: HTMLElement): boolean {
  const er = el.getBoundingClientRect();
  const cr = container.getBoundingClientRect();
  return er.top >= cr.top && er.bottom <= cr.bottom;
}

function PosterLayerReplacePending({
  previewSrc,
  disabled,
  onCancel,
  onApply,
}: {
  previewSrc: string;
  disabled?: boolean;
  onCancel: () => void;
  onApply: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-[var(--ie-border)] bg-[var(--ie-cream-muted)] p-2">
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewSrc}
          alt=""
          className="h-12 w-12 shrink-0 rounded-md border border-[var(--ie-border-soft)] bg-white object-cover"
          draggable={false}
        />
        <p className="min-w-0 flex-1 text-[10px] leading-snug text-[var(--ie-muted)]">已选择，点击下方「应用」替换本层（位置与大小不变）</p>
      </div>
      <div className="mt-2 flex gap-2">
        <EcomButtonPrimary
          type="button"
          size="sm"
          className="flex-1 text-[11px]"
          disabled={disabled}
          onClick={onApply}
        >
          应用
        </EcomButtonPrimary>
        <EcomButtonSecondary type="button" size="sm" className="shrink-0 text-[11px]" disabled={disabled} onClick={onCancel}>
          取消
        </EcomButtonSecondary>
      </div>
    </div>
  );
}