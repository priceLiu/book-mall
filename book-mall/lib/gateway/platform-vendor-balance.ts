/**
 * 平台代付凭证池 · 第三方厂商账户余额。
 * 仅管理端使用；不回传密钥。查不到的厂商标记 pending（待接入）。
 */

import type { GatewayProviderKind } from "@prisma/client";

import { decryptApiKey } from "@/lib/canvas/secret";
import {
  GENERATION_BALANCE_VENDOR_LABEL,
  type GenerationBalanceVendorKey,
} from "@/lib/generation/generation-balance-issue";
import { resolveKieApiRoot } from "@/lib/gateway/model-router";
import { resolvePlatformVendorCredentialIds } from "@/lib/gateway/platform-credential-pool";
import { topazAuthHeaders, resolveTopazApiRoot } from "@/lib/gateway/topaz-models";
import { prisma } from "@/lib/prisma";

export type PlatformVendorBalanceVendorKey = Exclude<
  GenerationBalanceVendorKey,
  "OTHER"
>;

export type PlatformVendorBalanceStatus =
  | "ok"
  | "pending"
  | "missing_credential"
  | "error";

export type PlatformVendorBalanceRow = {
  vendor: PlatformVendorBalanceVendorKey;
  label: string;
  status: PlatformVendorBalanceStatus;
  display: string;
  amount: number | null;
  unit: string | null;
  detail: string | null;
};

export type PlatformVendorBalanceSnapshot = {
  generatedAt: string;
  vendors: PlatformVendorBalanceRow[];
};

export const PLATFORM_VENDOR_BALANCE_ORDER: PlatformVendorBalanceVendorKey[] = [
  "KIE",
  "BAILIAN",
  "HUNYUAN",
  "VOLCENGINE",
  "DEEPSEEK",
  "MOONSHOT",
  "MINIMAX",
  "WORLDLABS",
  "ELEVENLABS",
  "TOPAZ",
];

/** 当前平台凭证无法查询账户余额，界面显示「待接入」 */
export const PLATFORM_VENDOR_BALANCE_PENDING: ReadonlySet<PlatformVendorBalanceVendorKey> =
  new Set(["BAILIAN", "HUNYUAN", "VOLCENGINE"]);

const CACHE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 8_000;

const QUERYABLE_KIND: Partial<
  Record<PlatformVendorBalanceVendorKey, GatewayProviderKind[]>
> = {
  KIE: ["KIE"],
  DEEPSEEK: ["DEEPSEEK"],
  MOONSHOT: ["MOONSHOT"],
  MINIMAX: ["MINIMAX"],
  WORLDLABS: ["WORLDLABS"],
  ELEVENLABS: ["ELEVENLABS"],
  TOPAZ: ["TOPAZ"],
};

type CacheEntry = { at: number; snapshot: PlatformVendorBalanceSnapshot };
let cache: CacheEntry | null = null;

export function resetPlatformVendorBalanceCacheForTests() {
  cache = null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function formatAmount(n: number, digits = 2): string {
  return n.toLocaleString("zh-CN", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : Math.min(digits, 2),
    maximumFractionDigits: digits,
  });
}

export function pendingVendorBalanceRow(
  vendor: PlatformVendorBalanceVendorKey,
): PlatformVendorBalanceRow {
  return {
    vendor,
    label: GENERATION_BALANCE_VENDOR_LABEL[vendor],
    status: "pending",
    display: "待接入",
    amount: null,
    unit: null,
    detail: null,
  };
}

export function missingCredentialBalanceRow(
  vendor: PlatformVendorBalanceVendorKey,
): PlatformVendorBalanceRow {
  return {
    vendor,
    label: GENERATION_BALANCE_VENDOR_LABEL[vendor],
    status: "missing_credential",
    display: "未配置凭证",
    amount: null,
    unit: null,
    detail: null,
  };
}

export function errorVendorBalanceRow(
  vendor: PlatformVendorBalanceVendorKey,
  detail: string,
): PlatformVendorBalanceRow {
  return {
    vendor,
    label: GENERATION_BALANCE_VENDOR_LABEL[vendor],
    status: "error",
    display: "查询失败",
    amount: null,
    unit: null,
    detail: detail.slice(0, 160),
  };
}

export function parseKieCreditBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
} | null {
  const root = asRecord(json);
  const code = asNumber(root?.code);
  if (code != null && code !== 200) return null;
  const data = root?.data;
  const amount =
    asNumber(data) ??
    asNumber(asRecord(data)?.credit) ??
    asNumber(asRecord(data)?.credits) ??
    asNumber(asRecord(data)?.balance) ??
    asNumber(root?.credit) ??
    asNumber(root?.credits) ??
    asNumber(root?.balance);
  if (amount == null) return null;
  // 官网账单页按整数积分展示；接口可能带回小数，展示向下取整与官网一致。
  const remaining = Math.floor(amount);
  return { amount, display: `${formatAmount(remaining, 0)} 积分`, unit: "credits" };
}

