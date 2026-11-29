"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";

import { ImageEditorPosterFilterPopover } from "@/components/image-editor/image-editor-poster-filter-popover";
import {
  imageEditorPosterCategoryIdForPreset,
  imageEditorPosterPresetById,
  type ImageEditorPosterCanvasPreset,
} from "@/lib/image-editor-poster-filter-presets";
import { imageEditorPosterTemplateSrc } from "@/lib/image-editor-poster-template-assets";
import {
  IMAGE_EDITOR_POSTER_DEFAULT_PRESET_ID,
  IMAGE_EDITOR_POSTER_TEMPLATE_BUCKETS,
  imageEditorPosterTemplatesForPreset,
  type ImageEditorPosterTemplateItem,
} from "@/lib/image-editor-poster-template-catalog";
import type { ImageEditorPosterTemplatePick } from "@/lib/image-editor-poster-template-pick";
import {
  IMAGE_EDITOR_POSTER_TEMPLATE_SAMPLES,
  readPosterRecent,
  rememberPosterRecent,
  type ImageEditorPosterRecentEntry,
  type ImageEditorPosterTemplateSample,
} from "@/lib/image-editor-poster-template-samples";
import { imageEditorPosterTemplateListCellStyle } from "@/lib/image-editor-poster-template-thumb-ui";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 48;

type Props = {
  disabled?: boolean;
  onRequestTemplate: (preset: ImageEditorPosterTemplatePick) => void;
};

export function ImageEditorPosterTemplatePanel({ disabled, onRequestTemplate }: Props) {
  const [recent, setRecent] = useState<ImageEditorPosterRecentEntry[]>(() => readPosterRecent());
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterPresetId, setFilterPresetId] = useState(IMAGE_EDITOR_POSTER_DEFAULT_PRESET_ID);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const filterBtnRef = useRef<HTMLButtonElement>(null);

  const catalogItems = useMemo(
    () => imageEditorPosterTemplatesForPreset(filterPresetId),
    [filterPresetId],
  );
  const hasAnyCatalog = useMemo(
    () => IMAGE_EDITOR_POSTER_TEMPLATE_BUCKETS.some((b) => b.items.length > 0),
    [],
  );
  const useSamples = !hasAnyCatalog;
  const emptyForFilter = hasAnyCatalog && catalogItems.length === 0;
  const filterPreset = imageEditorPosterPresetById(filterPresetId);
  const bucketTitle = useSamples ? "推荐模板" : (filterPreset?.label ?? "模板");

  function requestTemplateApply(entry: ImageEditorPosterTemplatePick) {
    if (disabled) return;
    onRequestTemplate(entry);
    setRecent(
      rememberPosterRecent({
        id: entry.id,
        label: entry.label,
        width: entry.width,
        height: entry.height,
        thumbSrc: entry.thumbSrc,
        trackId: entry.trackId,
      }),
    );
  }

  function onFilterPresetSelect(preset: ImageEditorPosterCanvasPreset) {
    if (disabled) return;
    setFilterPresetId(preset.id);
    setVisibleCount(PAGE_SIZE);
    setFilterOpen(false);
  }

  function catalogPick(item: ImageEditorPosterTemplateItem) {
    requestTemplateApply({
      id: item.id,
      label: item.label,
      width: item.width,
      height: item.height,
      thumbSrc: item.thumbSrc,
      trackId: item.trackId,
    });
  }

  const visibleCatalog = catalogItems.slice(0, visibleCount);
  const filterPopoverCategory =
    imageEditorPosterCategoryIdForPreset(filterPresetId) ?? "social";

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-sm">
      <div className="shrink-0 px-3 pt-3">
        <input
          type="search"
          placeholder="搜索模板"
          disabled={disabled}
          className="w-full rounded-lg border border-[var(--ie-border-soft)] bg-white py-2 pl-3 pr-2 text-[11px] text-[var(--ie-ink)] outline-none placeholder:text-[var(--ie-subtle)] focus:border-[var(--ie-border)]"
          readOnly
          aria-label="搜索模板"
        />
      </div>
      <div className="ecom-scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {recent.length > 0 ? (
          <section>
            <h2 className="mb-2 text-[13px] font-semibold text-[var(--ie-ink)]">最近浏览</h2>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recent.map((item) => (
                <button
                  key={`${item.id}-${item.at}`}
                  type="button"
                  disabled={disabled}
                  className="flex w-[72px] shrink-0 flex-col gap-1 disabled:opacity-40"
                  onClick={() => requestTemplateApply(item)}
                >
                  <RecentThumb item={item} />
                  <span className="line-clamp-2 text-center text-[10px] leading-tight text-[var(--ie-subtle)]">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-[var(--ie-ink)]">{bucketTitle}</h2>
            <button
              ref={filterBtnRef}
              type="button"
              disabled={disabled}
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[12px] text-[#3b82f6] hover:bg-[var(--ie-cream-muted)] disabled:opacity-40",
                filterOpen && "bg-[var(--ie-cream-muted)]",
              )}
              onClick={() => setFilterOpen((v) => !v)}
            >
              筛选
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", filterOpen && "rotate-180")} />
            </button>
          </div>
          {emptyForFilter ? (
            <p className="rounded-lg border border-dashed border-[var(--ie-border-soft)] bg-white px-3 py-6 text-center text-[11px] leading-relaxed text-[var(--ie-subtle)]">
              该尺寸暂无在线模板，请换筛选尺寸或稍后再试。
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {useSamples
                ? IMAGE_EDITOR_POSTER_TEMPLATE_SAMPLES.map((sample) => (
                    <TemplateTileSample
                      key={sample.id}
                      item={sample}
                      disabled={disabled}
                      onPick={() =>
                        requestTemplateApply({
                          id: sample.id,
                          label: sample.label,
                          width: sample.width,
                          height: sample.height,
                        })
                      }
                    />
                  ))
                : visibleCatalog.map((item) => (
                    <TemplateTileCatalog
                      key={item.id}
                      item={item}
                      disabled={disabled}
                      onPick={() => catalogPick(item)}
                    />
                  ))}
            </div>
          )}
          {!useSamples && visibleCount < catalogItems.length ? (
            <button
              type="button"
              disabled={disabled}
              className="mt-3 w-full rounded-lg border border-[var(--ie-border-soft)] bg-white py-2 text-[12px] text-[#3b82f6] hover:bg-[var(--ie-cream-muted)] disabled:opacity-40"
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            >
              加载更多（还剩 {catalogItems.length - visibleCount} 张）
            </button>
          ) : null}
        </section>
      </div>

      <ImageEditorPosterFilterPopover
        open={filterOpen}
        anchorRef={filterBtnRef}
        initialCategory={filterPopoverCategory}
        onClose={() => setFilterOpen(false)}
        onSelectPreset={onFilterPresetSelect}
      />
    </div>
  );
}

