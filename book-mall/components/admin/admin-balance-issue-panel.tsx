"use client";

import {
  visibleGenerationBalanceVendors,
  type GenerationBalanceIssueStats,
} from "@/lib/generation/generation-balance-issue";
import type {
  PlatformVendorBalanceRow,
  PlatformVendorBalanceSnapshot,
} from "@/lib/gateway/platform-vendor-balance";

function fmtInt(n: number) {
  return n.toLocaleString("zh-CN");
}

function vendorTone(row: PlatformVendorBalanceRow): string {
  if (row.status === "pending" || row.status === "missing_credential") {
    return "text-[#656d76]";
  }
  if (row.status === "error") return "text-[#cf1322]";
  if (row.amount != null && row.amount <= 0) return "font-semibold text-[#cf1322]";
  if (row.vendor === "KIE" && row.amount != null && row.amount < 10) {
    return "font-semibold text-[#d48806]";
  }
  return "font-semibold text-[#1f2328]";
}

export function AdminBalanceIssuePanel({
  stats,
  vendorBalances,
  hint,
}: {
  stats: GenerationBalanceIssueStats;
  vendorBalances?: PlatformVendorBalanceSnapshot | null;
  hint?: string;
}) {
  const vendors = visibleGenerationBalanceVendors(stats);
  const liveRows = vendorBalances?.vendors ?? [];

  return (
    <section className="rounded-xl border border-[#d1d9e0] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#1f2328]">余额管理</h3>
          <p className="mt-0.5 text-xs text-[#656d76]">
            {hint ?? "平台第三方账户余额；查不到的厂商显示待接入"}
          </p>
        </div>
        {vendorBalances?.generatedAt ? (
          <p className="text-xs text-[#656d76]">
            更新于{" "}
            {new Date(vendorBalances.generatedAt).toLocaleString("zh-CN", {
              timeZone: "Asia/Shanghai",
              hour12: false,
            })}
          </p>
        ) : null}
      </div>

      {liveRows.length > 0 ? (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {liveRows.map((row) => (
            <li
              key={row.vendor}
              className="rounded-lg border border-[#d1d9e0] bg-[#f6f8fa] px-3 py-2.5"
            >
              <p className="text-xs font-medium text-[#656d76]">{row.label}</p>
              <p className={`mt-1 text-base tabular-nums ${vendorTone(row)}`}>
                {row.display}
              </p>
              {row.detail ? (
                <p className="mt-0.5 text-[11px] text-[#656d76]">{row.detail}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[#656d76]">正在查询平台厂商余额…</p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[#ffe58f] bg-[#fffbe6] px-3 py-3">
          <p className="text-xs font-medium text-[#874d00]">用户积分余额不足</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#1f2328]">
            {fmtInt(stats.userCredits)}
          </p>
        </div>
        <div className="rounded-lg border border-[#ffccc7] bg-[#fff2f0] px-3 py-3">
          <p className="text-xs font-medium text-[#cf1322]">第三方余额不足次数</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#1f2328]">
            {fmtInt(stats.vendorTotal)}
          </p>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-[#d1d9e0]/80 rounded-lg border border-[#d1d9e0]">
        {vendors.map((row) => (
          <li
            key={row.vendor}
            className="flex items-center justify-between px-3 py-2 text-sm"
          >
            <span className="text-[#1f2328]">{row.label} 余额不足</span>
            <span
              className={`tabular-nums ${
                row.count > 0 ? "font-semibold text-[#cf1322]" : "text-[#656d76]"
              }`}
            >
              {fmtInt(row.count)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
