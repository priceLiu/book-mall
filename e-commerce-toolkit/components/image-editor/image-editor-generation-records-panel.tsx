"use client";

import { Trash2 } from "lucide-react";

import type { ImageEditorGenerationRecord } from "@/lib/image-editor-generation-records";
import { cn } from "@/lib/utils";

type Props = {
  records: ImageEditorGenerationRecord[];
  disabled?: boolean;
  onSelect: (record: ImageEditorGenerationRecord) => void;
  onRemove: (id: string) => void;
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function ImageEditorGenerationRecordsPanel({
  records,
  disabled,
  onSelect,
  onRemove,
}: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-sm">
      <div className="border-b border-[var(--ie-divider)] px-3 py-2">
        <p className="text-[12px] font-semibold text-[var(--ie-ink)]">生成记录</p>
        <p className="mt-0.5 text-[10px] text-[var(--ie-subtle)]">
          合并成图与此处列表同步；刷新后也会从已保存的画布回填
        </p>
      </div>
      <div className="px-3 py-3">
        {records.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--ie-border-soft)] bg-white px-3 py-6 text-center text-[11px] text-[var(--ie-subtle)]">
            合并图层后，成图会显示在这里
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-2">
            {records.map((record) => (
              <li key={record.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(record)}
                  className={cn(
                    "group relative w-full overflow-hidden rounded-lg border border-[var(--ie-border-soft)] bg-white text-left shadow-sm transition",
                    "hover:border-[var(--ie-border)] disabled:opacity-40",
                  )}
                >
                  <span className="block aspect-[3/4] w-full bg-[var(--ie-cream-muted)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={record.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                      draggable={false}
                    />
                  </span>
                  <span className="block px-2 py-1.5">
                    <span className="block truncate text-[10px] font-medium text-[var(--ie-ink)]">
                      {record.label}
                    </span>
                    <span className="text-[9px] text-[var(--ie-subtle)]">
                      {record.width}×{record.height} · {formatTime(record.createdAt)}
                    </span>
                  </span>
                  <button
                    type="button"
                    title="从记录中移除"
                    disabled={disabled}
                    className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--ie-cream)]/95 text-[var(--ie-muted)] opacity-0 shadow-sm transition hover:text-[var(--ie-ink)] group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(record.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}