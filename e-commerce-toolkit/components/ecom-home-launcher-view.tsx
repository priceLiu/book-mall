"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  buildEcomHomeLauncherCategories,
  type EcomHomeLauncherCategory,
} from "@/lib/ecom-home-launcher-categories";
import {
  ecomHomeTileIcon,
  ecomHomeTileIsDark,
} from "@/lib/ecom-home-tile-backgrounds";
import type { EcomModuleDef } from "@/lib/modules/registry";
import { cn } from "@/lib/utils";

export const ECOM_HOME_LAUNCHER_GRID_GAP_PX = 4;
export const ECOM_HOME_LAUNCHER_COLUMN_GAP_PX = 100;
export const ECOM_HOME_LAUNCHER_BAND_EXTRA_Y_PX = 52;
const MIN_TILE_PX = 56;
const MAX_TILE_PX = 168;
export const ECOM_HOME_LAUNCHER_HANDLE_W_PX = 56;
export const ECOM_HOME_LAUNCHER_HANDLE_H_PX = 20;
export const ECOM_HOME_LAUNCHER_COLLAPSE_MS = 520;

export type EcomHomeLauncherPhase = "open" | "collapsing" | "collapsed" | "expanding";

type GridLayout = { cols: number; rows: number; tilePx: number };

function homeOrangeBandBackgroundColor(): string {
  return "color-mix(in srgb, var(--ecom-brand-orange) 72%, transparent)";
}

function gridPixelSize(cols: number, rows: number, tilePx: number) {
  return {
    w: cols * tilePx + Math.max(0, cols - 1) * ECOM_HOME_LAUNCHER_GRID_GAP_PX,
    h: rows * tilePx + Math.max(0, rows - 1) * ECOM_HOME_LAUNCHER_GRID_GAP_PX,
  };
}

function computeGridLayout(
  count: number,
  width: number,
  height: number,
  maxTilePx = Number.POSITIVE_INFINITY,
): GridLayout {
  if (count <= 0 || width <= 0 || height <= 0) {
    return { cols: 1, rows: 1, tilePx: MIN_TILE_PX };
  }
  let bestCols = 4;
  let bestSide = 0;
  const maxCols = Math.min(12, Math.max(2, Math.floor(width / MIN_TILE_PX)));
  for (let cols = 2; cols <= maxCols; cols++) {
    const rows = Math.ceil(count / cols);
    const tileW = (width - ECOM_HOME_LAUNCHER_GRID_GAP_PX * (cols - 1)) / cols;
    const tileH = (height - ECOM_HOME_LAUNCHER_GRID_GAP_PX * (rows - 1)) / rows;
    const side = Math.floor(Math.min(tileW, tileH));
    if (side > bestSide) {
      bestSide = side;
      bestCols = cols;
    }
  }
  const rows = Math.ceil(count / bestCols);
  const tilePx = Math.max(MIN_TILE_PX, Math.min(bestSide, maxTilePx));
  return { cols: bestCols, rows, tilePx };
}

