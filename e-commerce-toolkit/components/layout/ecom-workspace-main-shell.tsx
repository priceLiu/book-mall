"use client";

import { cn } from "@/lib/utils";
import {
  ECOM_WORKSPACE_HEADER_CLASS,
  ECOM_WORKSPACE_HEADER_COMPACT_CLASS,
  ECOM_WORKSPACE_SHELL_CLASS,
  ECOM_WORKSPACE_SHELL_FLEX_CLASS,
} from "@/lib/ecom-workspace-chrome";

type ShellProps = {
  children: React.ReactNode;
  className?: string;
  /** 在双栏布局中作为 flex-1 子项（如商品套图内容列） */
  flexChild?: boolean;
};

export function EcomWorkspaceMainShell({ children, className, flexChild }: ShellProps) {
  return (
    <div
      className={cn(flexChild ? ECOM_WORKSPACE_SHELL_FLEX_CLASS : ECOM_WORKSPACE_SHELL_CLASS, className)}
    >
      {children}
    </div>
  );
}

type HeaderProps = {
  children: React.ReactNode;
  className?: string;
  compact?: boolean;
  sticky?: boolean;
};

export function EcomWorkspaceMainHeader({ children, className, compact, sticky }: HeaderProps) {
  return (
    <header
      className={cn(
        compact ? ECOM_WORKSPACE_HEADER_COMPACT_CLASS : ECOM_WORKSPACE_HEADER_CLASS,
        sticky && "sticky top-0 z-20",
        className,
      )}
    >
      {children}
    </header>
  );
}