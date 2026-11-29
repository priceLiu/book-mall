"use client";

/** 未选模板 / 空白页时右栏占位（图 3 前态） */
export function ImageEditorPosterIdleRightPanel() {
  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 border-[var(--ie-border-soft)] bg-[var(--ie-cream)] p-4 lg:w-[252px] lg:rounded-xl lg:border">
      <p className="text-[12px] font-semibold text-[var(--ie-ink)]">画布</p>
      <p className="text-[11px] leading-relaxed text-[var(--ie-subtle)]">
        在左侧「模板」中挑选样式，或于「页面」中新增空白页。选中模板后将在此调整画布尺寸与背景。
      </p>
    </aside>
  );
}