function computeCenteredDualGridLayout(
  categories: EcomHomeLauncherCategory[],
  areaWidth: number,
  gridHeight: number,
): Record<string, GridLayout> {
  const ecom = categories.find((c) => c.id === "ecom");
  const marketing = categories.find((c) => c.id === "marketing");
  const ecomCount = ecom?.modules.length ?? 0;
  const marketingCount = marketing?.modules.length ?? 0;

  const fallbackEcom = computeGridLayout(
    ecomCount,
    Math.max((areaWidth - ECOM_HOME_LAUNCHER_COLUMN_GAP_PX) * 0.58, 240),
    gridHeight,
    MAX_TILE_PX,
  );

  if (areaWidth <= 0 || gridHeight <= 0 || ecomCount <= 0) {
    return {
      ecom: fallbackEcom,
      marketing: {
        cols: Math.min(3, Math.max(1, marketingCount)),
        rows: Math.max(1, Math.ceil(marketingCount / 3)),
        tilePx: fallbackEcom.tilePx,
      },
    };
  }

  for (let tile = MAX_TILE_PX; tile >= MIN_TILE_PX; tile--) {
    for (let ecomCols = Math.min(8, ecomCount); ecomCols >= 3; ecomCols--) {
      const ecomRows = Math.ceil(ecomCount / ecomCols);
      const ecomSize = gridPixelSize(ecomCols, ecomRows, tile);
      if (ecomSize.h > gridHeight + 1) continue;

      for (let mktCols = Math.min(6, marketingCount); mktCols >= 2; mktCols--) {
        const mktRows = Math.ceil(marketingCount / mktCols);
        const mktSize = gridPixelSize(mktCols, mktRows, tile);
        if (mktSize.h > gridHeight + 1) continue;

        const totalW = ecomSize.w + ECOM_HOME_LAUNCHER_COLUMN_GAP_PX + mktSize.w;
        if (totalW > areaWidth + 1) continue;

        return {
          ecom: { cols: ecomCols, rows: ecomRows, tilePx: tile },
          marketing: { cols: mktCols, rows: mktRows, tilePx: tile },
        };
      }
    }
  }

  return {
    ecom: fallbackEcom,
    marketing: computeGridLayout(
      marketingCount,
      Math.max((areaWidth - ECOM_HOME_LAUNCHER_COLUMN_GAP_PX) * 0.38, 200),
      gridHeight,
      fallbackEcom.tilePx,
    ),
  };
}

function EcomHomeLauncherTile({
  module,
  disabled,
  onPick,
}: {
  module: EcomModuleDef;
  disabled: boolean;
  onPick: (module: EcomModuleDef) => void;
}) {
  const Icon = ecomHomeTileIcon(module);
  const dark = ecomHomeTileIsDark(module.id);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPick(module)}
      className={cn(
        "group relative flex aspect-square h-full w-full min-h-0 min-w-0 overflow-hidden rounded-[14px] text-left",
        "shadow-sm transition-[transform,box-shadow,border-color] duration-300 ease-out motion-reduce:transition-none",
        "disabled:pointer-events-none disabled:opacity-60",
        dark ? "border border-white/10 text-white" : "border border-black/[0.08] text-[var(--ecom-ink)]",
        "hover:z-[2] hover:-translate-y-2 motion-reduce:hover:translate-y-0 hover:border-[var(--ecom-brand-orange)]/45",
        "hover:shadow-[0_14px_28px_-8px_rgba(0,0,0,0.18)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ecom-brand-orange)]/50",
      )}
    >
      <div
        className={cn(
          "absolute inset-0 transition duration-300",
          dark
            ? "bg-[#121212] group-hover:bg-[#181818]"
            : "bg-[#fafafa] group-hover:bg-[#f0f0f0]",
        )}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center pb-7 sm:pb-8"
        aria-hidden
      >
        <Icon
          className={cn(
            "h-[44%] w-[44%] max-h-[4.25rem] max-w-[4.25rem] stroke-[1.25] transition duration-300",
            dark
              ? "text-white/35 group-hover:scale-105 group-hover:text-white/50"
              : "text-black/[0.12] group-hover:scale-105 group-hover:text-black/20",
          )}
        />
      </div>
      <div className="absolute inset-x-0 bottom-0 z-[1] px-1.5 pb-2 pt-1 sm:px-2 sm:pb-2.5">
        <span
          className={cn(
            "ecom-home-tile-label text-[11px] font-semibold leading-snug sm:text-xs md:text-[13px]",
            dark ? "text-white" : "text-inherit",
          )}
        >
          {module.title}
        </span>
      </div>
    </button>
  );
}

