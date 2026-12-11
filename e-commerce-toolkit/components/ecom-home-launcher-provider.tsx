"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import {
  ECOM_HOME_LAUNCHER_COLLAPSE_MS,
  ECOM_HOME_LAUNCHER_HANDLE_H_PX,
  EcomHomeLauncherBody,
  EcomHomeLauncherHandle,
  type EcomHomeLauncherPhase,
} from "@/components/ecom-home-launcher-view";
import {
  hasEcomHomeNavUnsaved,
  runEcomHomeNavSave,
} from "@/lib/ecom-home-nav-unsaved";
import { isEcomNavPersistentPath } from "@/lib/ecom-browse-hub-paths";
import type { EcomModuleDef } from "@/lib/modules/registry";
import { cn } from "@/lib/utils";

type PendingNav = { href: string; title: string };

type EcomHomeLauncherContextValue = {
  enabled: boolean;
};

const EcomHomeLauncherContext = createContext<EcomHomeLauncherContextValue>({
  enabled: false,
});

export function useEcomHomeLauncherShell() {
  return useContext(EcomHomeLauncherContext);
}

type ProviderProps = {
  enabled: boolean;
  children: ReactNode;
};

export function EcomHomeLauncherProvider({ enabled, children }: ProviderProps) {
  return (
    <EcomHomeLauncherContext.Provider value={{ enabled }}>
      {children}
    </EcomHomeLauncherContext.Provider>
  );
}

