"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { QrTemplateJson } from "@/lib/quick-replica/qr-types";
import {
  isImageMediaUrl,
  resolveQrTemplateFullOutputVideoUrl,
  resolveQrTemplateShowcasePosterUrl,
} from "@/lib/quick-replica/qr-template-preview-media";
import { useIntersectionVisible } from "@/lib/use-intersection-visible";
import { BOOK_PORTAL_EXTERNAL_LINK_PROPS } from "@/lib/portal-nav";
import { homeV2QuickReplicaHref } from "@/lib/site-home-v2/links";

function resolveShowcaseVideoUrl(template: QrTemplateJson): string | null {
  return resolveQrTemplateFullOutputVideoUrl({
    id: template.id,
    source: template.source,
    category: template.category,
    output: template.output,
    thumbnailUrl: template.thumbnailUrl,
    reference: template.reference,
  });
}

function SiteHomeV2QrShowcaseTile({ template }: { template: QrTemplateJson }) {
  const { ref: tileRef, visible } = useIntersectionVisible<HTMLAnchorElement>("280px 0px");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hovering, setHovering] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);

  const videoUrl = resolveShowcaseVideoUrl(template);
  const posterUrl =
    resolveQrTemplateShowcasePosterUrl({
      thumbnailUrl: template.thumbnailUrl,
      reference: template.reference,
    }) ??
    (template.thumbnailUrl?.trim() && isImageMediaUrl(template.thumbnailUrl)
      ? template.thumbnailUrl.trim()
      : undefined);

  const imgSrc =
    posterUrl ??
    (template.thumbnailUrl?.trim() ? template.thumbnailUrl.trim() : undefined);

  const tryPlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    const start = () => {
      void el.play().catch(() => undefined);
    };
    if (el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      start();
      return;
    }
    el.addEventListener("canplay", start, { once: true });
    el.load();
  }, []);

  useEffect(() => {
    if (!visible || !hovering || !videoUrl) return;
    setVideoSrc(videoUrl);
  }, [visible, hovering, videoUrl]);

  useEffect(() => {
    if (!videoSrc || !hovering) return;
    const id = requestAnimationFrame(() => tryPlay());
    return () => cancelAnimationFrame(id);
  }, [videoSrc, hovering, tryPlay]);

  const onEnter = () => {
    if (!videoUrl) return;
    setHovering(true);
  };

  const onLeave = () => {
    setHovering(false);
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    try {
      el.currentTime = 0;
    } catch {
      /* ignore */
    }
  };

  const showVideoLayer = Boolean(videoUrl && visible && hovering && videoSrc);

  return (
    <a
      ref={tileRef}
      className={`qr-showcase-tile${videoUrl ? " qr-showcase-tile--video" : ""}`}
      href={homeV2QuickReplicaHref(template.id)}
      {...BOOK_PORTAL_EXTERNAL_LINK_PROPS}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <span className="qr-showcase-media">
        {imgSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className={`qr-showcase-thumb qr-showcase-thumb--poster${
              showVideoLayer ? " is-dimmed" : ""
            }`}
            src={visible ? imgSrc : undefined}
            alt={template.title || "复刻模板"}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        {videoUrl && visible ? (
          <video
            ref={videoRef}
            className={`qr-showcase-thumb qr-showcase-thumb--video${
              showVideoLayer ? " is-active" : ""
            }`}
            src={videoSrc ?? undefined}
            poster={posterUrl}
            muted
            loop
            playsInline
            preload="none"
            aria-hidden={!showVideoLayer}
            tabIndex={-1}
          />
        ) : null}
        {!imgSrc && !videoUrl ? (
          <span className="qr-showcase-thumb qr-showcase-thumb--empty" aria-hidden />
        ) : null}
        {videoUrl && !showVideoLayer ? (
          <span className="qr-showcase-video-hint" aria-hidden>
            <span className="qr-showcase-video-hint-glass">
              <span className="qr-showcase-video-hint-icon">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M7.15 4.35v15.3l12.7-7.65L7.15 4.35z" />
                </svg>
              </span>
            </span>
          </span>
        ) : null}
      </span>
      <p className="qr-showcase-title">{template.title || "未命名模板"}</p>
    </a>
  );
}

export function SiteHomeV2QrShowcaseGrid({
  templates,
}: {
  templates: QrTemplateJson[];
}) {
  return (
    <div className="qr-showcase-grid">
      {templates.map((t) => (
        <SiteHomeV2QrShowcaseTile key={t.id} template={t} />
      ))}
    </div>
  );
}