function EcomHomeLauncherCategoryColumn({
  category,
  grid,
  tilesDisabled,
  onPickModule,
}: {
  category: EcomHomeLauncherCategory;
  grid: GridLayout;
  tilesDisabled: boolean;
  onPickModule: (module: EcomModuleDef) => void;
}) {
  const gridStyle = useMemo(
    () => ({
      gap: ECOM_HOME_LAUNCHER_GRID_GAP_PX,
      gridTemplateColumns: `repeat(${grid.cols}, ${grid.tilePx}px)`,
      gridTemplateRows: `repeat(${grid.rows}, ${grid.tilePx}px)`,
    }),
    [grid.cols, grid.rows, grid.tilePx],
  );

  return (
    <section className="shrink-0" aria-label={category.label}>
      <div className="grid shrink-0" style={gridStyle}>
        {category.modules.map((m) => (
          <EcomHomeLauncherTile
            key={m.id}
            module={m}
            disabled={tilesDisabled}
            onPick={onPickModule}
          />
        ))}
      </div>
    </section>
  );
}

export type EcomHomeLauncherHandleProps = {
  visible: boolean;
  mode?: "expand" | "collapse";
  pendingTitle?: string | null;
  onPress: () => void;
};

export function EcomHomeLauncherHandle({
  visible,
  mode = "expand",
  pendingTitle,
  onPress,
}: EcomHomeLauncherHandleProps) {
  const collapse = mode === "collapse";
  const HandleIcon = collapse ? ChevronUp : ChevronDown;
  const hoverHint = collapse ? "收起功能" : "展示功能";

  return (
    <div
      className={cn(
        "relative z-[3] flex w-full shrink-0 justify-center motion-reduce:transition-none",
        "transition-[height,opacity] duration-300 ease-out",
        visible ? "opacity-100" : "pointer-events-none h-0 overflow-hidden opacity-0",
      )}
      style={{ height: visible ? ECOM_HOME_LAUNCHER_HANDLE_H_PX : 0 }}
    >
      <div className="group/handle relative">
        <button
          type="button"
          className={cn(
            "flex items-center justify-center rounded-b-md shadow-sm",
            "bg-[var(--ecom-brand-orange)] text-white",
            "hover:bg-[var(--ecom-brand-orange-deep)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ecom-brand-orange-deep)] focus-visible:ring-offset-1",
            visible ? "pointer-events-auto cursor-pointer" : "pointer-events-none",
          )}
          style={{
            width: ECOM_HOME_LAUNCHER_HANDLE_W_PX,
            height: ECOM_HOME_LAUNCHER_HANDLE_H_PX,
          }}
          aria-expanded={collapse}
          aria-label={
            collapse
              ? "收起功能"
              : pendingTitle
                ? `展示功能，可打开：${pendingTitle}`
                : "展示功能"
          }
          onClick={() => {
            if (visible) onPress();
          }}
        >
          <HandleIcon className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden />
        </button>

        <div
          className={cn(
            "pointer-events-none absolute top-full left-1/2 z-10 flex -translate-x-1/2 flex-col items-center pt-0.5",
            "opacity-0 transition-opacity duration-150",
            "group-hover/handle:opacity-100 group-focus-within/handle:opacity-100",
            "motion-reduce:opacity-100",
          )}
          role="tooltip"
        >
          <span className="h-0 w-0 border-x-[5px] border-b-[6px] border-x-transparent border-b-[var(--ecom-brand-orange)]" />
          <span className="whitespace-nowrap rounded-md bg-[var(--ecom-brand-orange)] px-2 py-1 text-[11px] font-medium leading-none text-white shadow-sm">
            {hoverHint}
          </span>
        </div>
      </div>
    </div>
  );
}

export type EcomHomeLauncherBodyProps = {
  variant?: "workspace" | "landing";
  className?: string;
  phase: EcomHomeLauncherPhase;
  tilesDisabled: boolean;
  onPickModule: (module: EcomModuleDef) => void;
  onTransitionEnd: () => void;
  /** 内容区顶部为壳层手柄留白 */
  contentInsetTop?: number;
};

