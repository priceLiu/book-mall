"use client";

import { useCallback, useState } from "react";
import {
  buildPublisherDesktopHandoffUrl,
  buildPublisherPublishUrl,
  type PublishHandoff,
} from "@private/publisher-client";

import { EcomDialogCloseButton } from "@/components/ui/dialog";

type Props = {
  title?: string;
  content: string;
  images?: string[];
  videoUrl?: string;
  triggerLabel?: string;
};

function publisherWebOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_PUBLISHER_WEB_ORIGIN?.trim() ||
    "http://localhost:3011"
  ).replace(/\/$/, "");
}

function bookDownloadUrl(): string {
  const book =
    process.env.NEXT_PUBLIC_BOOK_MALL_ORIGIN?.trim() ||
    process.env.NEXT_PUBLIC_MAIN_SITE_ORIGIN?.trim() ||
    "http://localhost:3000";
  return `${book.replace(/\/$/, "")}/publisher/download`;
}

export function EcomPublishDialog({
  title: initialTitle = "",
  content,
  images,
  videoUrl,
  triggerLabel = "一键发布",
}: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [status, setStatus] = useState<string | null>(null);

  const handoff = useCallback((): PublishHandoff => {
    const assets: PublishHandoff["assets"] = [];
    for (const url of images ?? []) {
      if (url.trim()) assets.push({ kind: "image", ossUrl: url.trim(), title });
    }
    if (videoUrl?.trim()) {
      assets.push({ kind: "video", ossUrl: videoUrl.trim(), title });
    }
    return {
      v: 1,
      title,
      content,
      assets,
      source: "ecom",
    };
  }, [content, images, title, videoUrl]);

  const openDesktop = useCallback(() => {
    const payload = handoff();
    window.location.href = buildPublisherDesktopHandoffUrl(payload);
    setStatus("正在唤起一键发布桌面端。若未安装，请打开下载页。");
    window.setTimeout(() => {
      window.open(bookDownloadUrl(), "_blank", "noopener,noreferrer");
    }, 1200);
  }, [handoff]);

  const openWebFallback = useCallback(() => {
    window.open(
      buildPublisherPublishUrl(publisherWebOrigin(), handoff()),
      "_blank",
      "noopener,noreferrer",
    );
    setStatus("已打开网页降级发布。");
  }, [handoff]);

  if (!open) {
    return (
      <button
        type="button"
        className="rounded-lg border border-[var(--ecom-hairline)] px-3 py-1.5 text-xs text-[var(--ecom-ink)] hover:bg-black/[0.03]"
        onClick={() => setOpen(true)}
      >
        {triggerLabel}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-5 pr-12 shadow-xl">
        <EcomDialogCloseButton onClick={() => setOpen(false)} />
        <h3 className="mb-3 text-base font-semibold text-[var(--ecom-ink)]">一键发布到社交平台</h3>
        <input
          className="mb-2 w-full rounded-xl border px-3 py-2 text-sm"
          placeholder="标题（可选）"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <p className="mb-2 line-clamp-4 rounded-xl bg-[var(--ecom-parchment)] p-3 text-xs text-[var(--ecom-muted)]">
          {content}
        </p>
        <p className="mb-3 text-xs text-[var(--ecom-muted)]">
          主路径打开一键发布桌面端并预填素材。网页 + 扩展仅作降级。
        </p>
        {status ? <p className="mb-2 text-xs text-[var(--ecom-muted)]">{status}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="rounded-lg border px-3 py-1.5 text-sm"
            onClick={openWebFallback}
          >
            网页降级
          </button>
          <button
            type="button"
            className="rounded-lg bg-[var(--ecom-primary)] px-3 py-1.5 text-sm text-white"
            onClick={openDesktop}
          >
            打开发布桌面端
          </button>
        </div>
      </div>
    </div>
  );
}
