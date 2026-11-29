"use client";

import { Plus } from "lucide-react";

import {
  createImageEditorPosterPage,
  type ImageEditorPosterPage,
} from "@/lib/image-editor-poster-pages";
import { imageEditorPosterPageThumbStyle } from "@/lib/image-editor-poster-template-thumb-ui";
import { cn } from "@/lib/utils";

type Props = {
  pages: ImageEditorPosterPage[];
  activeId: string | null;
  disabled?: boolean;
  onSelect: (id: string) => void;
  onAddBelow: (page: ImageEditorPosterPage) => void;
};

export function ImageEditorPosterPagesPanel({ pages, activeId, disabled, onSelect, onAddBelow }: Props) {
  const active = pages.find((p) => p.id === activeId) ?? pages[0] ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-sm">
      <div className="shrink-0 px-3 pt-3">
        <button
          type="button"
          disabled={disabled}
          className="flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-[var(--ie-border-soft)] bg-white text-[12px] font-medium text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)] disabled:opacity-40"
          onClick={() => {
            if (!active) return;
            onAddBelow(
              createImageEditorPosterPage({
                width: active.width,
                height: active.height,
                imageUrl: null,
              }),
            );
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          新增
        </button>
      </div>
      <ul className="ecom-scrollbar-thin mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {pages.map((page, index) => {
          const selected = page.id === activeId;
          return (
            <li key={page.id}>
              <button
                type="button"
                disabled={disabled}
                className={cn(
                  "relative w-full overflow-hidden rounded-lg border bg-white p-1.5 text-left transition-shadow disabled:opacity-40",
                  selected
                    ? "border-[#3b82f6] shadow-[0_0_0_1px_#3b82f6]"
                    : "border-[var(--ie-border-soft)] hover:border-[var(--ie-border)]",
                )}
                onClick={() => onSelect(page.id)}
              >
                <span className="absolute left-2 top-2 z-[1] rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {index + 1}
                </span>
                <div
                  className="relative w-full overflow-hidden rounded bg-white"
                  style={imageEditorPosterPageThumbStyle(page.width, page.height)}
                >
                  {page.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={page.imageUrl} alt="" className="h-full w-full object-contain object-center" />
                  ) : (
                    <span className="text-[10px] text-[var(--ie-subtle)]">空白页</span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}