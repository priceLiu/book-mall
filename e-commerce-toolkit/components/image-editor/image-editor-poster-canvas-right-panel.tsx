"use client";

import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeftRight, Crop, FlipHorizontal2, Focus, Sparkles } from "lucide-react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import { formatImageEditorPresetPixels } from "@/lib/image-editor-presets";
import { cn } from "@/lib/utils";

type BgTab = "color" | "image";

type Props = {
  width: number;
  height: number;
  lockAspect: boolean;
  disabled?: boolean;
  previewUrl?: string | null;
  onWidth: (v: number) => void;
  onHeight: (v: number) => void;
  onToggleLock: () => void;
  onRequestResizeTool?: () => void;
};

export function ImageEditorPosterCanvasRightPanel({
  width,
  height,
  lockAspect,
  disabled,
  previewUrl,
  onWidth,
  onHeight,
  onToggleLock,
  onRequestResizeTool,
}: Props) {
  const { toast } = useDialogs();
  const [bgTab, setBgTab] = useState<BgTab>("image");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [bgOpacity, setBgOpacity] = useState(100);
  const bgThumbRef = useRef<HTMLDivElement>(null);
  const [bgZoom, setBgZoom] = useState<{ left: number; top: number; width: number } | null>(null);

  const openBgZoom = useCallback(() => {
    const el = bgThumbRef.current;
    if (!el || !previewUrl) return;
    const r = el.getBoundingClientRect();
    const popW = Math.min(300, Math.round(window.innerWidth * 0.42));
    const gap = 14;
    let left = r.left - popW - gap;
    if (left < 10) left = r.right + gap;
    if (left + popW > window.innerWidth - 10) left = Math.max(10, window.innerWidth - popW - 10);
    const top = Math.min(window.innerHeight - 24, Math.max(12, r.top + r.height / 2));
    setBgZoom({ left, top, width: popW });
  }, [previewUrl]);

  const closeBgZoom = useCallback(() => setBgZoom(null), []);

  return (
    <aside className="ecom-scrollbar-thin flex min-h-0 w-full shrink-0 flex-col gap-4 overflow-y-auto border-[var(--ie-border-soft)] bg-[var(--ie-cream)] p-4 lg:w-[300px] lg:border-l">
      <p className="text-[14px] font-semibold text-[var(--ie-ink)]">画布</p>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[var(--ie-ink)]">画布尺寸</span>
          <button
            type="button"
            disabled={disabled}
            className="text-[11px] text-[#3b82f6] hover:underline disabled:opacity-40"
            onClick={() => onRequestResizeTool?.()}
          >
            调整尺寸
          </button>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-[var(--ie-border-soft)] bg-white px-2 py-1.5">
            <input
              type="number"
              min={1}
              max={8192}
              disabled={disabled}
              value={width}
              className="w-full min-w-0 bg-transparent text-[12px] text-[var(--ie-ink)] outline-none"
              onChange={(e) => onWidth(Number(e.target.value) || 1)}
            />
            <span className="shrink-0 text-[10px] text-[var(--ie-subtle)]">px</span>
          </label>
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-[var(--ie-subtle)]" aria-hidden />
          <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-[var(--ie-border-soft)] bg-white px-2 py-1.5">
            <input
              type="number"
              min={1}
              max={8192}
              disabled={disabled}
              value={height}
              className="w-full min-w-0 bg-transparent text-[12px] text-[var(--ie-ink)] outline-none"
              onChange={(e) => onHeight(Number(e.target.value) || 1)}
            />
            <span className="shrink-0 text-[10px] text-[var(--ie-subtle)]">px</span>
          </label>
        </div>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "w-full rounded-lg border px-2 py-1.5 text-[11px]",
            lockAspect
              ? "border-[var(--ie-border)] bg-[var(--ie-cream-muted)] text-[var(--ie-ink)]"
              : "border-[var(--ie-border-soft)] bg-white text-[var(--ie-muted)]",
          )}
          onClick={onToggleLock}
        >
          {lockAspect ? "已锁定画布比例" : "锁定画布比例"}
        </button>
        <p className="text-[10px] text-[var(--ie-subtle)]">{formatImageEditorPresetPixels(width, height)}</p>
      </section>

      <button
        type="button"
        disabled={disabled}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--ie-border-soft)] bg-white py-2 text-[12px] text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)] disabled:opacity-40"
        onClick={() =>
          toast({ title: "即将上线", message: "AI 尺寸延展功能开发中。", variant: "default" })
        }
      >
        <Sparkles className="h-3.5 w-3.5 text-[#7c3aed]" aria-hidden />
        AI 尺寸延展
      </button>

      <section className="space-y-3 border-t border-[var(--ie-divider)] pt-3">
        <p className="text-[12px] font-medium text-[var(--ie-ink)]">画布背景</p>
        <div className="inline-flex rounded-lg border border-[var(--ie-border-soft)] bg-white p-0.5">
          {(
            [
              ["color", "颜色"],
              ["image", "图片"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={cn(
                "rounded-md px-3 py-1 text-[11px] transition-colors",
                bgTab === id
                  ? "bg-[var(--ie-cream-muted)] font-medium text-[var(--ie-ink)]"
                  : "text-[var(--ie-subtle)] hover:text-[var(--ie-ink)]",
              )}
              onClick={() => setBgTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {bgTab === "color" ? (
          <label className="flex items-center gap-2">
            <input
              type="color"
              value={bgColor}
              disabled={disabled}
              className="h-9 w-12 cursor-pointer rounded border border-[var(--ie-border-soft)] bg-white p-0.5"
              onChange={(e) => setBgColor(e.target.value)}
            />
            <span className="text-[11px] text-[var(--ie-subtle)]">背景色</span>
          </label>
        ) : (
          <div className="space-y-2">
            <div
              ref={bgThumbRef}
              className={cn("relative mx-auto w-full max-w-[168px]", previewUrl && "cursor-zoom-in")}
              onMouseEnter={openBgZoom}
              onMouseLeave={closeBgZoom}
              onFocus={openBgZoom}
              onBlur={closeBgZoom}
            >
              <div
                className={cn(
                  "flex w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--ie-border-soft)] bg-white shadow-sm transition-shadow",
                  bgZoom && "border-[#3b82f6]/35 shadow-md",
                )}
                style={{
                  aspectRatio:
                    width > 0 && height > 0 ? `${Math.round(width)} / ${Math.round(height)}` : "3 / 4",
                }}
              >
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="" className="h-full w-full object-contain" draggable={false} />
                ) : (
                  <span className="px-2 py-6 text-[10px] text-[var(--ie-subtle)]">暂无背景</span>
                )}
              </div>
              {bgZoom && previewUrl && typeof document !== "undefined"
                ? createPortal(
                    <div
                      className="pointer-events-none fixed z-[10000] -translate-y-1/2 rounded-xl border border-[var(--ie-border-soft)] bg-white p-2 shadow-2xl"
                      style={{ left: bgZoom.left, top: bgZoom.top, width: bgZoom.width }}
                      aria-hidden
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt=""
                        className="block max-h-[min(72vh,560px)] w-full rounded-lg object-contain"
                        draggable={false}
                      />
                    </div>,
                    document.body,
                  )
                : null}
            </div>
            <button
              type="button"
              disabled={disabled}
              className="w-full rounded-lg border border-[var(--ie-border-soft)] bg-white py-1.5 text-[11px] text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)] disabled:opacity-40"
              onClick={() =>
                toast({ title: "即将上线", message: "背景库接入中。", variant: "default" })
              }
            >
              从背景库选择
            </button>
            <div className="flex items-center gap-1">
              {[Crop, FlipHorizontal2, Focus].map((Icon, i) => (
                <button
                  key={i}
                  type="button"
                  disabled
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--ie-border-soft)] bg-white text-[var(--ie-subtle)] opacity-50"
                  aria-hidden
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--ie-subtle)]">
                <span>透明度</span>
                <span>{bgOpacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={bgOpacity}
                disabled={disabled || !previewUrl}
                className="w-full accent-[#3b82f6]"
                onChange={(e) => setBgOpacity(Number(e.target.value))}
              />
            </label>
          </div>
        )}
      </section>
    </aside>
  );
}