"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PortalKey, PortalNavItem } from "./portal-nav-items";
import { buildPortalNavItems } from "./portal-nav-items";

export type PortalNavVariant = "light" | "dark" | "canvas" | "story" | "quick-replica";

const VARIANT_CLASS: Record<
  PortalNavVariant,
  { trigger: string; triggerOpen: string; menu: string; active: string; idle: string; disabled: string }
> = {
  light: {
    trigger: "text-[#6e6e73] hover:bg-[#f5f5f7]",
    triggerOpen: "bg-[#f5f5f7] text-[#1d1d1f]",
    menu: "border-[#e5e5ea] bg-white text-[#1d1d1f] shadow-[0_12px_40px_rgba(0,0,0,0.12)]",
    active: "bg-[#f5f5f7] text-[#1d1d1f]",
    idle: "text-[#3a3a3c] hover:bg-[#f5f5f7]",
    disabled: "text-[#86868b]",
  },
  dark: {
    trigger: "text-white/80 hover:bg-white/10 hover:text-white",
    triggerOpen: "bg-white/15 text-white ring-1 ring-white/20",
    menu: "border-white/10 bg-[#1c1c1e] text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)]",
    active: "bg-white/15 text-white",
    idle: "text-white/80 hover:bg-white/10 hover:text-white",
    disabled: "text-white/45",
  },
  canvas: {
    trigger: "text-[var(--canvas-muted)] hover:bg-white/5 hover:text-white",
    triggerOpen: "bg-[var(--canvas-accent)]/15 text-[var(--canvas-accent)]",
    menu: "border-white/10 bg-[#1f1f1f] text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)]",
    active: "bg-[var(--canvas-accent)]/15 text-[var(--canvas-accent)]",
    idle: "text-white/80 hover:bg-white/5 hover:text-white",
    disabled: "text-[var(--canvas-muted)]",
  },
  story: {
    trigger: "text-white/60 hover:bg-white/5 hover:text-white",
    triggerOpen: "bg-white/10 text-white",
    menu: "border-white/10 bg-[#1a1a1a] text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)]",
    active: "bg-white/10 text-white",
    idle: "text-white/70 hover:bg-white/5 hover:text-white",
    disabled: "text-white/35",
  },
  "quick-replica": {
    trigger: "text-[var(--qr-text-muted)] hover:bg-white/5",
    triggerOpen: "bg-white/10 text-[var(--qr-text-primary)]",
    menu: "border-white/10 bg-[#161616] text-[var(--qr-text-primary)] shadow-[0_12px_40px_rgba(0,0,0,0.45)]",
    active: "bg-white/10 text-[var(--qr-text-primary)]",
    idle: "text-[var(--qr-text-muted)] hover:bg-white/5 hover:text-[var(--qr-text-primary)]",
    disabled: "text-[var(--qr-text-muted)]",
  },
};

export type FederatedPortalNavProps = {
  current: PortalKey;
  bookOrigin: string | null;
  variant?: PortalNavVariant;
  className?: string;
  /** 非当前站点链接在新标签打开（默认 true） */
  openOthersInNewTab?: boolean;
};

function MenuItem({
  item,
  isCurrent,
  styles,
  openOthersInNewTab,
  onNavigate,
}: {
  item: PortalNavItem;
  isCurrent: boolean;
  styles: (typeof VARIANT_CLASS)[PortalNavVariant];
  openOthersInNewTab: boolean;
  onNavigate: () => void;
}) {
  const base = `block w-full px-3 py-2 text-left text-sm transition ${isCurrent ? styles.active : styles.idle}`;

  if (!item.href) {
    return (
      <span className={`${base} ${styles.disabled}`} role="menuitem" aria-disabled="true">
        {item.label}
      </span>
    );
  }

  if (isCurrent) {
    return (
      <span className={base} role="menuitem" aria-current="page">
        {item.label}
      </span>
    );
  }

  return (
    <a
      href={item.href}
      className={base}
      role="menuitem"
      onClick={onNavigate}
      {...(openOthersInNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {item.label}
    </a>
  );
}

/** 跨门户导航：顶栏只留「应用」，点开后竖排各子站入口。 */
export function FederatedPortalNav({
  current,
  bookOrigin,
  variant = "light",
  className = "",
  openOthersInNewTab = true,
}: FederatedPortalNavProps) {
  const items = buildPortalNavItems(bookOrigin);
  const styles = VARIANT_CLASS[variant];
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [menuRect, setMenuRect] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const syncMenuPosition = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = 168;
    const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
    setMenuRect({ top: rect.bottom + 6, left });
  }, []);

  const closeMenu = useCallback(() => setOpen(false), []);

  const toggleMenu = useCallback(() => {
    setOpen((prev) => {
      if (prev) return false;
      syncMenuPosition();
      return true;
    });
  }, [syncMenuPosition]);

  useEffect(() => {
    if (!open) return;
    syncMenuPosition();
    const onScrollOrResize = () => syncMenuPosition();
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, syncMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (document.getElementById(menuId)?.contains(target)) return;
      closeMenu();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, closeMenu, menuId]);

  const menuPanel =
    open && menuRect && mounted ? (
      <div
        id={menuId}
        role="menu"
        aria-label="应用"
        style={{ top: menuRect.top, left: menuRect.left }}
        className={`fixed z-[300] min-w-[10.5rem] rounded-xl border py-1 ${styles.menu}`}
      >
        {items.map((item) => (
          <MenuItem
            key={item.key}
            item={item}
            isCurrent={item.key === current}
            styles={styles}
            openOthersInNewTab={openOthersInNewTab}
            onNavigate={closeMenu}
          />
        ))}
      </div>
    ) : null;

  return (
    <div ref={rootRef} className={`relative shrink-0 ${className}`.trim()}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm transition ${open ? styles.triggerOpen : styles.trigger}`}
        onClick={toggleMenu}
      >
        应用
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className={`size-3.5 opacity-80 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M4 6.2 8 10l4-3.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {menuPanel && typeof document !== "undefined" ? createPortal(menuPanel, document.body) : null}
    </div>
  );
}
