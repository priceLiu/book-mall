"use client";

import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  current: number;
  total: number;
  disabled?: boolean;
  canPrev: boolean;
  canNext: boolean;
  canDelete: boolean;
  onOpenPages: () => void;
  onPrev: () => void;
  onNext: () => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

function RailButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ie-ink)] hover:bg-[var(--ie-cream-muted)] disabled:opacity-35"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {children}
    </button>
  );
}

/** 海报画布旁：页面入口 + 上下翻页 / 新建 / 复制 / 删除 */
export function ImageEditorPosterPageChrome({
  current,
  total,
  disabled,
  canPrev,
  canNext,
  canDelete,
  onOpenPages,
  onPrev,
  onNext,
  onAdd,
  onDuplicate,
  onDelete,
}: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[72]">
      <button
        type="button"
        disabled={disabled}
        title="打开页面栏"
        aria-label={`页面 ${current}/${total}，打开页面栏`}
        className="pointer-events-auto absolute left-1/2 top-3 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] px-2.5 py-1 text-[11px] font-medium text-[var(--ie-ink)] shadow-sm hover:bg-[var(--ie-cream-muted)] disabled:opacity-40"
        onClick={(e) => {
          e.stopPropagation();
          onOpenPages();
        }}
      >
        <span className="inline-flex h-3.5 w-3.5 flex-col justify-center gap-[2px]" aria-hidden>
          <span className="h-[2px] rounded-full bg-current" />
          <span className="h-[2px] rounded-full bg-current" />
          <span className="h-[2px] rounded-full bg-current" />
        </span>
        页面 {current}/{total}
      </button>
      <div
        className={cn(
          "pointer-events-auto absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-center gap-0.5 rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] p-1 shadow-md",
        )}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <RailButton label="上一页" disabled={disabled || !canPrev} onClick={onPrev}>
          <ChevronUp className="h-4 w-4" aria-hidden />
        </RailButton>
        <RailButton label="下一页" disabled={disabled || !canNext} onClick={onNext}>
          <ChevronDown className="h-4 w-4" aria-hidden />
        </RailButton>
        <RailButton label="新建页面" disabled={disabled} onClick={onAdd}>
          <Plus className="h-4 w-4" aria-hidden />
        </RailButton>
        <RailButton label="复制页面" disabled={disabled} onClick={onDuplicate}>
          <Copy className="h-4 w-4" aria-hidden />
        </RailButton>
        <RailButton label="删除页面" disabled={disabled || !canDelete} onClick={onDelete}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </RailButton>
      </div>
    </div>
  );
}
