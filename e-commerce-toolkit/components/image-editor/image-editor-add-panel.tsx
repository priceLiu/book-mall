"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon, Images, Search, Square, Upload } from "lucide-react";

import type { ImageEditorTextQuickKind } from "@/lib/image-editor-text";
import {
  IMAGE_EDITOR_BACKGROUNDS,
  IMAGE_EDITOR_DRAW_SHAPES,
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

type View =
  | { name: "home" }
  | { name: "materials" }
  | { name: "group"; groupId: string }
  | { name: "draw" }
  | { name: "backgrounds" };

type Props = {
  disabled?: boolean;
  onUpload: () => void;
  onMyImages: () => void;
  onLibrary: () => void;
  onAddText: (kind: ImageEditorTextQuickKind) => void;
  onWarpText: () => void;
  onEffectText: () => void;
  onMoreText: () => void;
  onPlace: (src: string) => Promise<boolean>;
  onBackground: (src: string) => Promise<boolean>;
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

export function ImageEditorAddPanel({
  disabled,
  onUpload,
  onMyImages,
  onLibrary,
  onAddText,
  onWarpText,
  onEffectText,
  onMoreText,
  onPlace,
  onBackground,
}: Props) {
  const [view, setView] = useState<View>({ name: "home" });
  const [chip, setChip] = useState("all");
  const [query, setQuery] = useState("");
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const locked = disabled || pending;

  const featured = IMAGE_EDITOR_STICKER_GROUPS[0]?.items.slice(0, IMAGE_EDITOR_STICKER_PREVIEW_COUNT) ?? [];
  const drawPreview = IMAGE_EDITOR_DRAW_SHAPES.slice(0, IMAGE_EDITOR_STICKER_PREVIEW_COUNT);

  const visibleGroups = useMemo(() => {
    const q = query.trim();
    const allowed = chip === "all" || chip === "recent" ? null : new Set(CHIP_GROUP_IDS[chip] ?? []);
    return IMAGE_EDITOR_STICKER_GROUPS.filter((group) => {
      if (allowed && !allowed.has(group.id)) return false;
      if (!q) return true;
      return group.label.includes(q) || group.items.some((item) => item.label.includes(q));
    });
  }, [chip, query]);

  const recentItems = recentIds
    .map((id) => imageEditorStickerById(id))
    .filter((item): item is ImageEditorCatalogAsset => Boolean(item));

  async function placeAsset(item: ImageEditorCatalogAsset) {
    if (locked) return;
    setPending(true);
    try {
      const ok = await onPlace(imageEditorStickerSrc(item.src));
      if (ok && item.id.includes("-")) {
        rememberRecent(item.id);
        setRecentIds(readRecent());
      }
    } finally {
      setPending(false);
    }
  }

  async function placeBackground(src: string) {
    if (locked) return;
    setPending(true);
    try {
      await onBackground(src);
    } finally {
      setPending(false);
    }
  }

  if (view.name === "materials" || view.name === "group") {
    const group = view.name === "group" ? IMAGE_EDITOR_STICKER_GROUPS.find((item) => item.id === view.groupId) : null;
    return (
      <PanelShell>
        <div className="mb-2 flex items-center gap-1">
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)]"
            aria-label="返回"
            onClick={() => setView(view.name === "group" ? { name: "materials" } : { name: "home" })}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="text-[13px] font-semibold text-[var(--ie-ink)]">{group?.label ?? "素材"}</h2>
        </div>
        {view.name === "materials" ? (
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
                    chip === item.id
                      ? "bg-[var(--ie-ink)] text-white"
                      : "bg-[var(--ie-cream-muted)] text-[var(--ie-ink)]",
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
                <AssetGrid items={recentItems} disabled={locked} onPick={(item) => void placeAsset(item)} />
              )
            ) : visibleGroups.length === 0 ? (
              <p className="px-1 py-6 text-center text-[11px] text-[var(--ie-subtle)]">没有匹配的分类</p>
            ) : (
              visibleGroups.map((item) => (
                <StickerGroup
                  key={item.id}
                  group={item}
                  disabled={locked}
                  onOpen={() => setView({ name: "group", groupId: item.id })}
                  onPick={(asset) => void placeAsset(asset)}
                />
              ))
            )}
          </>
        ) : group ? (
          <>
            <AssetGrid items={group.items} disabled={locked} onPick={(item) => void placeAsset(item)} />
            <p className="py-3 text-center text-[11px] text-[var(--ie-subtle)]">没有更多了</p>
          </>
        ) : null}
      </PanelShell>
    );
  }

  if (view.name === "draw") {
    return (
      <PanelShell>
        <BackTitle title="画图" onBack={() => setView({ name: "home" })} />
        <AssetGrid items={IMAGE_EDITOR_DRAW_SHAPES} disabled={locked} onPick={(item) => void placeAsset(item)} />
      </PanelShell>
    );
  }

  if (view.name === "backgrounds") {
    return (
      <PanelShell>
        <BackTitle title="添加背景" onBack={() => setView({ name: "home" })} />
        <div className="grid grid-cols-2 gap-2">
          {IMAGE_EDITOR_BACKGROUNDS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={locked}
              className="overflow-hidden rounded-lg border border-[var(--ie-border-soft)] disabled:opacity-40"
              onClick={() => void placeBackground(item.src)}
            >
              <img src={item.src} alt="" className="aspect-[4/3] w-full object-cover" />
              <span className="block py-1.5 text-center text-[11px] text-[var(--ie-ink)]">{item.label}</span>
            </button>
          ))}
        </div>
      </PanelShell>
    );
  }

  return (
    <PanelShell>
      <Section title="图片">
        <div className="grid grid-cols-2 gap-2">
          <ActionTile icon={Upload} label="本地上传" disabled={disabled} onClick={onUpload} />
          <ActionTile icon={ImageIcon} label="我的图片" disabled={disabled} onClick={onMyImages} />
          <ActionTile icon={Images} label="图片图库" disabled={disabled} onClick={onLibrary} />
          <ActionTile icon={Square} label="添加背景" disabled={disabled} onClick={() => setView({ name: "backgrounds" })} />
        </div>
      </Section>
      <Section title="文字" action="更多" onAction={onMoreText}>
        <div className="grid grid-cols-3 gap-2">
          <TextTile label="标题" className="text-[18px] font-semibold" disabled={locked} onClick={() => onAddText("title")} />
          <TextTile label="副标题" className="text-[14px] font-medium" disabled={locked} onClick={() => onAddText("subtitle")} />
          <TextTile label="正文" className="text-[12px]" disabled={locked} onClick={() => onAddText("body")} />
        </div>
        <button
          type="button"
          disabled={locked}
          className="mt-2 flex h-11 w-full items-center justify-center rounded-lg bg-[var(--ie-cream-muted)] text-[13px] text-[var(--ie-ink)] disabled:opacity-40"
          onClick={onWarpText}
        >
          添加变形文字
        </button>
        <button
          type="button"
          disabled={locked}
          className="mt-2 flex h-14 w-full items-center justify-center rounded-lg bg-[var(--ie-cream-muted)] disabled:opacity-40"
          onClick={onEffectText}
        >
          <span className="bg-gradient-to-r from-[#7c5cff] via-[#e84393] to-[#f08a24] bg-clip-text text-[20px] font-semibold text-transparent">
            特效文字
          </span>
        </button>
      </Section>
      <Section title="画图" action="更多" onAction={() => setView({ name: "draw" })}>
        <AssetGrid items={drawPreview} disabled={locked} onPick={(item) => void placeAsset(item)} />
      </Section>
      <Section title="素材" action="更多" onAction={() => setView({ name: "materials" })}>
        <AssetGrid items={featured} disabled={locked} onPick={(item) => void placeAsset(item)} />
      </Section>
    </PanelShell>
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-sm">
      <div className="ecom-scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">{children}</div>
    </div>
  );
}