export function parseDeepseekBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
  detail: string | null;
} | null {
  const root = asRecord(json);
  const infos = Array.isArray(root?.balance_infos) ? root.balance_infos : [];
  const first = asRecord(infos[0]);
  const amount = asNumber(first?.total_balance) ?? asNumber(root?.total_balance);
  if (amount == null) return null;
  const currency = typeof first?.currency === "string" ? first.currency : "CNY";
  const unit = currency === "CNY" ? "CNY" : currency;
  const display =
    currency === "CNY" ? `¥${formatAmount(amount)}` : `${formatAmount(amount)} ${currency}`;
  const available = root?.is_available;
  const detail =
    available === false ? "账户当前不可用" : available === true ? "可用" : null;
  return { amount, display, unit, detail };
}

export function parseMoonshotBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
} | null {
  const root = asRecord(json);
  const data = asRecord(root?.data) ?? root;
  const amount =
    asNumber(data?.available_balance) ??
    asNumber(data?.cash_balance) ??
    asNumber(root?.available_balance);
  if (amount == null) return null;
  return { amount, display: `¥${formatAmount(amount)}`, unit: "CNY" };
}

export function parseMinimaxBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
  detail: string | null;
} | null {
  const root = asRecord(json);
  const amount = asNumber(root?.available_amount) ?? asNumber(root?.cash_balance);
  if (amount == null) return null;
  const owed = asNumber(root?.owed_amount);
  const detail = owed != null && owed > 0 ? `欠费 ${formatAmount(owed)}` : null;
  return { amount, display: `¥${formatAmount(amount)}`, unit: "CNY", detail };
}

export function parseWorldlabsBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
} | null {
  const root = asRecord(json);
  const amount =
    asNumber(root?.remaining_credits) ??
    asNumber(root?.credits) ??
    asNumber(asRecord(root?.data)?.remaining_credits);
  if (amount == null) return null;
  return { amount, display: `${formatAmount(amount, 0)} credits`, unit: "credits" };
}

export function parseElevenlabsBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
  detail: string | null;
} | null {
  const root = asRecord(json);
  const used = asNumber(root?.character_count);
  const limit = asNumber(root?.character_limit);
  if (used == null || limit == null) return null;
  const remaining = Math.max(0, limit - used);
  const tier = typeof root?.tier === "string" ? root.tier : null;
  return {
    amount: remaining,
    display: `${formatAmount(remaining, 0)} 字符`,
    unit: "characters",
    detail: tier ? `${tier} · 已用 ${formatAmount(used, 0)} / ${formatAmount(limit, 0)}` : null,
  };
}

export function parseTopazBalance(json: unknown): {
  amount: number;
  display: string;
  unit: string;
} | null {
  const root = asRecord(json);
  const data = asRecord(root?.data) ?? root;
  const amount =
    asNumber(data?.available_credits) ??
    asNumber(data?.available) ??
    asNumber(data?.balance) ??
    asNumber(data?.credits) ??
    asNumber(root?.available_credits);
  if (amount == null) return null;
  return { amount, display: `${formatAmount(amount)} credits`, unit: "credits" };
}