function RecentThumb({ item }: { item: ImageEditorPosterRecentEntry }) {
  const src = item.thumbSrc ? imageEditorPosterTemplateSrc(item.thumbSrc) : null;
  return (
    <span
      className="relative block w-[72px] overflow-hidden rounded-md border border-[var(--ie-border-soft)] bg-[var(--ie-cream-muted)]"
      style={imageEditorPosterTemplateListCellStyle(item.width, item.height)}
    >
      {src ? (
        <Image src={src} alt="" fill unoptimized className="object-cover" sizes="72px" />
      ) : null}
    </span>
  );
}

function TemplateTileSample({
  item,
  disabled,
  onPick,
}: {
  item: ImageEditorPosterTemplateSample;
  disabled?: boolean;
  onPick: () => void;
}) {
  const aspectClass =
    item.aspect === "1/1" ? "aspect-square" : item.aspect === "9/16" ? "aspect-[9/16]" : "aspect-[3/4]";
  return (
    <button
      type="button"
      disabled={disabled}
      className="group flex flex-col gap-1.5 disabled:opacity-40"
      onClick={onPick}
    >
      <span
        className={cn("w-full overflow-hidden rounded-lg border border-[var(--ie-border-soft)]", aspectClass)}
        style={{ background: item.gradient ?? "var(--ie-cream-muted)" }}
      />
      <span className="text-[10px] text-[var(--ie-subtle)] group-hover:text-[var(--ie-ink)]">{item.label}</span>
    </button>
  );
}

function TemplateTileCatalog({
  item,
  disabled,
  onPick,
}: {
  item: ImageEditorPosterTemplateItem;
  disabled?: boolean;
  onPick: () => void;
}) {
  const src = imageEditorPosterTemplateSrc(item.thumbSrc);
  return (
    <button
      type="button"
      disabled={disabled}
      className="group flex flex-col gap-1.5 disabled:opacity-40"
      onClick={onPick}
    >
      <span
        className="relative w-full overflow-hidden rounded-lg border border-[var(--ie-border-soft)] bg-[var(--ie-cream-muted)]"
        style={imageEditorPosterTemplateListCellStyle(item.width, item.height)}
      >
        <Image src={src} alt="" fill unoptimized className="object-cover object-center" sizes="160px" />
      </span>
      <span className="line-clamp-1 text-[10px] text-[var(--ie-subtle)] group-hover:text-[var(--ie-ink)]">
        {item.label}
      </span>
    </button>
  );
}