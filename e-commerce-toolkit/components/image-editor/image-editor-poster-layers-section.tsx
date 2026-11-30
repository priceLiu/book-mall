"use client";

import { useEffect } from "react";
import { Loader2, Sparkles } from "lucide-react";

import { StoryboardTaskStatus } from "@/components/storyboard/storyboard-task-status";
import { EcomButtonPrimary } from "@/components/ui/ecom-button";
import {
  imageEditorLayerPanelRowSelected,
  type ImageEditorLayerPanelRow,
} from "@/lib/image-editor-layer-panel-rows";
import type { ImageEditorTextLayerExtras } from "@/lib/image-editor-text";
import type { EcomCopyOverlayLayer } from "@private/ecom-copy-overlay";
import { cn } from "@/lib/utils";

export type ImageEditorPosterLayerEntry = {
  row: ImageEditorLayerPanelRow;
  prompt: string;
  editable: boolean;
  isBackground: boolean;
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
}: Props) {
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
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [entries, extras, layers, selectedLayerId, selectedLayerIds]);

  const list = entries.filter((e) => e.row.selectId);

  return (
    <section className="space-y-3 border-t border-[var(--ie-divider)] pt-3">
      <div>
        <p className="text-[12px] font-semibold text-[var(--ie-ink)]">图层</p>
        <p className="mt-0.5 text-[10px] text-[var(--ie-subtle)]">点击选中画布对应图层，可填写描述后重新生成</p>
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
            {list.map(({ row, prompt, editable, isBackground }) => {
              const id = row.selectId!;
              const selected = imageEditorLayerPanelRowSelected(
                row,
                layers,
                extras,
                selectedLayerId ?? null,
                selectedLayerIds,
              );
              const rowBusy = busy && editingLayerId === id;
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
                    "rounded-xl border bg-white p-2.5 shadow-sm outline-none transition",
                    "focus-visible:ring-2 focus-visible:ring-[var(--ie-ink)]/15",
                    selected
                      ? "border-2 border-[var(--ie-ink)]"
                      : "border-[var(--ie-border-soft)] hover:border-[var(--ie-border)]",
                    disabled && "pointer-events-none opacity-50",
                  )}
                >
                  <div className="flex items-center gap-2.5">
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
                        <p className="text-[10px] text-[var(--ie-subtle)]">图片</p>
                      )}
                    </div>
                  </div>

                  {isBackground ? (
                    <p className="mt-2 text-[11px] text-[var(--ie-subtle)]">底图不可 AI 改层。</p>
                  ) : editable ? (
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