async function fetchJson(
  url: string,
  headers: Record<string, string>,
): Promise<{ http: number; json: unknown }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text.slice(0, 180) };
    }
    return { http: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

function okRow(
  vendor: PlatformVendorBalanceVendorKey,
  parsed: { amount: number; display: string; unit: string; detail?: string | null },
): PlatformVendorBalanceRow {
  return {
    vendor,
    label: GENERATION_BALANCE_VENDOR_LABEL[vendor],
    status: "ok",
    display: parsed.display,
    amount: parsed.amount,
    unit: parsed.unit,
    detail: parsed.detail ?? null,
  };
}

async function queryVendorBalance(
  vendor: PlatformVendorBalanceVendorKey,
  apiKey: string,
  baseUrl: string | null,
): Promise<PlatformVendorBalanceRow> {
  try {
    if (vendor === "KIE") {
      const root = resolveKieApiRoot(baseUrl);
      const { http, json } = await fetchJson(`${root}/api/v1/chat/credit`, {
        Authorization: `Bearer ${apiKey}`,
      });
      const parsed = parseKieCreditBalance(json);
      const code = asNumber(asRecord(json)?.code);
      if (http >= 200 && http < 300 && (code == null || code === 200) && parsed) {
        return okRow(vendor, parsed);
      }
      return errorVendorBalanceRow(vendor, `KIE HTTP ${http}${code != null ? `/${code}` : ""}`);
    }
    if (vendor === "DEEPSEEK") {
      const { http, json } = await fetchJson("https://api.deepseek.com/user/balance", {
        Authorization: `Bearer ${apiKey}`,
      });
      const parsed = parseDeepseekBalance(json);
      if (http >= 200 && http < 300 && parsed) return okRow(vendor, parsed);
      return errorVendorBalanceRow(vendor, `DeepSeek HTTP ${http}`);
    }
    if (vendor === "MOONSHOT") {
      const { http, json } = await fetchJson(
        "https://api.moonshot.cn/v1/users/me/balance",
        { Authorization: `Bearer ${apiKey}` },
      );
      const parsed = parseMoonshotBalance(json);
      if (http >= 200 && http < 300 && parsed) return okRow(vendor, parsed);
      return errorVendorBalanceRow(vendor, `Kimi HTTP ${http}`);
    }
    if (vendor === "MINIMAX") {
      const { http, json } = await fetchJson(
        "https://api.minimaxi.com/account/query_balance",
        { Authorization: `Bearer ${apiKey}` },
      );
      const parsed = parseMinimaxBalance(json);
      if (http >= 200 && http < 300 && parsed) return okRow(vendor, parsed);
      return errorVendorBalanceRow(vendor, `MiniMax HTTP ${http}`);
    }
    if (vendor === "WORLDLABS") {
      const root = (baseUrl?.trim() || "https://api.worldlabs.ai").replace(/\/$/, "");
      const { http, json } = await fetchJson(`${root}/marble/v1/credits`, {
        "WLT-Api-Key": apiKey,
      });
      const parsed = parseWorldlabsBalance(json);
      if (http >= 200 && http < 300 && parsed) return okRow(vendor, parsed);
      return errorVendorBalanceRow(vendor, `World Labs HTTP ${http}`);
    }
    if (vendor === "ELEVENLABS") {
      const root = (baseUrl?.trim() || "https://api.elevenlabs.io").replace(/\/$/, "");
      const { http, json } = await fetchJson(`${root}/v1/user/subscription`, {
        "xi-api-key": apiKey,
      });
      const parsed = parseElevenlabsBalance(json);
      if (http >= 200 && http < 300 && parsed) return okRow(vendor, parsed);
      return errorVendorBalanceRow(vendor, `ElevenLabs HTTP ${http}`);
    }
    if (vendor === "TOPAZ") {
      const root = resolveTopazApiRoot(baseUrl);
      const { http, json } = await fetchJson(`${root}/account/v1/credits/balance`, {
        ...topazAuthHeaders(apiKey),
      });
      const parsed = parseTopazBalance(json);
      if (http >= 200 && http < 300 && parsed) return okRow(vendor, parsed);
      return errorVendorBalanceRow(vendor, `Topaz HTTP ${http}`);
    }
    return pendingVendorBalanceRow(vendor);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "查询失败";
    return errorVendorBalanceRow(vendor, msg);
  }
}

type PoolCredential = {
  providerKind: GatewayProviderKind;
  apiKeyEncrypted: string;
  baseUrl: string | null;
};

function pickCredential(
  vendor: PlatformVendorBalanceVendorKey,
  rows: PoolCredential[],
): PoolCredential | null {
  const kinds = QUERYABLE_KIND[vendor];
  if (!kinds) return null;
  return rows.find((row) => kinds.includes(row.providerKind)) ?? null;
}

export async function fetchPlatformVendorBalances(opts?: {
  bypassCache?: boolean;
}): Promise<PlatformVendorBalanceSnapshot> {
  const now = Date.now();
  if (!opts?.bypassCache && cache && now - cache.at < CACHE_TTL_MS) {
    return cache.snapshot;
  }

  const ids = await resolvePlatformVendorCredentialIds();
  const rows =
    ids.length === 0
      ? []
      : await prisma.gatewayVendorCredential.findMany({
          where: { id: { in: ids }, active: true },
          select: {
            providerKind: true,
            apiKeyEncrypted: true,
            baseUrl: true,
          },
        });

  const vendors = await Promise.all(
    PLATFORM_VENDOR_BALANCE_ORDER.map(async (vendor) => {
      if (PLATFORM_VENDOR_BALANCE_PENDING.has(vendor)) {
        return pendingVendorBalanceRow(vendor);
      }
      const cred = pickCredential(vendor, rows);
      if (!cred) return missingCredentialBalanceRow(vendor);
      let apiKey = "";
      try {
        apiKey = decryptApiKey(cred.apiKeyEncrypted);
      } catch {
        return errorVendorBalanceRow(vendor, "凭证解密失败");
      }
      if (!apiKey.trim()) return missingCredentialBalanceRow(vendor);
      return queryVendorBalance(vendor, apiKey.trim(), cred.baseUrl);
    }),
  );

  const snapshot: PlatformVendorBalanceSnapshot = {
    generatedAt: new Date().toISOString(),
    vendors,
  };
  cache = { at: now, snapshot };
  return snapshot;
}
