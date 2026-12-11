"use client";

import { Maximize2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CanvasBrandLoadingLogo } from "@/components/home/canvas-brand-loading-logo";
import { PROJECT_COVER_MEDIA_FILL_CLASS } from "@/components/canvas/project-cover-media";
import {
  isMediaSrcLoaded,
  markMediaSrcLoaded,
} from "@/lib/canvas/loaded-media-src-cache";
import {
  prefersHoverVideoEnlarge,
  useHoverVideoEnlarge,
} from "@/components/home/hover-video-enlarge-preview";
import { makeVideoAudible, muteVideo } from "@/lib/canvas/hover-video-audio";
import { useLazyMediaActive } from "@/lib/canvas/use-lazy-media-active";
import { cn } from "@/lib/utils";

type Props = {
  url: string;
  alt: string;
  kind: "image" | "video";
  posterUrl?: string;
  placeholderLetter?: string;
  /** 弹层打开等场景：仅展示静态封面，禁用悬停播放 */
  calm?: boolean;
  /** 禁用居中放大预览（弹层内嵌封面等） */
  disableEnlargePreview?: boolean;
  /** 首屏网格等：跳过 IO 等待，直接加载媒体 */
  eager?: boolean;
  /** 列表悬停预览：只播画面，不解除 muted（默认 false = 首页案例可开声） */
  muteHoverPlayback?: boolean;
};

function MediaPlaceholder({
  letter,
  hint,
}: {
  letter?: string;
  hint?: string;
}) {
  return (
    <div className="absolute inset-0 z-[2] flex size-full flex-col items-center justify-center bg-gradient-to-br from-cyan-400/10 to-[var(--canvas-surface-2)] text-[var(--canvas-muted)]">
      <span className="text-3xl font-light text-white/25">
        {letter?.slice(0, 1) || "影"}
      </span>
      {hint ? <span className="mt-1 text-[10px] text-white/30">{hint}</span> : null}
    </div>
  );
}

function inactiveHint(kind: "image" | "video", failed: boolean, hasUrl: boolean) {
  if (hasUrl && failed) return "暂无图片";
  return kind === "video" ? "暂无成片" : "暂无预览";
}

