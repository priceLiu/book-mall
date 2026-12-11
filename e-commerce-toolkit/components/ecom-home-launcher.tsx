"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import {
  ECOM_HOME_LAUNCHER_HANDLE_H_PX,
  EcomHomeLauncherBody,
  EcomHomeLauncherHandle,
  type EcomHomeLauncherPhase,
} from "@/components/ecom-home-launcher-view";
import {
  hasEcomHomeNavUnsaved,
  runEcomHomeNavSave,
} from "@/lib/ecom-home-nav-unsaved";
import type { EcomModuleDef } from "@/lib/modules/registry";
import { cn } from "@/lib/utils";

import { useEcomHomeLauncherShell } from "./ecom-home-launcher-provider";

type EcomHomeLauncherProps = {
  variant?: "workspace" | "landing";
  className?: string;
};

/** 未登录落地页等场景；已登录工作区由 `EcomHomeLauncherChrome` 接管 */
export function EcomHomeLauncher({
  variant = "workspace",
  className,
}: EcomHomeLauncherProps) {
  const shell = useEcomHomeLauncherShell();
  if (shell.enabled) return null;

  return <EcomHomeLauncherStandalone variant={variant} className={className} />;
}

function EcomHomeLauncherStandalone({
  variant = "workspace",
  className,
}: EcomHomeLauncherProps) {
  const router = useRouter();
  const { confirm, alert } = useDialogs();
  const [phase, setPhase] = useState<EcomHomeLauncherPhase>("open");
  const [pendingNav, setPendingNav] = useState<{ href: string; title: string } | null>(null);

  const isPanelOpen = phase === "open" || phase === "expanding";

  const expandPanel = useCallback(() => {
    setPhase("expanding");
  }, []);

  const onBodyTransitionEnd = useCallback(() => {
    if (phase === "collapsing") {
      setPhase("collapsed");
      if (pendingNav?.href) router.push(pendingNav.href);
      return;
    }
    if (phase === "expanding") {
      setPhase("open");
      setPendingNav(null);
    }
  }, [phase, pendingNav?.href, router]);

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

      setPendingNav({ href: module.href, title: module.title });

      if (motionReduced) {
        router.push(module.href);
        setPendingNav(null);
        return;
      }

      setPhase("collapsing");
    },
    [phase, resolveUnsavedBeforeLeave, router],
  );

  return (
    <div className={cn("relative h-full min-h-0 w-full", className)}>
      <EcomHomeLauncherHandle
        visible={!isPanelOpen}
        pendingTitle={pendingNav?.title}
        onPress={expandPanel}
      />
      <EcomHomeLauncherBody
        variant={variant}
        phase={phase}
        tilesDisabled={phase !== "open"}
        onPickModule={startCollapseTo}
        onTransitionEnd={onBodyTransitionEnd}
        contentInsetTop={!isPanelOpen ? ECOM_HOME_LAUNCHER_HANDLE_H_PX : 0}
        className="relative h-full"
      />
    </div>
  );
}