/**
 * 管理端「余额管理」失败计数：用户积分 vs 第三方厂商账户余额。
 * 不改用户可见 a/b/c/d 四类；仅供驾驶舱 / 生成健康聚合。
 */

import { isMislabeledInsufficientCreditsLog } from "@private/generation-user-facing-error";

export type GenerationBalanceIssueKind = "USER_CREDITS" | "VENDOR_BALANCE";

export type GenerationBalanceVendorKey =
  | "KIE"
  | "BAILIAN"
  | "HUNYUAN"
  | "VOLCENGINE"
  | "DEEPSEEK"
  | "MOONSHOT"
  | "MINIMAX"
  | "WORLDLABS"
  | "ELEVENLABS"
  | "TOPAZ"
  | "OTHER";

export const GENERATION_BALANCE_VENDOR_LABEL: Record<
  GenerationBalanceVendorKey,
  string
> = {
  KIE: "KIE",
  BAILIAN: "百炼",
  HUNYUAN: "腾讯",
  VOLCENGINE: "火山",
  DEEPSEEK: "DeepSeek",
  MOONSHOT: "Kimi",
  MINIMAX: "MiniMax",
  WORLDLABS: "World Labs",
  ELEVENLABS: "ElevenLabs",
  TOPAZ: "Topaz",
  OTHER: "其他厂商",
};

/** 驾驶舱默认展开的第三方行（用户点名 + 火山） */
export const GENERATION_BALANCE_VENDOR_PRIMARY: GenerationBalanceVendorKey[] = [
  "KIE",
  "BAILIAN",
  "HUNYUAN",
  "VOLCENGINE",
];

export const GENERATION_BALANCE_VENDOR_ORDER: GenerationBalanceVendorKey[] = [
  ...GENERATION_BALANCE_VENDOR_PRIMARY,
  "DEEPSEEK",
  "MOONSHOT",
  "MINIMAX",
  "WORLDLABS",
  "ELEVENLABS",
  "TOPAZ",
  "OTHER",
];

export type GenerationBalanceIssueStats = {
  total: number;
  userCredits: number;
  vendorTotal: number;
  vendors: {
    vendor: GenerationBalanceVendorKey;
    label: string;
    count: number;
  }[];
};

export type ClassifyGenerationBalanceIssueInput = {
  failCode?: string | null;
  failMessage?: string | null;
  providerKind?: string | null;
  model?: string | null;
};

const VENDOR_BALANCE_FAIL_CODES = new Set([
  "UPSTREAM_INSUFFICIENT_BALANCE",
  "KIE_QUOTA_EXCEEDED",
]);

const VENDOR_BALANCE_MARKERS = [
  "insufficient balance",
  "insufficient_balance",
  "insufficient credit",
  "credits insufficient",
  "overdue balance",
  "overdue-payment",
  "accountoverdue",
  "account overdue",
  "arrearage",
  "arrears",
  "欠费",
  "余额不足",
  "账户积分/配额用尽",
  "账户余额不足",
] as const;

function normalizeBlob(raw: string): string {
  return raw.trim().toLowerCase();
}

function isUserCreditsIssue(input: ClassifyGenerationBalanceIssueInput): boolean {
  if (isMislabeledInsufficientCreditsLog(input)) return false;
  const code = input.failCode?.trim() ?? "";
  const blob = normalizeBlob(`${code} ${input.failMessage ?? ""}`);
  return code === "INSUFFICIENT_CREDITS" || blob.includes("积分不足");
}

function isVendorBalanceIssue(input: ClassifyGenerationBalanceIssueInput): boolean {
  const code = input.failCode?.trim() ?? "";
  if (VENDOR_BALANCE_FAIL_CODES.has(code)) return true;

  const blob = normalizeBlob(`${code} ${input.failMessage ?? ""} ${input.model ?? ""}`);
  if (!blob) return false;
  if (blob.includes("积分不足")) return false;
  if (VENDOR_BALANCE_MARKERS.some((m) => blob.includes(m))) return true;

  if (code === "PROVIDER_QUOTA_EXCEEDED") {
    const kind = (input.providerKind ?? "").trim().toUpperCase();
    if (kind === "KIE" || blob.includes("kie")) return true;
    if (blob.includes("余额") || blob.includes("balance") || blob.includes("quota")) {
      return true;
    }
  }
  return false;
}

