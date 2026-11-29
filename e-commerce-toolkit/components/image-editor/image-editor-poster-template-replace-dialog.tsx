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

export type PosterTemplateReplaceMode = "current" | "all";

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
            使用模板后，当前内容将会被替换
          </DialogTitle>
          <DialogDescription className="sr-only">选择替换范围</DialogDescription>
        </DialogHeader>
        <div className="flex gap-3 pt-1">
          <EcomButtonSecondary
            type="button"
            className="h-11 flex-1 rounded-xl text-[13px]"
            onClick={() => onChoose("current")}
          >
            替换当前页面
          </EcomButtonSecondary>
          <EcomButtonPrimary type="button" className="h-11 flex-1 rounded-xl text-[13px]" onClick={() => onChoose("all")}>
            替换全部页面
          </EcomButtonPrimary>
        </div>
      </DialogContent>
    </Dialog>
  );
}