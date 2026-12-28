/**
 * Gateway 异步任务 · 厂商 submit 错误分类、重试策略、failCode 写入。
 * Canvas / Story / 电商 / createTask 共用，避免各项目重复实现。
 */
import { VolcengineUpstreamError } from "@/lib/gateway/volcengine-client";

export const CONTENT_POLICY_MARKERS = [
  "flagged as sensitive",
  "sensitive information",
  "sensitive content",
  "content policy",
  "content filter",
  "moderation",
  "filtered out",
  "violated google",
  "violated go",
  "no images found in ai response",
  "unable to show the generated image",
  "安全",
  "违规",
  "敏感",
  "copyright",
] as const;

export const INVALID_INPUT_MARKERS = [
  "invalid",
  "validation",
  "malformed",
  "bad request",
  "参数",
  "格式",
] as const;

export const MODEL_NOT_FOUND_MARKERS = [
  "model not found",
  "model_not_found",
  "unknown model",
  "does not exist",
  "not exist",
  "模型不存在",
  "endpoint not found",
] as const;

/** 厂商账户欠费 / 余额不足（非凭证无效）。火山 AccountOverdueError 走 403，须与凭证/权限问题区分 */
export const UPSTREAM_BALANCE_MARKERS = [
  "overdue balance",
  "overdue-payment",
  "accountoverdue",
  "account overdue",
  "account is in good standing",
  "insufficient balance",
  "insufficient_balance",
  "arrearage",
  "arrears",
  "欠费",
  "余额不足",
] as const;

/** 百炼 / DashScope 免费额度用尽（与账户欠费不同） */
export const UPSTREAM_FREE_QUOTA_MARKERS = [
  "free allocated quota exceeded",
  "freefallocatedquotaexceeded",
  "allocated quota exceeded",
  "freequotaexceeded",
  "免费额度",
  "免费配额",
] as const;

export const TRANSIENT_SUBMIT_MARKERS = [
  "econnreset",
  "econnrefused",
  "etimedout",
  "network",
  "socket hang up",
  "fetch failed",
  "temporarily unavailable",
  "service unavailable",
  "gateway timeout",
  "recordinfo timeout",
  "createTask retry timeout",
  "engineoverloaded",
  "engine is currently overloaded",
  "currently overloaded",
] as const;

export const RATE_LIMIT_SUBMIT_MARKERS = [
  "rate limit",
  "rate_limit",
  "ratelimit",
  "too many requests",
  "throttl",
  "request rate limit",
] as const;

export const UPSTREAM_RATE_LIMIT_USER_ZH =
  "百炼/阿里云对该 API Key 的生图配额触发限流（通常为每分钟可提交次数 RPM 或短时 QPS 上限，与是否异步任务无关）。请约 1～2 分钟后重试失败点位；若经常 429，请在百炼控制台查看该模型的限流说明并升配额，或换用火山等其它已绑定生图模型。批量勾选较多时也可分批出图以降低撞限概率。";

export function isRateLimitSubmitMessage(message?: string | null): boolean {
  const blob = normalizeBlob(message ?? "");
  if (!blob) return false;
  return RATE_LIMIT_SUBMIT_MARKERS.some((m) => blob.includes(m));
}

/** 瞬态 submit 重试：仅 TRANSIENT，指数退避，不阻塞 90s */
export const GATEWAY_SUBMIT_RETRY_DELAYS_MS = [2_000, 5_000, 10_000] as const;
export const GATEWAY_SUBMIT_MAX_TRANSIENT_ATTEMPTS = 3;

export type GatewaySubmitErrorClass = "NON_RETRYABLE" | "TRANSIENT" | "UNKNOWN";

export type ClassifiedGatewaySubmitError = {
  class: GatewaySubmitErrorClass;
  failCode: string;
  message: string;
  httpStatus?: number;
  vendorRequestId?: string;
  vendorTaskId?: string;
  retryable: boolean;
  userHintZh: string;
};