function withCoverRetryToken(url: string, retry: number): string {
  if (retry <= 0) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}_cover=${retry}`;
}

/** 影视案例卡片媒体：视口内才加载；悬停格子内播放；点击右下角放大钮居中预览 */
export function FilmShowcaseCardMedia({
  url,
  alt,
  kind,
  posterUrl,
  placeholderLetter,
  calm = false,
  disableEnlargePreview = false,
  eager = false,
  muteHoverPlayback = false,
}: Props) {
  const [posterFailed, setPosterFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  /** 须与 SSR 一致为 false；挂载后再读模块缓存，避免 SPA 回首页 hydration 错位 */
  const [imageLoaded, setImageLoaded] = useState(false);
  const [staticVideoReady, setStaticVideoReady] = useState(false);
  /** 悬停播放层仅客户端挂载，避免 SSR/客户端 video 子树不一致 */
  const [hoverLayerEnabled, setHoverLayerEnabled] = useState(false);
  const [posterRetry, setPosterRetry] = useState(0);
  const [videoRetry, setVideoRetry] = useState(0);
  const enlarge = useHoverVideoEnlarge();
  const enlargeEnabled =
    !calm && !disableEnlargePreview && kind === "video" && Boolean(enlarge);

  const mediaUrl = url?.trim() ?? "";
  const poster = posterUrl?.trim();
  const effectivePoster =
    poster && !posterFailed
      ? withCoverRetryToken(poster, posterRetry)
      : undefined;
  const playbackUrl = withCoverRetryToken(mediaUrl, videoRetry);
  const showMedia = Boolean(mediaUrl) && !videoFailed;
  const { ref, active } = useLazyMediaActive<HTMLDivElement>(
    "360px",
    eager || hovering,
  );
  /** 仅悬停播放层延迟挂载；静态封面始终尝试加载 */
  const shouldMountHoverVideo =
    kind === "video" &&
    showMedia &&
    !calm &&
    hoverLayerEnabled &&
    (eager || active || hovering);
  const videoRef = useRef<HTMLVideoElement>(null);
  const staticVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setHoverLayerEnabled(true);
  }, []);

  useEffect(() => {
    setPosterFailed(false);
    setVideoFailed(false);
    setImageLoaded(isMediaSrcLoaded(poster || mediaUrl));
    setVideoReady(false);
    setStaticVideoReady(isMediaSrcLoaded(mediaUrl));
    setPosterRetry(0);
    setVideoRetry(0);
  }, [mediaUrl, poster, kind]);

  useEffect(() => {
    if (!hovering || !shouldMountHoverVideo || kind !== "video" || !showMedia) {
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      setVideoReady(true);
    }
    if (muteHoverPlayback) {
      muteVideo(el);
    } else {
      makeVideoAudible(el);
    }
    void el.play().catch(() => undefined);
  }, [hovering, shouldMountHoverVideo, kind, showMedia, muteHoverPlayback]);

  const onEnter = useCallback(() => {
    setHovering(true);
    setVideoReady(false);
  }, []);

  const onLeave = useCallback(() => {
    setHovering(false);
    setVideoReady(false);
    const el = videoRef.current;
    if (!el) return;
    muteVideo(el);
    el.pause();
    el.currentTime = 0;
  }, []);

  const onOpenEnlarge = useCallback(
    (event: React.MouseEvent | React.PointerEvent) => {
      event.stopPropagation();
      event.preventDefault();
      if (!enlargeEnabled) return;
      const el = videoRef.current ?? staticVideoRef.current;
      enlarge?.openPreview(
        { url: mediaUrl, posterUrl: effectivePoster, alt },
        el,
      );
    },
    [alt, effectivePoster, enlarge, enlargeEnabled, mediaUrl],
  );

  const onTouchToggle = useCallback(() => {
    if (!enlargeEnabled || prefersHoverVideoEnlarge()) return;
    enlarge?.toggleTouchPreview({
      url: mediaUrl,
      posterUrl: effectivePoster,
      alt,
    });
  }, [alt, effectivePoster, enlarge, enlargeEnabled, mediaUrl]);

  const onVideoReady = useCallback(() => setVideoReady(true), []);
  const onPosterError = useCallback(() => {
    if (posterRetry < 1) {
      setPosterRetry((n) => n + 1);
      setImageLoaded(false);
      return;
    }
    setPosterFailed(true);
  }, [posterRetry]);
  const onVideoError = useCallback(() => {
    if (videoRetry < 1) {
      setVideoRetry((n) => n + 1);
      setStaticVideoReady(false);
      setVideoReady(false);
      return;
    }
    setVideoFailed(true);
  }, [videoRetry]);

  const showHoverLoading =
    kind === "video" &&
    !calm &&
    hovering &&
    showMedia &&
    shouldMountHoverVideo &&
    !videoReady &&
    !videoFailed;

  if (!showMedia) {
    return (
      <MediaPlaceholder
        letter={placeholderLetter}
        hint={inactiveHint(kind, videoFailed, Boolean(mediaUrl))}
      />
    );
  }

  if (kind === "image") {
    return (
      <div ref={ref} className="relative size-full">
        {!imageLoaded ? (
          <MediaPlaceholder letter={placeholderLetter} hint="加载封面…" />
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={playbackUrl}
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0) {
              markMediaSrcLoaded(mediaUrl);
              setImageLoaded(true);
            }
          }}
          src={playbackUrl}
          alt={alt}
          className={PROJECT_COVER_MEDIA_FILL_CLASS}
          loading={eager || isMediaSrcLoaded(mediaUrl) ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => {
            markMediaSrcLoaded(mediaUrl);
            setImageLoaded(true);
          }}
          onError={onVideoError}
        />
      </div>
    );
  }

  const showStaticVideo = !effectivePoster || posterFailed;
  const staticCoverReady = showStaticVideo ? staticVideoReady : imageLoaded;

  return (
    <div
      ref={ref}
      className="relative size-full"
      onMouseEnter={!calm && showMedia ? onEnter : undefined}
      onMouseLeave={!calm && showMedia ? onLeave : undefined}
    >
      {!staticCoverReady ? (
        <MediaPlaceholder letter={placeholderLetter} hint="加载封面…" />
      ) : null}

      {effectivePoster ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={effectivePoster}
          src={effectivePoster}
          alt=""
          aria-hidden
          className={cn(
            PROJECT_COVER_MEDIA_FILL_CLASS,
            "pointer-events-none absolute inset-0 z-[1] transition-opacity duration-150",
            hovering && videoReady ? "opacity-0" : "opacity-100",
          )}
          loading={eager || isMediaSrcLoaded(poster) ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => {
            if (poster) markMediaSrcLoaded(poster);
            setImageLoaded(true);
          }}
          onError={onPosterError}
        />
      ) : null}

      {showStaticVideo ? (
        <video
          ref={staticVideoRef}
          key={playbackUrl}
          src={playbackUrl}
          className={cn(PROJECT_COVER_MEDIA_FILL_CLASS, "absolute inset-0 z-[1]")}
          muted
          playsInline
          preload="metadata"
          onLoadedData={() => setStaticVideoReady(true)}
          onCanPlay={() => setStaticVideoReady(true)}
          onError={onVideoError}
        />
      ) : null}

      {shouldMountHoverVideo ? (
        <div className="pointer-events-none absolute inset-0 z-[2]">
          <video
            ref={videoRef}
            key={`${playbackUrl}-hover`}
            src={playbackUrl}
            poster={effectivePoster}
            className={cn(
              PROJECT_COVER_MEDIA_FILL_CLASS,
              effectivePoster && !hovering ? "opacity-0" : "opacity-100",
              "pointer-events-auto transition-opacity duration-150",
            )}
            muted
            playsInline
            loop
            preload={calm || hovering ? "metadata" : "none"}
            onClick={enlargeEnabled ? onTouchToggle : undefined}
            onLoadedData={onVideoReady}
            onCanPlay={onVideoReady}
            onError={onVideoError}
          />
          {showHoverLoading ? (
            <div className="absolute inset-0 z-[5] flex items-center justify-center bg-black/35">
              <CanvasBrandLoadingLogo size="sm" />
            </div>
          ) : null}
          {enlargeEnabled && hovering ? (
            <button
              type="button"
              title="放大预览"
              aria-label="放大预览"
              className="pointer-events-auto absolute bottom-2 right-2 z-[6] inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-black/55 text-white/90 shadow-sm backdrop-blur-sm transition hover:border-white/35 hover:bg-black/70 hover:text-white"
              onPointerDown={onOpenEnlarge}
              onMouseDown={onOpenEnlarge}
              onClick={onOpenEnlarge}
            >
              <Maximize2 className="size-4 pointer-events-none" strokeWidth={2.25} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
