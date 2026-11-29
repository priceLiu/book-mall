"use client";

import type { LucideIcon } from "lucide-react";

import type { ImageEditorToolId } from "@/lib/image-editor-types";
import { IMAGE_EDITOR_TOOL_RAIL } from "@/lib/image-editor-tool-rail-meta";
import { cn } from "@/lib/utils";

type RailItem = { id: ImageEditorToolId; label: string; icon: LucideIcon };

type Props = {
  active: ImageEditorToolId;
  items?: RailItem[];
  disabled?: boolean;
  onSelect: (id: ImageEditorToolId) => void;
};

export function ImageEditorToolRail({ active, items, disabled, onSelect }: Props) {
  const tools = items ?? IMAGE_EDITOR_TOOL_RAIL;
  return (
    <nav
      className="flex w-[72px] shrink-0 flex-col items-center gap-0.5 border-r border-[var(--ie-border-soft)] bg-[var(--ie-cream)] py-2"
      aria-label="图片编辑工具"
    >
      {tools.map((tool) => {
        const Icon = tool.icon;
        const selected = active === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            disabled={disabled}
            title={tool.label}
            className={cn(
              "flex w-[60px] flex-col items-center gap-1 rounded-lg px-1 py-2 text-[10px] transition-colors",
              disabled
                ? "text-[var(--ie-muted)] opacity-40"
                : selected
                  ? "bg-[var(--ie-cream-muted)] font-semibold text-[var(--ie-ink)] ring-1 ring-[var(--ie-border)]"
                  : "text-[var(--ie-muted)] hover:bg-[var(--ie-cream-muted)] hover:text-[var(--ie-ink)]",
            )}
            onClick={() => onSelect(tool.id)}
          >
            <Icon className="h-[22px] w-[22px] shrink-0 stroke-[1.5]" aria-hidden />
            <span className="leading-none">{tool.label}</span>
          </button>
        );
      })}
    </nav>
  );
}