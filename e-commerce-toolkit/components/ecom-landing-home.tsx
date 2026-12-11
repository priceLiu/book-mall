"use client";

import { EcomHomeLauncher } from "@/components/ecom-home-launcher";
import { EcomFeishuGuideLink } from "@/components/layout/ecom-feishu-guide-link";
import { ECOM_FEISHU_GUIDE_WIKI_HUB } from "@/lib/ecom-feishu-guide-urls";

/** 公开落地页 · 与已登录首页同一套一屏方格 */
export function EcomLandingHome() {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <nav className="mb-2 flex shrink-0 justify-end">
        <EcomFeishuGuideLink
          href={ECOM_FEISHU_GUIDE_WIKI_HUB}
          variant="button"
          label="使用指南"
          className="border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/90 hover:bg-white/10"
        />
      </nav>
      <EcomHomeLauncher variant="landing" className="min-h-0 flex-1" />
    </div>
  );
}