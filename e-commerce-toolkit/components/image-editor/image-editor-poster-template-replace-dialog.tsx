"use client";

import { Info } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";

export type PosterTemplateReplaceMode = "append" | "new-page" | "current" | "all";

type Props = {
  open: boolean;
  onClose: () => void;
  onChoose: (mode: PosterTemplateReplaceMode) => void;
};

export function ImageEditorPosterTemplateReplaceDialog({ open, onClose, onChoose }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-[400px] gap-4 rounded-2xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] p-6">
        <DialogHeader className="items-center space-y-3 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f2ff] text-[#3b82f6]">
            <Info className="h-6 w-6" aria-hidden />
          </span>
          <DialogTitle className="text-[15px] font-semibold text-[var(--ie-ink)]">
            这张模板怎么用到页面上
          </DialogTitle>
          <DialogDescription className="text-[12px] text-[var(--ie-muted)]">
            可以加到当前页、做成新页，或替换当前页。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 pt-1">
          <EcomButtonPrimary
            type="button"
            className="h-11 w-full max-w-none rounded-xl text-[13px]"
            onClick={() => onChoose("append")}
          >
            添加到当前页
          </EcomButtonPrimary>
          <EcomButtonSecondary
            type="button"
            className="h-11 w-full rounded-xl text-[13px]"
            onClick={() => onChoose("new-page")}
          >
            新增页面
          </EcomButtonSecondary>
          <EcomButtonSecondary
            type="button"
            className="h-11 w-full rounded-xl text-[13px]"
            onClick={() => onChoose("current")}
          >
            替换当前页
          </EcomButtonSecondary>
        </div>
      </DialogContent>
    </Dialog>
  );
}