function Section({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-[var(--ie-ink)]">{title}</h2>
        {action && onAction ? (
          <button
            type="button"
            className="inline-flex items-center gap-0.5 text-[12px] text-[var(--ie-subtle)] hover:text-[var(--ie-ink)]"
            onClick={onAction}
          >
            {action}
            <ChevronRight className="h-3 w-3" aria-hidden />
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function BackTitle({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mb-2 flex items-center gap-1">
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)]"
        aria-label="返回"
        onClick={onBack}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <h2 className="text-[13px] font-semibold text-[var(--ie-ink)]">{title}</h2>
    </div>
  );
}

function ActionTile({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: typeof Upload;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="flex flex-col items-center gap-1.5 rounded-lg bg-[var(--ie-cream-muted)] py-3 text-[11px] text-[var(--ie-ink)] hover:bg-[var(--ie-border-soft)] disabled:opacity-40"
      onClick={onClick}
    >
      <Icon className="h-5 w-5" aria-hidden />
      {label}
    </button>
  );
}

function TextTile({
  label,
  className,
  disabled,
  onClick,
}: {
  label: string;
  className: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="flex h-14 items-center justify-center rounded-lg bg-[var(--ie-cream-muted)] text-[var(--ie-ink)] disabled:opacity-40"
      onClick={onClick}
    >
      <span className={className}>{label}</span>
    </button>
  );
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
      <AssetGrid
        items={group.items.slice(0, IMAGE_EDITOR_STICKER_PREVIEW_COUNT)}
        disabled={disabled}
        onPick={onPick}
      />
    </section>
  );
}

function AssetGrid({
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
