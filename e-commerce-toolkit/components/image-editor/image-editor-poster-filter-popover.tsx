"use client";

import { useEffect, useRef, useState } from "react";

import {
  IMAGE_EDITOR_POSTER_FILTER_CATEGORIES,
  type ImageEditorPosterCanvasPreset,
  type ImageEditorPosterFilterCategoryId,
} from "@/lib/image-editor-poster-filter-presets";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  initialCategory?: ImageEditorPosterFilterCategoryId;
  /** 仅切换筛选尺寸/分类，用于收窄下方模板列表，不直接套用画布 */
  onSelectPreset: (preset: ImageEditorPosterCanvasPreset) => void;
};

export function ImageEditorPosterFilterPopover({
  open,
  onClose,
  anchorRef,
  initialCategory = "ecom",
  onSelectPreset,
}: Props) {
  const [categoryId, setCategoryId] = useState<ImageEditorPosterFilterCategoryId>(initialCategory);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setCategoryId(initialCategory);
  }, [initialCategory, open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      const target = e.target instanceof Node ? e.target : null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchorRef, onClose, open]);

  if (!open) return null;

  const category =
    IMAGE_EDITOR_POSTER_FILTER_CATEGORIES.find((c) => c.id === categoryId) ?? IMAGE_EDITOR_POSTER_FILTER_CATEGORIES[0]!;

  return (
    <div
      ref={panelRef}
      className="absolute right-2 top-2 z-[120] flex max-h-[min(70vh,420px)] w-[min(100%-1rem,340px)] overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-white shadow-[0_8px_32px_rgba(42,36,32,0.14)]"
      role="dialog"
      aria-label="筛选画布尺寸"
    >
        <ul className="ecom-scrollbar-thin w-[118px] shrink-0 overflow-y-auto border-r border-[var(--ie-border-soft)] py-2">
          {IMAGE_EDITOR_POSTER_FILTER_CATEGORIES.map((cat) => {
            const active = cat.id === categoryId;
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  className={cn(
                    "relative flex w-full px-3 py-2.5 text-left text-[12px] transition-colors",
                    active
                      ? "font-semibold text-[var(--ie-ink)]"
                      : "text-[var(--ie-muted)] hover:bg-[var(--ie-cream-muted)] hover:text-[var(--ie-ink)]",
                  )}
                  onClick={() => setCategoryId(cat.id)}
                >
                  {active ? (
                    <span
                      className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[#3b82f6]"
                      aria-hidden
                    />
                  ) : null}
                  {cat.label}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="ecom-scrollbar-thin min-h-0 flex-1 overflow-y-auto py-1.5">
          {category.items.map((preset) => (
            <li key={preset.id}>
              <button
                type="button"
                className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-[var(--ie-cream-muted)]"
                onClick={() => {
                  onSelectPreset(preset);
                  onClose();
                }}
              >
                <span className="text-[12px] text-[var(--ie-ink)]">{preset.label}</span>
                <span className="text-[11px] text-[var(--ie-subtle)]">
                  {preset.width}×{preset.height} px
                </span>
              </button>
            </li>
          ))}
        </ul>
    </div>
  );
}