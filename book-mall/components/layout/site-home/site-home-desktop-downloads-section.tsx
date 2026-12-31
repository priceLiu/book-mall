import Link from "next/link";
import { XXAI_DOWNLOAD_HREF } from "@/lib/site-home-v2/links";

const DOWNLOADS = [
  {
    name: "XXAI",
    detail: "桌面剪辑与录屏。完整安装包走 GitHub Release；客户端可按清单增量或完整更新。",
    href: XXAI_DOWNLOAD_HREF,
    extraHref: "https://raw.githubusercontent.com/priceLiu/ai-workbench/main/upgrade.json",
    extraLabel: "更新清单",
  },
  {
    name: "运维台",
    detail: "本机监控与修复。macOS 可下载 DMG 安装包；完整 zip 始终可下，相邻版本优先增量包。",
    href: "https://github.com/priceLiu/ops-console/releases",
    extraHref: "https://github.com/priceLiu/ops-console",
    extraLabel: "源码仓库",
  },
] as const;

export function SiteHomeDesktopDownloadsSection() {
  return (
    <section id="desktop-downloads" className="site-marketing-section py-16 sm:py-20">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg md:text-xl">桌面应用下载</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            XXAI 与运维台在本机运行。运维台 macOS 新装下载 DMG；已安装用户优先增量更新。
          </p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {DOWNLOADS.map((item) => (
          <div key={item.name} className="rounded-2xl border border-border bg-card p-5">
            <h3 className="text-base font-medium">{item.name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <Link href={item.href} className="font-medium underline-offset-4 hover:underline">
                下载完整包
              </Link>
              <Link href={item.extraHref} className="text-muted-foreground underline-offset-4 hover:underline">
                {item.extraLabel}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
