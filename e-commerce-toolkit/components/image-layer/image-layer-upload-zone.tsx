"use client";

import { Loader2, Plus } from "lucide-react";
import { useRef } from "react";

import { useImageDropPaste } from "@/hooks/use-image-drop-paste";
import { IMAGE_UPLOAD_ACCEPT } from "@/lib/image-upload-utils";
import { cn } from "@/lib/utils";

type Props = {
  busy?: boolean;
  onUploadFiles: (files: File[], via?: "paste" | "drop") => void | Promise<void>;
  onError?: (title: string, message: string) => void;
  className?: string;
};

export function ImageLayerUploadZone({
  busy = false,
  onUploadFiles,
  onError,
  className,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const { dragOver, pasteReady, focusZone, dropZoneProps } = useImageDropPaste({
    enabled: !busy,
    multiple: false,
    onFiles: (files, via) => onUploadFiles(files, via),
    onError,
  });

  const openPicker = () => {
    if (busy) return;
    focusZone();
    inputRef.current?.click();
  };

  return (
    <div
      {...dropZoneProps}
      className={cn(
        "flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed outline-none transition-colors",
        "min-h-[min(420px,50vh)] w-full cursor-pointer",
        dragOver
          ? "border-[var(--ecom-outline-border)] bg-[var(--ecom-content-selected-bg)] ring-2 ring-[var(--ecom-ink)]/15"
          : "border-[var(--ecom-border-soft)] bg-[var(--ecom-cream-muted)] hover:border-[var(--ecom-outline-border)]/50 hover:bg-white",
        className,
      )}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        openPicker();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPicker();
        }
      }}
      role="button"
      tabIndex={busy ? -1 : 0}
      aria-label="上传图片"
      aria-busy={busy}
    >
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const files = e.target.files;
          if (files?.length && onUploadFiles) {
            void onUploadFiles(Array.from(files));
          }
          e.target.value = "";
        }}
      />

      <button
        type="button"
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          openPicker();
        }}
        className={cn(
          "flex h-16 w-16 items-center justify-center rounded-full border transition-colors sm:h-20 sm:w-20",
          dragOver
            ? "border-[var(--ecom-outline-border)] bg-[var(--ecom-primary)] text-white"
            : "border-[var(--ecom-border-soft)] bg-white text-[var(--ecom-muted)] hover:border-[var(--ecom-outline-border)] hover:text-[var(--ecom-primary)]",
          busy && "opacity-60",
        )}
        aria-label="选择图片文件"
      >
        {busy ? (
          <Loader2 className="h-8 w-8 animate-spin" />
        ) : (
          <Plus className="h-8 w-8" strokeWidth={1.5} />
        )}
      </button>

      <p className="mt-5 text-base font-medium text-[var(--ecom-ink)] sm:text-lg">
        {dragOver ? "松开以上传" : busy ? "处理中…" : "点击或拖入图片"}
      </p>
      <p className="mt-2 text-sm text-[var(--ecom-subtle)]">
        {pasteReady ? "支持 Ctrl+V / ⌘V 粘贴 · png / jpeg" : "支持拖放、粘贴 · png / jpeg"}
      </p>
      <p className="mt-4 max-w-md px-6 text-center text-xs leading-relaxed text-[#aeaeb2] sm:text-sm">
        载入后可连续框选最多 16 个区域（无需提示词），再点「AI 图层分离」；不画框则全自动拆分
      </p>
    </div>
  );
}