function normalizeBlob(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Kimi/Moonshot · EngineOverloadedError 等厂商引擎过载 */
export function isEngineOverloadedMessage(message?: string | null): boolean {
  const blob = normalizeBlob(message ?? "");
  if (!blob) return false;
  return (
    blob.includes("engineoverloaded") ||
    blob.includes("engine is currently overloaded") ||
    blob.includes("currently overloaded")
  );
}

export function engineOverloadedUserHintZh(): string {
  return "文本模型引擎繁忙（厂商过载），请等待 1～2 分钟后重试，或暂时更换其它 LLM 模型。";
}

export function isContentPolicySubmitMessage(message?: string | null): boolean {
  const blob = normalizeBlob(message ?? "");
  if (!blob) return false;
  return CONTENT_POLICY_MARKERS.some((m) => blob.includes(m));
}

/** 厂商账户欠费/余额不足（非凭证无效）。火山 AccountOverdueError 为 403，须独立分类 */
export function isUpstreamBalanceMessage(message?: string | null): boolean {
  const blob = normalizeBlob(message ?? "");
  if (!blob) return false;
  return UPSTREAM_BALANCE_MARKERS.some((m) => blob.includes(m));
}

export function isUpstreamFreeQuotaMessage(message?: string | null): boolean {
  const blob = normalizeBlob(message ?? "").replace(/[\s._-]+/g, "");
  if (!blob) return false;
  return UPSTREAM_FREE_QUOTA_MARKERS.some((m) =>
    blob.includes(m.replace(/[\s._-]+/g, "")),
  );
}

export const UPSTREAM_FREE_QUOTA_USER_ZH =
  "该模型的厂商免费额度已用完。请在阿里云百炼控制台开通付费或提高额度，或在擦除/重绘里换用其它已绑定模型。";

function isInvalidInputMessage(message: string, httpStatus?: number): boolean {
  if (httpStatus === 400 && !isContentPolicySubmitMessage(message)) {
    if (MODEL_NOT_FOUND_MARKERS.some((m) => message.includes(m))) return false;
    return true;
  }
  const blob = normalizeBlob(message);
  return INVALID_INPUT_MARKERS.some((m) => blob.includes(m));
}

function isModelNotFoundMessage(message: string, httpStatus?: number): boolean {
  if (httpStatus === 404) return true;
  const blob = normalizeBlob(message);
  return MODEL_NOT_FOUND_MARKERS.some((m) => blob.includes(m));
}

function isTransientSubmitMessage(message: string, httpStatus?: number): boolean {
  if (httpStatus === 429) return true;
  if (isRateLimitSubmitMessage(message)) return true;
  if (httpStatus != null && httpStatus >= 500) return true;
  const blob = normalizeBlob(message);
  return TRANSIENT_SUBMIT_MARKERS.some((m) => blob.includes(m));
}

function rateLimitClassification(
  message: string,
  extra?: { httpStatus?: number; vendorRequestId?: string; vendorTaskId?: string },
): ClassifiedGatewaySubmitError {
  return {
    class: "TRANSIENT",
    failCode: "UPSTREAM_RATE_LIMIT",
    message,
    httpStatus: extra?.httpStatus ?? 429,
    vendorRequestId: extra?.vendorRequestId,
    vendorTaskId: extra?.vendorTaskId,
    retryable: true,
    userHintZh: UPSTREAM_RATE_LIMIT_USER_ZH,
  };
}

function extractVendorRequestId(message: string): string | undefined {
  return message.match(/Request id:\s*([^\s]+)/i)?.[1]?.trim();
}

/** 火山业务错误码，如 [错误码：40003] */
export function extractVolcengineVendorErrorCode(
  message?: string | null,
): string | undefined {
  const raw = message?.trim();
  if (!raw) return undefined;
  const patterns = [
    /\[错误码[：:\s]*(\d+)\]/i,
    /错误码[：:\s]*(\d+)/i,
    /error[_\s]?code[：:\s]*['"]?(\w+)['"]?/i,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

export function classifyGatewaySubmitError(error: unknown): ClassifiedGatewaySubmitError {
  if (error instanceof VolcengineUpstreamError) {
    const message = error.message;
    const httpStatus = error.status;
    const vendorRequestId = error.requestId ?? extractVendorRequestId(message);
    const vendorTaskId = error.vendorTaskId;

    if (isContentPolicySubmitMessage(message)) {
      return {
        class: "NON_RETRYABLE",
        failCode: "CONTENT_POLICY",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: false,
        userHintZh: "提示词或参考素材触发厂商内容安全，请修改后重试。",
      };
    }
    if (isModelNotFoundMessage(message, httpStatus)) {
      return {
        class: "NON_RETRYABLE",
        failCode: "MODEL_NOT_FOUND",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: false,
        userHintZh: "模型或接入点不存在，请检查 Gateway 模型登记与凭证。",
      };
    }
    const vendorBizCode = extractVolcengineVendorErrorCode(message);
    if (
      vendorBizCode &&
      !isContentPolicySubmitMessage(message) &&
      (httpStatus === 400 ||
        httpStatus === 422 ||
        isInvalidInputMessage(message, httpStatus))
    ) {
      return {
        class: "NON_RETRYABLE",
        failCode: "INVALID_INPUT",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: false,
        userHintZh: `厂商业务错误码 ${vendorBizCode}：多为参数/配额/模型权限，非用户选错模型本身。请复制 Request ID 给厂商排查。`,
      };
    }
    if (isInvalidInputMessage(message, httpStatus)) {
      return {
        class: "NON_RETRYABLE",
        failCode: "INVALID_INPUT",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: false,
        userHintZh: "请求参数不符合厂商要求，请检查比例、参考图数量与 content 结构。",
      };
    }
    if (isUpstreamBalanceMessage(message)) {
      return {
        class: "NON_RETRYABLE",
        failCode: "UPSTREAM_INSUFFICIENT_BALANCE",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: false,
        userHintZh:
          "厂商账户欠费或余额不足（非凭证无效）。请在火山引擎控制台为 Gateway 绑定的凭证充值/结清欠费后重试，或改用其它已绑定凭证/模型。",
      };
    }
    if (httpStatus === 401 || httpStatus === 403) {
      return {
        class: "NON_RETRYABLE",
        failCode: "UPSTREAM_AUTH_FAILED",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: false,
        userHintZh: "火山凭证无效或无权限，请检查 Gateway 凭证与 baseUrl。",
      };
    }
    if (isRateLimitSubmitMessage(message) || httpStatus === 429) {
      return rateLimitClassification(message, { httpStatus, vendorRequestId, vendorTaskId });
    }
    if (isTransientSubmitMessage(message, httpStatus)) {
      return {
        class: "TRANSIENT",
        failCode: "UPSTREAM_TRANSIENT",
        message,
        httpStatus,
        vendorRequestId,
        vendorTaskId,
        retryable: true,
        userHintZh: "厂商或网络瞬态错误，Gateway 已按策略有限重试。",
      };
    }
    return {
      class: "UNKNOWN",
      failCode: "UPSTREAM_SUBMIT_FAILED",
      message,
      httpStatus,
      vendorRequestId,
      vendorTaskId,
      retryable: false,
      userHintZh: "厂商提交失败，请查看 failMessage 与 Request ID。",
    };
  }

  const message = error instanceof Error ? error.message : String(error);
  const vendorRequestId = extractVendorRequestId(message);

  if (isUpstreamFreeQuotaMessage(message)) {
    return {
      class: "NON_RETRYABLE",
      failCode: "UPSTREAM_FREE_QUOTA_EXCEEDED",
      message,
      vendorRequestId,
      retryable: false,
      userHintZh: UPSTREAM_FREE_QUOTA_USER_ZH,
    };
  }
  if (isUpstreamBalanceMessage(message)) {
    return {
      class: "NON_RETRYABLE",
      failCode: "UPSTREAM_INSUFFICIENT_BALANCE",
      message,
      vendorRequestId,
      retryable: false,
      userHintZh:
        "厂商账户欠费或余额不足（非凭证无效）。请为 Gateway 绑定的对应厂商凭证充值/结清欠费后重试，或改用其它凭证/模型。",
    };
  }
  if (message.includes("凭证不可用") || message.includes("credential")) {
    return {
      class: "NON_RETRYABLE",
      failCode: "CREDENTIAL_MISSING",
      message,
      vendorRequestId,
      retryable: false,
      userHintZh: "Gateway 凭证不可用或未绑定。",
    };
  }
  if (isRateLimitSubmitMessage(message)) {
    return rateLimitClassification(message, { vendorRequestId });
  }
  if (isTransientSubmitMessage(message)) {
    return {
      class: "TRANSIENT",
      failCode: "UPSTREAM_TRANSIENT",
      message,
      vendorRequestId,
      retryable: true,
      userHintZh: "网络或上游瞬态错误，Gateway 已按策略有限重试。",
    };
  }
  return {
    class: "UNKNOWN",
    failCode: "UPSTREAM_SUBMIT_FAILED",
    message,
    vendorRequestId,
    retryable: false,
    userHintZh: "提交失败，请查看 failMessage。",
  };
}

export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 仅对 TRANSIENT 错误退避重试；NON_RETRYABLE 立即抛出。 */
export async function runGatewaySubmitWithRetry<T>(
  fn: () => Promise<T>,
  opts?: {
    maxTransientAttempts?: number;
    delaysMs?: readonly number[];
  },
): Promise<T> {
  const maxAttempts = opts?.maxTransientAttempts ?? GATEWAY_SUBMIT_MAX_TRANSIENT_ATTEMPTS;
  const delays = opts?.delaysMs ?? GATEWAY_SUBMIT_RETRY_DELAYS_MS;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const classified = classifyGatewaySubmitError(e);
      if (!classified.retryable || attempt >= maxAttempts - 1) {
        throw e;
      }
      await sleepMs(delays[attempt] ?? delays[delays.length - 1] ?? 2_000);
    }
  }

  throw lastError;
}

export type FinalizeSubmitFailureInput = {
  logId: string;
  error: unknown;
  durationMs?: number;
  externalTaskId?: string | null;
};

/** 将 classify 结果写入 GatewayRequestLog（submit 失败统一入口） */
export async function buildSubmitFailureFinalizePayload(
  error: unknown,
  opts?: { durationMs?: number; externalTaskId?: string | null },
): Promise<{
  status: "FAILED";
  durationMs: number;
  failMessage: string;
  failCode: string;
  vendorRequestId?: string;
  externalTaskId?: string;
}> {
  const classified = classifyGatewaySubmitError(error);
  const hint =
    classified.userHintZh && !classified.message.includes(classified.userHintZh.slice(0, 8))
      ? `${classified.message} · ${classified.userHintZh}`
      : classified.message;
  return {
    status: "FAILED",
    durationMs: opts?.durationMs ?? 0,
    failMessage: hint.slice(0, 500),
    failCode: classified.failCode,
    ...(classified.vendorRequestId ? { vendorRequestId: classified.vendorRequestId } : {}),
    ...(opts?.externalTaskId?.trim()
      ? { externalTaskId: opts.externalTaskId.trim() }
      : classified.vendorTaskId
        ? { externalTaskId: classified.vendorTaskId }
        : {}),
  };
}

/** 无 externalTaskId 且 RUNNING 超时 — 与厂商 HTTP 400 拒绝区分 */
export const SUBMIT_ORPHAN_FAIL = {
  failCode: "SUBMIT_ORPHAN",
  failMessage:
    "火山视频任务未成功提交（无厂商 taskId）。常见：submit HTTP 挂起、进程中断、或 finalize 未写入；非厂商内容安全 400。",
  userHintZh: "提交未拿到 taskId，请查 Gateway 日志 Params 与当时连接/进程状态。",
} as const;
