"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import {
  createImageEditorPosterPage,
  type ImageEditorPosterPage,
} from "@/lib/image-editor-poster-pages";
import {
  posterPageThumbCacheKey,
  renderImageEditorPosterPageThumb,
} from "@/lib/image-editor-poster-page-thumb";
import { imageEditorPosterPageThumbStyle } from "@/lib/image-editor-poster-template-thumb-ui";
import { cn } from "@/lib/utils";

type Props = {
  pages: ImageEditorPosterPage[];
  activeId: string | null;
  disabled?: boolean;
  onSelect: (id: string) => void;
  onAddBelow: (page: ImageEditorPosterPage) => void;
  onDelete: (id: string) => void;
};

function PosterPageThumb({ page }: { page: ImageEditorPosterPage }) {
  const cacheKey = posterPageThumbCacheKey(page);
  const [src, setSrc] = useState<string | null>(page.imageUrl);
  const hasLayers = Boolean(page.textOverlayJson?.trim());

  useEffect(() => {
    let cancelled = false;
    if (!hasLayers && page.imageUrl) {
      setSrc(page.imageUrl);
      return;
    }
    if (!hasLayers && !page.imageUrl && !page.bgPreviewUrl) {
      setSrc(null);
      return;
    }
    void renderImageEditorPosterPageThumb(page).then((url) => {
      if (!cancelled && url) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, hasLayers, page]);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className="h-full w-full object-contain object-center" />
    );
  }
  return <span className="text-[10px] text-[var(--ie-subtle)]">空白页</span>;
}

export function ImageEditorPosterPagesPanel({
  pages,
  activeId,
  disabled,
  onSelect,
  onAddBelow,
  onDelete,
}: Props) {
  const active = pages.find((p) => p.id === activeId) ?? pages[0] ?? null;
  const canDelete = pages.length > 1;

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
            <li key={page.id} className="group relative">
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
                  className="relative flex w-full items-center justify-center overflow-hidden rounded bg-white"
                  style={imageEditorPosterPageThumbStyle(page.width, page.height)}
                >
                  <PosterPageThumb page={page} />
                </div>
              </button>
              {canDelete ? (
                <button
                  type="button"
                  title={`删除第 ${index + 1} 页`}
                  aria-label={`删除第 ${index + 1} 页`}
                  disabled={disabled}
                  className="absolute right-2 top-2 z-[2] inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--ie-cream)]/95 text-[var(--ie-muted)] shadow-sm transition hover:text-[#dc2626] disabled:opacity-40"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(page.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