export function resolveGenerationBalanceVendor(
  input: ClassifyGenerationBalanceIssueInput,
): GenerationBalanceVendorKey {
  const kind = (input.providerKind ?? "").trim().toUpperCase();
  if (kind === "KIE") return "KIE";
  if (kind === "BAILIAN" || kind === "DASHSCOPE") return "BAILIAN";
  if (kind === "HUNYUAN") return "HUNYUAN";
  if (kind === "VOLCENGINE") return "VOLCENGINE";
  if (kind === "DEEPSEEK") return "DEEPSEEK";
  if (kind === "MOONSHOT") return "MOONSHOT";
  if (kind === "MINIMAX") return "MINIMAX";
  if (kind === "WORLDLABS") return "WORLDLABS";
  if (kind === "ELEVENLABS") return "ELEVENLABS";
  if (kind === "TOPAZ") return "TOPAZ";

  const blob = normalizeBlob(
    `${input.failCode ?? ""} ${input.failMessage ?? ""} ${input.model ?? ""} ${kind}`,
  );
  if (blob.includes("kie")) return "KIE";
  if (
    blob.includes("百炼") ||
    blob.includes("bailian") ||
    blob.includes("dashscope") ||
    blob.includes("通义")
  ) {
    return "BAILIAN";
  }
  if (
    blob.includes("腾讯") ||
    blob.includes("hunyuan") ||
    blob.includes("混元")
  ) {
    return "HUNYUAN";
  }
  if (
    blob.includes("火山") ||
    blob.includes("volcengine") ||
    blob.includes("seedream") ||
    blob.includes("doubao")
  ) {
    return "VOLCENGINE";
  }
  if (blob.includes("deepseek")) return "DEEPSEEK";
  if (blob.includes("moonshot") || blob.includes("kimi")) return "MOONSHOT";
  if (blob.includes("minimax")) return "MINIMAX";
  if (blob.includes("eleven")) return "ELEVENLABS";
  if (blob.includes("topaz")) return "TOPAZ";
  if (blob.includes("worldlabs") || blob.includes("world labs")) return "WORLDLABS";
  return "OTHER";
}

export function classifyGenerationBalanceIssue(
  input: ClassifyGenerationBalanceIssueInput,
):
  | { kind: "USER_CREDITS" }
  | { kind: "VENDOR_BALANCE"; vendor: GenerationBalanceVendorKey }
  | null {
  if (isUserCreditsIssue(input)) return { kind: "USER_CREDITS" };
  if (isVendorBalanceIssue(input)) {
    return { kind: "VENDOR_BALANCE", vendor: resolveGenerationBalanceVendor(input) };
  }
  return null;
}

export function emptyGenerationBalanceIssueStats(): GenerationBalanceIssueStats {
  return {
    total: 0,
    userCredits: 0,
    vendorTotal: 0,
    vendors: GENERATION_BALANCE_VENDOR_ORDER.map((vendor) => ({
      vendor,
      label: GENERATION_BALANCE_VENDOR_LABEL[vendor],
      count: 0,
    })),
  };
}

export function aggregateGenerationBalanceIssues(
  rows: ClassifyGenerationBalanceIssueInput[],
): GenerationBalanceIssueStats {
  const stats = emptyGenerationBalanceIssueStats();
  const vendorCounts = new Map<GenerationBalanceVendorKey, number>();
  for (const vendor of GENERATION_BALANCE_VENDOR_ORDER) {
    vendorCounts.set(vendor, 0);
  }

  for (const row of rows) {
    const hit = classifyGenerationBalanceIssue(row);
    if (!hit) continue;
    stats.total += 1;
    if (hit.kind === "USER_CREDITS") {
      stats.userCredits += 1;
      continue;
    }
    stats.vendorTotal += 1;
    vendorCounts.set(hit.vendor, (vendorCounts.get(hit.vendor) ?? 0) + 1);
  }

  stats.vendors = GENERATION_BALANCE_VENDOR_ORDER.map((vendor) => ({
    vendor,
    label: GENERATION_BALANCE_VENDOR_LABEL[vendor],
    count: vendorCounts.get(vendor) ?? 0,
  }));
  return stats;
}

/** 驾驶舱展示：主厂商始终列出，其余仅在有计数时出现 */
export function visibleGenerationBalanceVendors(
  stats: GenerationBalanceIssueStats,
): GenerationBalanceIssueStats["vendors"] {
  return stats.vendors.filter(
    (row) =>
      GENERATION_BALANCE_VENDOR_PRIMARY.includes(row.vendor) || row.count > 0,
  );
}
