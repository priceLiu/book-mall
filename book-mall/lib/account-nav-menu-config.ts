import type { LucideIcon } from "lucide-react";
import type { BillingPersona } from "@prisma/client";
import {
  Boxes,
  Copy,
  CreditCard,
  GraduationCap,
  Home,
  LayoutGrid,
  LogOut,
  MonitorSmartphone,
  Send,
  Settings,
  Shield,
  Sparkles,
  User,
  Wallet,
  Wrench,
  BarChart3,
  Receipt,
  ScrollText,
  Activity,
  Gift,
  Wand2,
  Users,
} from "lucide-react";

import type { ReferralSharePersona } from "@/lib/referral/referral-share-persona";

export type AccountNavLinkItem = {
  kind: "link";
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  /** 外链（finance-web 等），新标签打开 */
  external?: boolean;
  /** 站内跳转也新标签打开（如经 /account/usage 再 302 到 finance-web） */
  openInNewTab?: boolean;
};

export type AccountNavActionItem = {
  kind: "action";
  id: string;
  label: string;
  icon: LucideIcon;
  /** 站内统一橙色主按钮（如退出登录） */
  accent?: "subscription";
};

export type AccountNavMenuItem = AccountNavLinkItem | AccountNavActionItem;

export type AccountNavMenuGroup = {
  id: string;
  label: string;
  items: AccountNavMenuItem[];
};

const GROUP_LABELS = {
  billing: "积分与费用",
  admin: "管理员",
  apps: "应用",
  classroom: "课堂",
  account: "帐户",
} as const;

import { getFinanceFeesRedirectUrl } from "@/lib/finance-account-redirect";
import { GATEWAY_LOGS_SSO_HREF } from "@/lib/gateway/gateway-console-sso";

function financeNavItem(
  path: string,
  fallbackHref: string,
  label: string,
  icon: LucideIcon,
): AccountNavLinkItem {
  const direct = getFinanceFeesRedirectUrl(path);
  if (direct) {
    return { kind: "link", href: direct, label, icon, external: true };
  }
  return { kind: "link", href: fallbackHref, label, icon, openInNewTab: true };
}

/** 个人中心 Ark Menu 分组（顺序即展示顺序） */
export function buildAccountNavMenuGroups(input: {
  isAdmin: boolean;
  billingPersona: BillingPersona | null;
  /** 任意有效订阅（个人套餐或团队 OWNER）显示分享入口；团队 ADMIN/MEMBER 不显示 */
  showReferral?: boolean;
  sharePersona?: ReferralSharePersona;
}): AccountNavMenuGroup[] {
  const isPlatform = input.billingPersona === "PLATFORM_CREDIT" || !input.billingPersona;

  const appItems: AccountNavMenuItem[] = [
    {
      kind: "link",
      href: "/account/ai-space",
      label: "我的 AI 空间",
      icon: Boxes,
      openInNewTab: true,
    },
    { kind: "action", id: "launch-common-tools", label: "常用工具", icon: Wand2 },
    { kind: "action", id: "launch-tools", label: "AI 工具站", icon: Wrench },
    { kind: "action", id: "launch-canvas", label: "AI 画布", icon: LayoutGrid },
    { kind: "action", id: "launch-ecom", label: "电商工具箱", icon: LayoutGrid },
    { kind: "action", id: "launch-quick-replica", label: "快速复刻", icon: Copy },
    { kind: "action", id: "launch-publisher", label: "一键发布", icon: Send },
  ];

  const billingItems: AccountNavMenuItem[] = [
    { kind: "link", href: "/account/billing", label: "轻量包购买", icon: Sparkles, exact: true },
    financeNavItem("/fees/usage", "/account/usage", "积分用量", BarChart3),
    financeNavItem("/fees/billing/details", "/account/fees/details", "费用明细", Receipt),
    financeNavItem("/fees/billing/ledger", "/account/fees/ledger", "积分流水", ScrollText),
  ];
  if (isPlatform) {
    billingItems.push({ kind: "link", href: "/pricing", label: "订阅价格", icon: CreditCard });
    billingItems.push({ kind: "link", href: "/pricing/api", label: "API 价格", icon: CreditCard });
  }
  billingItems.push({
    kind: "link",
    href: "/account/subscription",
    label: "学堂订阅",
    icon: Wallet,
  });
  if (input.showReferral) {
    const shareLabel =
      input.sharePersona === "team_owner" ? "分享邀请" : "分享得积分";
    billingItems.push({
      kind: "action",
      id: "referral-share",
      label: shareLabel,
      icon: Gift,
    });
    billingItems.push({
      kind: "link",
      href: "/account/referral",
      label: "邀请明细",
      icon: Users,
    });
  }

  const groups: AccountNavMenuGroup[] = [
    {
      id: "apps",
      label: GROUP_LABELS.apps,
      items: appItems,
    },
    {
      id: "billing",
      label: GROUP_LABELS.billing,
      items: billingItems,
    },
  ];

  if (input.isAdmin) {
    groups.push({
      id: "admin",
      label: GROUP_LABELS.admin,
      items: [
        {
          kind: "link",
          href: "/admin",
          label: "管理后台",
          icon: Settings,
          openInNewTab: true,
        },
        {
          kind: "link",
          href: GATEWAY_LOGS_SSO_HREF,
          label: "Gateway 日志",
          icon: Activity,
          openInNewTab: true,
        },
      ],
    });
  }

  const accountItems: AccountNavMenuItem[] = [
    { kind: "link", href: "/account", label: "概览", icon: User, exact: true },
    { kind: "link", href: "/account/security", label: "账户与安全", icon: Shield, exact: true },
    { kind: "link", href: "/account/devices", label: "已登录设备", icon: MonitorSmartphone, exact: true },
  ];

  accountItems.push(
    { kind: "link", href: "/", label: "返回商城首页", icon: Home },
    { kind: "action", id: "sign-out", label: "退出登录", icon: LogOut, accent: "subscription" },
  );

  groups.push(
    {
      id: "classroom",
      label: GROUP_LABELS.classroom,
      items: [
        { kind: "link", href: "/account/courses", label: "AI 学堂", icon: GraduationCap },
      ],
    },
    {
      id: "account",
      label: GROUP_LABELS.account,
      items: accountItems,
    },
  );

  return groups;
}

export function isAccountNavLinkActive(
  pathname: string,
  href: string,
  exact?: boolean,
): boolean {
  if (exact) return pathname === href;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