export function EcomHomeLauncherBody({
  variant = "workspace",
  className,
  phase,
  tilesDisabled,
  onPickModule,
  onTransitionEnd,
  contentInsetTop = 0,
}: EcomHomeLauncherBodyProps) {
  const categories = useMemo(() => buildEcomHomeLauncherCategories(), []);
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [bandBleedX, setBandBleedX] = useState({ left: 0, right: 0 });
  const [contentHeight, setContentHeight] = useState(480);
  const [layouts, setLayouts] = useState<Record<string, GridLayout>>(() =>
    computeCenteredDualGridLayout(categories, 1200, 600),
  );

  const isPanelOpen = phase === "open" || phase === "expanding";
  const contentTranslateY =
    phase === "open" || phase === "expanding" ? 0 : -contentHeight;

  useLayoutEffect(() => {
    const host = viewportRef.current;
    if (!host) return;

    const measure = () => {
      const rect = host.getBoundingClientRect();
      const contentH = Math.max(
        120,
        rect.height - contentInsetTop - ECOM_HOME_LAUNCHER_HANDLE_H_PX,
      );
      setLayouts(computeCenteredDualGridLayout(categories, rect.width, contentH));
      const bleedTarget = host.closest("main") ?? host.parentElement;
      if (bleedTarget) {
        const bleedRect = bleedTarget.getBoundingClientRect();
        setBandBleedX({
          left: Math.max(0, rect.left - bleedRect.left),
          right: Math.max(0, bleedRect.right - rect.right),
        });
      } else {
        setBandBleedX({ left: 0, right: 0 });
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    if (host.parentElement) ro.observe(host.parentElement);
    const main = host.closest("main");
    if (main) ro.observe(main);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [categories, contentInsetTop]);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const measureContent = () => {
      setContentHeight(content.offsetHeight);
    };
    measureContent();
    const ro = new ResizeObserver(measureContent);
    ro.observe(content);
    return () => ro.disconnect();
  }, [layouts, phase, contentInsetTop]);

  const ecomGrid = layouts.ecom ?? { cols: 5, rows: 4, tilePx: MAX_TILE_PX };
  const marketingGrid = layouts.marketing ?? { cols: 3, rows: 3, tilePx: MAX_TILE_PX };
  const gridBlockHeight = Math.max(
    gridPixelSize(ecomGrid.cols, ecomGrid.rows, ecomGrid.tilePx).h,
    gridPixelSize(marketingGrid.cols, marketingGrid.rows, marketingGrid.tilePx).h,
  );
  const orangeBandHeight = gridBlockHeight + ECOM_HOME_LAUNCHER_BAND_EXTRA_Y_PX * 2;

  if (phase === "collapsed") return null;

  return (
    <div
      ref={viewportRef}
      className={cn(
        "absolute inset-0 min-h-0 w-full overflow-x-visible overflow-y-hidden",
        variant === "landing" ? "bg-[var(--ecom-shell-bg)]" : "bg-[var(--ecom-workspace-bg)]",
        className,
      )}
    >
      <div
        ref={contentRef}
        className={cn(
          "absolute inset-x-0 flex min-h-0 flex-col items-center justify-center will-change-transform motion-reduce:transition-none",
        )}
        style={{
          top: contentInsetTop,
          bottom: 0,
          transform: `translateY(${contentTranslateY}px)`,
          transitionProperty: "transform",
          transitionDuration: `${ECOM_HOME_LAUNCHER_COLLAPSE_MS}ms`,
          transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)",
        }}
        onTransitionEnd={(e) => {
          if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
          onTransitionEnd();
        }}
      >
        <div
          className="pointer-events-none absolute top-1/2 z-0 -translate-y-1/2"
          style={{
            left: -bandBleedX.left,
            width: `calc(100% + ${bandBleedX.left + bandBleedX.right}px)`,
            height: orangeBandHeight,
            backgroundColor: homeOrangeBandBackgroundColor(),
          }}
          aria-hidden
        />
        <div
          className="relative z-[1] flex max-h-full max-w-full shrink-0 items-center"
          style={{ gap: ECOM_HOME_LAUNCHER_COLUMN_GAP_PX }}
        >
          {categories.map((cat) => (
            <EcomHomeLauncherCategoryColumn
              key={cat.id}
              category={cat}
              tilesDisabled={tilesDisabled}
              onPickModule={onPickModule}
              grid={
                layouts[cat.id] ??
                (cat.id === "ecom" ? ecomGrid : { cols: 3, rows: 3, tilePx: MAX_TILE_PX })
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}