export function EcomHomeLauncherChrome() {
  const { enabled } = useEcomHomeLauncherShell();
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { confirm, alert } = useDialogs();

  const [phase, setPhase] = useState<EcomHomeLauncherPhase>(() =>
    pathname === "/" ? "open" : "collapsed",
  );
  const [pendingNav, setPendingNav] = useState<PendingNav | null>(null);
  const navigateAfterCollapseRef = useRef(false);
  const leavingHomeRef = useRef(false);
  const prevPathRef = useRef(pathname);

  const onHome = pathname === "/";
  const inToolkit = isEcomNavPersistentPath(pathname);
  const showChrome = enabled && inToolkit;

  const isPanelOpen = phase === "open" || phase === "expanding";
  const expandHandleVisible = showChrome && !isPanelOpen;
  const collapseHandleVisible = showChrome && phase === "open" && !onHome;
  const handleVisible = expandHandleVisible || collapseHandleVisible;
  const handleMode: "expand" | "collapse" = collapseHandleVisible ? "collapse" : "expand";
  const showBody =
    showChrome &&
    phase !== "collapsed" &&
    (onHome || phase === "collapsing" || phase === "expanding" || phase === "open");
  useEffect(() => {
    if (!showChrome) return;
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;

    if (pathname !== "/") {
      leavingHomeRef.current = false;
    }

    if (pathname === "/") {
      if (phase === "collapsing" || leavingHomeRef.current) return;
      setPhase("open");
      return;
    }

    if (prev === "/" && pathname !== "/" && phase === "open") {
      setPhase("collapsed");
    }
  }, [pathname, showChrome, phase]);

  const flushNavigate = useCallback(() => {
    const href = pendingNav?.href;
    if (!href || !navigateAfterCollapseRef.current) return;
    navigateAfterCollapseRef.current = false;
    const title = pendingNav.title;
    setPendingNav({ href, title });
    setPhase("collapsed");
    router.push(href);
  }, [pendingNav, router]);

  const expandPanel = useCallback(() => {
    navigateAfterCollapseRef.current = false;
    // 从收起态展开时 DOM 会重新挂载，无法可靠播放位移动画，直接 open 避免卡在 expanding
    setPhase("open");
  }, []);

  const onBodyTransitionEnd = useCallback(() => {
    if (phase === "collapsing") {
      setPhase("collapsed");
      if (navigateAfterCollapseRef.current) {
        window.setTimeout(flushNavigate, 160);
      }
      return;
    }
    if (phase === "expanding") {
      setPhase("open");
    }
  }, [phase, flushNavigate]);

  useEffect(() => {
    if (phase !== "collapsing") return;
    const id = window.setTimeout(() => {
      onBodyTransitionEnd();
    }, ECOM_HOME_LAUNCHER_COLLAPSE_MS + 100);
    return () => window.clearTimeout(id);
  }, [phase, onBodyTransitionEnd]);

  const resolveUnsavedBeforeLeave = useCallback(async (): Promise<boolean> => {
    if (!hasEcomHomeNavUnsaved()) return true;

    const discard = await confirm({
      title: "有未保存的内容",
      message: "可先保存再离开；也可以不保存，直接打开所选功能。",
      confirmLabel: "不保存，继续",
      cancelLabel: "取消",
    });
    if (discard) return true;

    const trySave = await confirm({
      title: "先保存？",
      message: "当前有未保存的编辑。保存后再进入其他功能，或取消留在当前页面。",
      confirmLabel: "保存并继续",
      cancelLabel: "留在当前",
    });
    if (!trySave) return false;
    const saved = await runEcomHomeNavSave();
    if (!saved) {
      await alert({
        title: "无法保存",
        message: "请先在当前工作区完成保存后，再选择其他功能。",
        variant: "error",
      });
    }
    return saved;
  }, [alert, confirm]);

  const startCollapseTo = useCallback(
    async (module: EcomModuleDef) => {
      if (phase !== "open") return;
      const allowed = await resolveUnsavedBeforeLeave();
      if (!allowed) return;

      const motionReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const sameRoute = pathname === module.href || pathname.startsWith(`${module.href}/`);
      setPendingNav({ href: module.href, title: module.title });

      if (sameRoute) {
        navigateAfterCollapseRef.current = false;
        if (motionReduced) {
          setPhase("collapsed");
        } else {
          setPhase("collapsing");
        }
        return;
      }

      navigateAfterCollapseRef.current = true;
      leavingHomeRef.current = true;

      if (motionReduced) {
        setPhase("collapsed");
        router.push(module.href);
        return;
      }

      setPhase("collapsing");
    },
    [phase, pathname, resolveUnsavedBeforeLeave, router],
  );

  const collapseOverlay = useCallback(() => {
    if (phase !== "open" || onHome) return;
    navigateAfterCollapseRef.current = false;
    setPhase("collapsing");
  }, [onHome, phase]);

  if (!showChrome) return null;

  const handleTitle =
    pendingNav?.title ??
    (onHome ? null : "切换功能");

  const tilesDisabled = phase === "collapsing";
  /** 仅「展开」条与方格同屏叠放时（收起动画中）需要让位 */
  const bodyInsetTop = expandHandleVisible && showBody ? ECOM_HOME_LAUNCHER_HANDLE_H_PX : 0;
  const interactive = handleVisible || showBody;

  const onHandlePress = () => {
    if (handleMode === "collapse") {
      collapseOverlay();
      return;
    }
    expandPanel();
  };

  return (
    <div
      className={cn(
        "absolute inset-x-0 top-0 z-[240]",
        interactive ? "pointer-events-auto" : "pointer-events-none",
        showBody ? "bottom-0" : "",
      )}
      data-ecom-home-launcher-chrome
    >
      <div
        className={cn(
          "relative flex h-full flex-col",
          showBody ? "absolute inset-0" : "",
        )}
      >
        <EcomHomeLauncherHandle
          visible={handleVisible}
          mode={handleMode}
          pendingTitle={handleTitle}
          onPress={onHandlePress}
        />

        {showBody ? (
          <div className="relative z-[1] min-h-0 flex-1">
            <EcomHomeLauncherBody
              variant="workspace"
              phase={phase}
              tilesDisabled={tilesDisabled}
              onPickModule={startCollapseTo}
              onTransitionEnd={onBodyTransitionEnd}
              contentInsetTop={bodyInsetTop}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}