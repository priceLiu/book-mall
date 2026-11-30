"use client";

import { createPortal } from "react-dom";

import { EcomDialogCloseButton } from "@/components/ui/dialog";
import {
  ecomModalBackdropMouseDown,
  useEcomModalEscape,
} from "@/components/ui/ecom-modal-layer";
import { IMAGE_EDITOR_BACKGROUNDS } from "@/lib/image-editor-sticker-catalog";
import { imageEditorStickerSrc } from "@/lib/image-editor-sticker-assets";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (src: string) => void;
};

export function ImageEditorBackgroundPickerDialog({ open, onOpenChange, onPick }: Props) {
  useEcomModalEscape(open, () => onOpenChange(false));

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ie-background-picker-title"
      onMouseDown={ecomModalBackdropMouseDown(() => onOpenChange(false))}
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--ie-divider)] px-4 py-3">
          <h2 id="ie-background-picker-title" className="text-sm font-semibold text-[var(--ie-ink)]">
            背景库
          </h2>
          <EcomDialogCloseButton onClick={() => onOpenChange(false)} />
        </div>
        <div className="ecom-scrollbar-thin flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-2">
            {IMAGE_EDITOR_BACKGROUNDS.map((item) => {
              const src = imageEditorStickerSrc(item.src);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="overflow-hidden rounded-lg border border-[var(--ie-border-soft)] bg-white text-left transition hover:border-[var(--ie-border)]"
                  onClick={() => {
                    onPick(src);
                    onOpenChange(false);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="aspect-[4/3] w-full object-cover" draggable={false} />
                  <span className="block py-1.5 text-center text-[11px] text-[var(--ie-ink)]">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}