"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon, Images, Square, Upload } from "lucide-react";

import { AssetGrid, ImageEditorMaterialsLibrary, ImageEditorMaterialsPreview } from "@/components/image-editor/image-editor-materials-panel";
import type { ImageEditorTextQuickKind } from "@/lib/image-editor-text";
import {
  IMAGE_EDITOR_BACKGROUNDS,
  IMAGE_EDITOR_DRAW_SHAPES,
  IMAGE_EDITOR_STICKER_PREVIEW_COUNT,
  type ImageEditorCatalogAsset,
} from "@/lib/image-editor-sticker-catalog";
import { imageEditorStickerSrc } from "@/lib/image-editor-sticker-assets";

type View = { name: "home" } | { name: "materials" } | { name: "draw" } | { name: "backgrounds" };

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
  const [pending, setPending] = useState(false);
  const locked = disabled || pending;

  const drawPreview = IMAGE_EDITOR_DRAW_SHAPES.slice(0, IMAGE_EDITOR_STICKER_PREVIEW_COUNT);

  async function placeAsset(item: ImageEditorCatalogAsset) {
    if (locked) return;
    setPending(true);
    try {
      await onPlace(imageEditorStickerSrc(item.src));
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

  if (view.name === "materials") {
    return (
      <PanelShell>
        <ImageEditorMaterialsLibrary disabled={disabled} onPlace={onPlace} onBack={() => setView({ name: "home" })} />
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
      <ImageEditorMaterialsPreview
        disabled={disabled}
        onPlace={onPlace}
        onMore={() => setView({ name: "materials" })}
      />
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

