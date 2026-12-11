"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import {
  IMAGE_EDITOR_STICKER_GROUPS,
  IMAGE_EDITOR_STICKER_PREVIEW_COUNT,
  imageEditorStickerById,
  type ImageEditorCatalogAsset,
  type ImageEditorStickerGroup,
} from "@/lib/image-editor-sticker-catalog";
import { imageEditorStickerSrc } from "@/lib/image-editor-sticker-assets";
import { cn } from "@/lib/utils";

const RECENT_KEY = "ecom-image-editor-sticker-recent";

const CHIPS: Array<{ id: string; label: string }> = [
  { id: "all", label: "全部" },
  { id: "recent", label: "最近使用" },
  { id: "shape", label: "基础形状" },
  { id: "line", label: "线条" },
  { id: "irregular", label: "异形" },
  { id: "icon", label: "图标icon" },
  { id: "divider", label: "分隔线" },
  { id: "arrow", label: "箭头" },
];

const CHIP_GROUP_IDS: Record<string, string[]> = {
  shape: ["symbol", "frame"],
  line: ["brush", "symbol"],
  irregular: ["bubble", "frame"],
  icon: ["emoji", "gesture", "animal", "plant", "food"],
  divider: ["frame", "brush"],
  arrow: ["symbol"],
};

function readRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function rememberRecent(id: string) {
  const next = [id, ...readRecent().filter((item) => item !== id)].slice(0, 18);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* 最近使用只是本机偏好 */
  }
}

type Props = {
  disabled?: boolean;
  onPlace: (src: string) => Promise<boolean>;
};

/** 添加页里的「素材」预览。点「更多」由外层打开素材库。 */
export function ImageEditorMaterialsPreview({ disabled, onPlace, onMore }: Props & { onMore: () => void }) {
  const [pending, setPending] = useState(false);
  const locked = disabled || pending;
  const featured = IMAGE_EDITOR_STICKER_GROUPS[0]?.items.slice(0, IMAGE_EDITOR_STICKER_PREVIEW_COUNT) ?? [];

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-[var(--ie-ink)]">素材</h2>
        <button
          type="button"
          className="inline-flex items-center gap-0.5 text-[12px] text-[var(--ie-subtle)] hover:text-[var(--ie-ink)]"
          onClick={onMore}
        >
          更多
          <ChevronRight className="h-3 w-3" aria-hidden />
        </button>
      </div>
      <AssetGrid items={featured} disabled={locked} onPick={(item) => void placeAsset(item, locked, setPending, onPlace)} />
    </section>
  );
}

/** 素材库（搜索、分类、全部）。图片编辑「更多」与海报设计共用。 */
export function ImageEditorMaterialsLibrary({ disabled, onPlace, onBack }: Props & { onBack: () => void }) {
  const [chip, setChip] = useState("all");
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const locked = disabled || pending;
  const group = groupId ? IMAGE_EDITOR_STICKER_GROUPS.find((item) => item.id === groupId) ?? null : null;

  const visibleGroups = useMemo(() => {
    const q = query.trim();
    const allowed = chip === "all" || chip === "recent" ? null : new Set(CHIP_GROUP_IDS[chip] ?? []);
    return IMAGE_EDITOR_STICKER_GROUPS.filter((item) => {
      if (allowed && !allowed.has(item.id)) return false;
      if (!q) return true;
      return item.label.includes(q) || item.items.some((asset) => asset.label.includes(q));
    });
  }, [chip, query]);

  const recentItems = recentIds
    .map((id) => imageEditorStickerById(id))
    .filter((item): item is ImageEditorCatalogAsset => Boolean(item));

  return (
    <>
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)]"
          aria-label="返回"
          onClick={() => {
            if (groupId) {
              setGroupId(null);
              return;
            }
            onBack();
          }}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h2 className="text-[13px] font-semibold text-[var(--ie-ink)]">{group?.label ?? "素材"}</h2>
      </div>
      {group ? (
        <>
          <AssetGrid
            items={group.items}
            disabled={locked}
            onPick={(item) => void placeAsset(item, locked, setPending, onPlace)}
          />
          <p className="py-3 text-center text-[11px] text-[var(--ie-subtle)]">没有更多了</p>
        </>
      ) : (
        <>
          <label className="mb-2 flex items-center gap-1.5 rounded-lg bg-[var(--ie-cream-muted)] px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-[var(--ie-subtle)]" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索分类"
              className="w-full bg-transparent text-[12px] text-[var(--ie-ink)] outline-none placeholder:text-[var(--ie-subtle)]"
            />
          </label>
          <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
            {CHIPS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-[11px]",
                  chip === item.id ? "bg-[var(--ie-ink)] text-white" : "bg-[var(--ie-cream-muted)] text-[var(--ie-ink)]",
                )}
                onClick={() => {
                  setChip(item.id);
                  if (item.id === "recent") setRecentIds(readRecent());
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {chip === "recent" ? (
            recentItems.length === 0 ? (
              <p className="px-1 py-6 text-center text-[11px] text-[var(--ie-subtle)]">还没有用过的素材</p>
            ) : (
              <AssetGrid
                items={recentItems}
                disabled={locked}
                onPick={(item) => void placeAsset(item, locked, setPending, onPlace)}
              />
            )
          ) : visibleGroups.length === 0 ? (
            <p className="px-1 py-6 text-center text-[11px] text-[var(--ie-subtle)]">没有匹配的分类</p>
          ) : (
            visibleGroups.map((item) => (
              <StickerGroup
                key={item.id}
                group={item}
                disabled={locked}
                onOpen={() => setGroupId(item.id)}
                onPick={(asset) => void placeAsset(asset, locked, setPending, onPlace)}
              />
            ))
          )}
        </>
      )}
    </>
  );
}

async function placeAsset(
  item: ImageEditorCatalogAsset,
  locked: boolean,
  setPending: (value: boolean) => void,
  onPlace: (src: string) => Promise<boolean>,
) {
  if (locked) return;
  setPending(true);
  try {
    const ok = await onPlace(imageEditorStickerSrc(item.src));
    if (ok && item.id.includes("-")) rememberRecent(item.id);
  } finally {
    setPending(false);
  }
}

function StickerGroup({
  group,
  disabled,
  onOpen,
  onPick,
}: {
  group: ImageEditorStickerGroup;
  disabled?: boolean;
  onOpen: () => void;
  onPick: (item: ImageEditorCatalogAsset) => void;
}) {
  return (
    <section className="mb-4">
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="text-[12px] font-semibold text-[var(--ie-ink)]">{group.label}</h3>
        <button
          type="button"
          className="inline-flex items-center gap-0.5 text-[11px] text-[var(--ie-subtle)] hover:text-[var(--ie-ink)]"
          onClick={onOpen}
        >
          全部
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>
      <AssetGrid items={group.items.slice(0, IMAGE_EDITOR_STICKER_PREVIEW_COUNT)} disabled={disabled} onPick={onPick} />
    </section>
  );
}

export function AssetGrid({
  items,
  disabled,
  onPick,
}: {
  items: ImageEditorCatalogAsset[];
  disabled?: boolean;
  onPick: (item: ImageEditorCatalogAsset) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          disabled={disabled}
          aria-label={item.label}
          title={item.label}
          className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-[var(--ie-cream-muted)] hover:ring-1 hover:ring-[var(--ie-border)] disabled:opacity-40"
          onClick={() => onPick(item)}
        >
          <img src={imageEditorStickerSrc(item.src)} alt="" className="h-[78%] w-[78%] object-contain" />
        </button>
      ))}
    </div>
  );
}
