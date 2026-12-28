import { classifyGenerationBalanceIssue } from "@/lib/generation/generation-balance-issue";

export type OpsKind = "SYSTEM" | "VENDOR_BALANCE" | "USER" | "VENDOR_TRANSIENT" | "UNKNOWN";

export function normalizeFailText(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, 240).toLowerCase();
}

export function fingerprintOf(input: {
  projectId: string;
  source: string;
  failCode?: string | null;
  message?: string | null;
}): string {
  return [input.projectId, input.source, input.failCode ?? "", normalizeFailText(input.message ?? "")].join("|");
}

export function classifyOpsFailure(input: {
  failCode?: string | null;
  failMessage?: string | null;
  userFacingBucket?: string | null;
  providerKind?: string | null;
  model?: string | null;
  source?: string | null;
}): OpsKind {
  const bucket = (input.userFacingBucket ?? "").toUpperCase();
  if (bucket === "USER_CREDITS" || bucket === "PLATFORM_BILLING") return "USER";
  const balance = classifyGenerationBalanceIssue({
    failCode: input.failCode,
    failMessage: input.failMessage,
    providerKind: input.providerKind,
    model: input.model,
  });
  if (balance?.kind === "VENDOR_BALANCE") return "VENDOR_BALANCE";
  if (balance?.kind === "USER_CREDITS") return "USER";
  if (bucket === "VENDOR_INPUT" || bucket === "VENDOR_QUEUE") return "VENDOR_TRANSIENT";
  const blob = `${input.failCode ?? ""} ${input.failMessage ?? ""}`.toLowerCase();
  if (blob.includes("积分不足")) return "USER";
  if (input.source === "platform-error") return "SYSTEM";
  if (/\b5\d\d\b/.test(blob) || blob.includes("internal") || blob.includes("econn") || blob.includes("prisma")) {
    return "SYSTEM";
  }
  return "UNKNOWN";
}
