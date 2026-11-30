"use client";

import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";

import { normalizePosterProjectNameInput } from "@/lib/image-editor-poster-project-name";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

export function ImageEditorPosterProjectNameField({
  value,
  placeholder = "未命名海报",
  disabled,
  onChange,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [editing, value]);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    const next = normalizePosterProjectNameInput(draft) || normalizePosterProjectNameInput(placeholder);
    onChange(next);
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        disabled={disabled}
        maxLength={64}
        aria-label="海报项目名称"
        className={cn(
          "w-full max-w-[min(100%,280px)] rounded-lg border border-[var(--ie-border)] bg-white px-2.5 py-1 text-[12px] text-[var(--ie-ink)] outline-none",
          "focus:ring-1 focus:ring-[var(--ie-ink)]/20",
        )}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
      />
    );
  }

  const shown = value.trim() || placeholder;

  return (
    <button
      type="button"
      disabled={disabled}
      title="点击修改项目名称"
      className={cn(
        "group inline-flex max-w-[min(100%,280px)] items-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-[12px] transition-colors",
        "hover:border-[var(--ie-border-soft)] hover:bg-white",
        !value.trim() && "text-[var(--ie-subtle)]",
        value.trim() && "text-[var(--ie-ink)]",
        disabled && "pointer-events-none opacity-50",
      )}
      onClick={() => setEditing(true)}
    >
      <span className="truncate font-medium">{shown}</span>
      <Pencil className="h-3 w-3 shrink-0 text-[var(--ie-subtle)] opacity-0 transition group-hover:opacity-100" aria-hidden />
    </button>
  );
}