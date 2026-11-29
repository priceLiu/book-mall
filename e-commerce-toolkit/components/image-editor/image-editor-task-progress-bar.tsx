"use client";

import { cn } from "@/lib/utils";

type Props = {
  label: string;
  progress: number;
  className?: string;
};

/** 图片编辑器内 AI/抠图任务统一进度条（对齐 cutout / 消除笔） */
export function ImageEditorTaskProgressBar({ label, progress, className }: Props) {
  const pct = Math.min(100, Math.max(0, Math.round(progress)));
  return (
    <div className={cn("px-4 pt-3", className)}>
      <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--ie-muted)]">
        <span>{label}</span>
        <span>{pct}%</span>
      </div>
      <div
        className="ecom-upload-progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}