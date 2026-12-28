import type {
  BillingPersona,
  GatewayClientSource,
  GatewayProviderKind,
  GatewayRequestKind,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getDecryptedCredentialApiKey } from "./credential-service";
import {
  pickCredentialIdForProvider,
  type RoutableCredential,
} from "./gateway-credential-match";
import {
  defaultBaseUrl,
  isKieCodexChatModel,
  resolveBailianChatModelKey,
  resolveDeepseekChatModelKey,
  resolveDeepseekChatCompletionsBody,
  isKimiChatModelKey,
  resolveKimiChatCompletionsBody,
  resolveKieApiRoot,
  resolveKieGeminiChatPath,
  resolveMoonshotChatCompletionsBody,
  resolveOpenAiCompatibleBaseUrl,
  resolveVolcengineModelKey,
  routeGatewayModel,
} from "./model-router";
import { KieGateway } from "@/lib/canvas/providers/kie";
import {
  CanvasGatewayError,
  type CanvasChatMessage,
} from "@/lib/canvas/providers/types";
import { chatCompletionsJsonToOpenAiSseStream } from "./kie-codex-chat";
import { forwardQwenTtsSpeech, isQwenTtsModel } from "./qwen-tts-proxy";
import {
  forwardCosyVoiceTtsSpeech,
  isCosyVoiceTtsModel,
} from "./cosyvoice-tts-proxy";
import {
  forwardMinimaxT2a,
  isMinimaxSpeechRouteModel,
} from "./minimax-speech-proxy";
import { resolveVolcengineArkApiKey } from "./volcengine-gateway-credential";
import {
  parseUsageFromUnknown,
  resolveGatewayTokenMetrics,
  type UsageFromResponse,
} from "./gateway-token-metrics";
import { assertModelRegistered, UnregisteredGatewayModelError } from "./model-registry";
import { gatewayFetch } from "./format-fetch-error";
import {
  parseWan30InputVideoSec,
  parseOutputVideoSecondsFromResult,
  resolveBillableAudioSecondsFromLog,
  resolveBillableImageCountFromLog,
} from "./log-billing-metrics";
import { inferGatewayFailCode } from "./log-fail-code";
import { parseVideoPricingHints } from "./log-pricing-hints";
import { estimateVendorCost } from "./pricing-estimate";
import { resolveVolcengineLayerPricingTier } from "./volcengine-seedream-layer-billing";
import {
  resolveBillingCanonicalKey,
  resolveCostSnapshot,
  type CostSnapshot,
} from "./credit-billing-guard";
import {
  refundFailedGatewayLog,
  reserveNonVideoCreditsForLog,
  reserveVideoCreditsForLog,
  settleSucceededGatewayLog,
} from "@/lib/billing/gateway-credit-settlement";
import { assertCreditsBeforeGenerate } from "@/lib/billing/credit-pre-check";
import { InsufficientCreditsError } from "@/lib/billing/credit-account-service";
import {
  guardVideoGenerate,
  releaseVideoGenerate,
} from "@/lib/billing/video-risk-control";
import { resolveGatewayLogBillingMode } from "@/lib/billing/gateway-billing-mode";
import {
  isStaffRole,
} from "@/lib/billing/billing-persona";
import { VideoRiskError } from "@/lib/billing/video-risk-control";
import { mapBillingFailureForGatewayLog } from "@/lib/billing/billing-failure-map";
import {
  bumpGatewayStatusOnCreate,
  bumpGatewayStatusOnFinalize,
} from "@/lib/gateway/stats-counter";
import { resolveTrafficScopeFromIds } from "@/lib/generation/traffic-control/scope-key";
import {
  SubmitBurstLimitError,
  assertSubmitBurstAllowed,
} from "@/lib/generation/submit-rate/assert-submit-burst";
import {
  ModelDailyLimitError,
  assertModelDailyLimitAllowed,
} from "@/lib/gateway/model-daily-limit";
import {
  prismaUserFacingBucketFromFailure,
  recordUserFacingBucketFeedback,
} from "@/lib/generation/user-facing-error-log";
import {
  formatGenerationUserMessage,
  type GenerationUserFacingBucket,
} from "@private/generation-user-facing-error";

export type { UsageFromResponse };

function mapGatewayBillingFailure(e: unknown): { failCode: string; failMessage: string } {
  return mapBillingFailureForGatewayLog(e);
}

/** createRequestLog 预检失败 → HTTP 状态与可读文案（避免 route 未捕获时变成裸 500）。 */
export function mapGatewayPreCreateLogError(e: unknown): { status: number; error: string } {
  if (e instanceof UnregisteredGatewayModelError) {
    return { status: 400, error: e.message };
  }
  if (e instanceof InsufficientCreditsError) {
    return {
      status: 402,
      error: formatGenerationUserMessage({
        failCode: "INSUFFICIENT_CREDITS",
        failMessage: e.message,
      }),
    };
  }
  if (e instanceof VideoRiskError) {
    return { status: 429, error: e.message };
  }
  if (e instanceof SubmitBurstLimitError) {
    return { status: 429, error: e.message };
  }
  if (e instanceof ModelDailyLimitError) {
    return { status: 429, error: e.message };
  }
  const billing = mapGatewayBillingFailure(e);
  if (billing.failCode === "INSUFFICIENT_CREDITS") {
    return {
      status: 402,
      error: formatGenerationUserMessage({
        failCode: billing.failCode,
        failMessage: billing.failMessage,
      }),
    };
  }
  if (billing.failCode === "SYSTEM_BUSY") {
    return {
      status: 503,
      error: formatGenerationUserMessage({
        failCode: billing.failCode,
        failMessage: billing.failMessage,
      }),
    };
  }
  if (e instanceof Error && e.message.trim()) {
    return { status: 500, error: e.message };
  }
  return { status: 500, error: "Gateway 预检失败" };
}

/** 从厂商 JSON 解析 usage（含 prompt_tokens / input_tokens 等别名） */
export function parseOpenAiUsage(json: unknown): UsageFromResponse {
  return parseUsageFromUnknown(json);
}

export function pickCredentialForKind(
  credentials: RoutableCredential[],
  kind: GatewayProviderKind,
  preferredCredentialId?: string | null,
): string | null {
  return pickCredentialIdForProvider(credentials, kind, preferredCredentialId);
}

export async function createRequestLog(opts: {
  userId: string;
  apiKeyId: string;
  credentialId?: string | null;
  model: string;
  endpoint: string;
  providerKind?: GatewayProviderKind;
  requestKind?: GatewayRequestKind;
  clientSource?: GatewayClientSource;
  clientPage?: string | null;
  inputSummary?: unknown;
  storyProjectId?: string | null;
  storyTaskId?: string | null;
  /** 多租户：计费归属租户（团队空间生成时传入） */
  tenantId?: string | null;
  /** 多租户：实际操作的 Book 用户（团队下区分成员） */
  actorBookUserId?: string | null;
  /** 多租户：占用席位 */
  seatId?: string | null;
  staffFlag?: boolean;
  billingPersonaSnap?: BillingPersona | null;
}) {
  await assertModelRegistered(opts.model).catch((e) => {
    if (e instanceof UnregisteredGatewayModelError) throw e;
    throw e;
  });

  const trafficScope = resolveTrafficScopeFromIds({
    tenantId: opts.tenantId,
    userId: opts.userId,
    actorUserId: opts.actorBookUserId,
  });
  await assertSubmitBurstAllowed(trafficScope.scopeKey);

  // 平台级保险丝：单模型当日（CST）调用超上限即熔断（GATEWAY_MODEL_DAILY_LIMIT，0=关）
  await assertModelDailyLimitAllowed(opts.model);

  const route = routeGatewayModel(opts.model);

  let staffFlag = opts.staffFlag ?? false;
  let billingPersonaSnap = opts.billingPersonaSnap ?? null;
  if (opts.actorBookUserId) {
    const actor = await prisma.user.findUnique({
      where: { id: opts.actorBookUserId },
      select: { role: true, billingPersona: true, billingPersonaLockedAt: true },
    });
    if (actor) {
      staffFlag = isStaffRole(actor.role);
      if (actor.billingPersonaLockedAt) {
        billingPersonaSnap = actor.billingPersona;
      }
    }
  } else if (opts.staffFlag == null) {
    staffFlag = false;
  }

  const billingMode = await resolveGatewayLogBillingMode({
    tenantId: opts.tenantId,
    credentialId: opts.credentialId,
    actorBookUserId: opts.actorBookUserId,
  });

  let canonicalModelKey: string | null = null;
  try {
    canonicalModelKey = await resolveBillingCanonicalKey({
      modelKey: opts.model,
      inputSummary: opts.inputSummary,
    });
  } catch {
    // 归口失败不阻断建日志
  }

  const isVideoReq = (opts.requestKind ?? route.requestKind) === "VIDEO";
  let riskAccountId: string | null = null;
  let riskPopup: string | undefined;

  // 团队共享积分池：余额不足则拒绝发起（用完即停）
  const creditGate = await assertCreditsBeforeGenerate({
    tenantId: opts.tenantId,
    actorBookUserId: opts.actorBookUserId,
    apiKeyId: opts.apiKeyId,
    model: opts.model,
    requestKind: opts.requestKind ?? route.requestKind,
    inputSummary: opts.inputSummary,
  });
  const billingTenantId =
    creditGate && "gatewayTenantId" in creditGate
      ? creditGate.gatewayTenantId
      : (opts.tenantId ?? null);
  // 视频专项风控（当前仅批量上限）
  if (isVideoReq) {
    const g = await guardVideoGenerate({
      tenantId: billingTenantId,
      actorBookUserId: opts.actorBookUserId,
      apiKeyId: opts.apiKeyId,
      batchCount: 1,
    });
    riskAccountId = g.accountId;
    riskPopup = g.riskPopup;
  }

  const log = await prisma.gatewayRequestLog.create({
    data: {
      userId: opts.userId,
      apiKeyId: opts.apiKeyId,
      credentialId: opts.credentialId ?? undefined,
      model: opts.model,
      endpoint: opts.endpoint,
      providerKind: opts.providerKind ?? route.providerKind,
      requestKind: opts.requestKind ?? route.requestKind,
      status: "RUNNING",
      clientSource: opts.clientSource ?? "EXTERNAL",
      clientPage: opts.clientPage ?? undefined,
      inputSummary:
        riskPopup != null
          ? {
              ...(opts.inputSummary && typeof opts.inputSummary === "object" && !Array.isArray(opts.inputSummary)
                ? (opts.inputSummary as Record<string, unknown>)
                : {}),
              videoRiskPopup: riskPopup,
            }
          : (opts.inputSummary ?? undefined),
      storyProjectId: opts.storyProjectId ?? undefined,
      storyTaskId: opts.storyTaskId ?? undefined,
      tenantId: billingTenantId ?? undefined,
      actorBookUserId: opts.actorBookUserId ?? undefined,
      seatId: opts.seatId ?? undefined,
      billingMode,
      staffFlag,
      billingPersonaSnap: billingPersonaSnap ?? undefined,
      canonicalModelKey: canonicalModelKey ?? undefined,
      submittedAt: new Date(),
    },
  });

  // Gen-HotCold-R2 Phase 2：新建 RUNNING 日志 → global 在飞 +1（best-effort）。
  void bumpGatewayStatusOnCreate();

  // 平台代付：发起前冻结预扣（视频按时长，图/文按预估单位）；余额不足回滚并阻断
  if (billingMode === "PLATFORM_CREDIT") {
    try {
      if (log.requestKind === "VIDEO") await reserveVideoCreditsForLog(log);
      else await reserveNonVideoCreditsForLog(log);
    } catch (e) {
      await releaseVideoGenerate(riskAccountId).catch(() => undefined);
      const { failCode, failMessage } = mapGatewayBillingFailure(e);
      const userFacingBucket = prismaUserFacingBucketFromFailure({
        failCode,
        failMessage,
      });
      await prisma.gatewayRequestLog
        .update({
          where: { id: log.id },
          data: {
            status: "FAILED",
            failCode,
            failMessage,
            userFacingBucket,
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
      // 冻结失败立即翻 FAILED：global 在飞 → failed。
      void bumpGatewayStatusOnFinalize("FAILED");
      throw e;
    }
  }

  return log;
}

export async function finalizeRequestLog(
  logId: string,
  patch: {
    status: "SUCCEEDED" | "FAILED" | "CANCELLED";
    durationMs: number;
    usage?: UsageFromResponse;
    vendorDurationMs?: number;
    resultSummary?: unknown;
    failMessage?: string;
    failCode?: string;
    externalTaskId?: string;
    vendorRequestId?: string;
    model?: string;
    pricingTierRaw?: string;
    /** 显式完成时刻（火山视频终态收口应来自 trace，而非 recover 当下） */
    completedAt?: Date;
  },
) {
  const log = await prisma.gatewayRequestLog.findUnique({ where: { id: logId } });
  if (!log) return;
  if (log.status === "SUCCEEDED" || log.status === "FAILED" || log.status === "CANCELLED") {
    return;
  }

  const completedAt =
    patch.completedAt ??
    (log.submittedAt && patch.durationMs > 0
      ? new Date(log.submittedAt.getTime() + patch.durationMs)
      : new Date());

  let durationMs = patch.durationMs;
  if (durationMs <= 0 && log.submittedAt) {
    durationMs = Math.max(0, completedAt.getTime() - log.submittedAt.getTime());
  }

  const tokenMetrics = resolveGatewayTokenMetrics({
    usage: patch.usage,
    inputSummary: log.inputSummary,
    resultSummary: patch.resultSummary,
    requestKind: log.requestKind,
    allowPlatformEstimate: patch.failCode !== "STALE_CHAT_ORPHAN",
  });

  const videoHints =
    log.requestKind === "VIDEO"
      ? parseVideoPricingHints(log.inputSummary)
      : {};

  const estimate = await estimateVendorCost({
    modelKey: patch.model ?? log.model,
    promptTokens: tokenMetrics.promptTokens ?? undefined,
    completionTokens: tokenMetrics.completionTokens ?? undefined,
    tierRaw: patch.pricingTierRaw ?? videoHints.tierRaw,
    durationSec: videoHints.durationSec,
    requestKind: log.requestKind,
  });

  // 统一积分计费 — 成本快照审计（绑错 key 可追溯，不阻断主流程）
  let canonicalModelKey: string | null = log.canonicalModelKey ?? null;
  let costSnapshotYuan: number | null = null;
  let marginSnapshot: number | null = null;
  let costSnapshot: CostSnapshot | null = null;
  let volcengineLayerTierRaw: string | null = null;
  try {
    if (!canonicalModelKey) {
      canonicalModelKey = await resolveBillingCanonicalKey({
        modelKey: patch.model ?? log.model,
        inputSummary: log.inputSummary,
      });
    }
    if (canonicalModelKey) {
      volcengineLayerTierRaw = resolveVolcengineLayerPricingTier({
        model: patch.model ?? log.model,
        canonicalModelKey,
        inputSummary: log.inputSummary,
      });
      costSnapshot = await resolveCostSnapshot(canonicalModelKey, {
        tierRaw:
          patch.pricingTierRaw ??
          videoHints.tierRaw ??
          volcengineLayerTierRaw ??
          log.pricingTierRaw,
      });
      if (costSnapshot) {
        costSnapshotYuan = costSnapshot.netCostYuan;
        marginSnapshot = costSnapshot.marginRate;
      }
    }
  } catch {
    // 快照失败不影响日志落库
  }

  // 多 Key 对账 — 凭证别名/渠道快照（绑定时记录，便于按渠道对账）
  let credentialAliasSnapshot: string | null = log.credentialAliasSnapshot ?? null;
  let channelSnapshot: string | null = log.channelSnapshot ?? null;
  if (log.credentialId && (!credentialAliasSnapshot || !channelSnapshot)) {
    try {
      const cred = await prisma.gatewayVendorCredential.findUnique({
        where: { id: log.credentialId },
        select: { alias: true, channel: true },
      });
      if (cred) {
        credentialAliasSnapshot = credentialAliasSnapshot ?? cred.alias;
        channelSnapshot = channelSnapshot ?? cred.channel ?? null;
      }
    } catch {
      // 快照失败不影响日志落库
    }
  }

  const resolvedFailCode =
    patch.status === "FAILED"
      ? inferGatewayFailCode({
          failCode: patch.failCode,
          failMessage: patch.failMessage,
        })
      : patch.failCode;

  const userFacingBucket =
    patch.status === "FAILED"
      ? prismaUserFacingBucketFromFailure({
          failCode: resolvedFailCode,
          failMessage: patch.failMessage,
        })
      : undefined;

  await prisma.gatewayRequestLog.update({
    where: { id: logId },
    data: {
      status: patch.status,
      credentialAliasSnapshot: credentialAliasSnapshot ?? undefined,
      channelSnapshot: channelSnapshot ?? undefined,
      durationMs,
      vendorDurationMs: patch.vendorDurationMs,
      promptTokens: tokenMetrics.promptTokens,
      completionTokens: tokenMetrics.completionTokens,
      totalTokens: tokenMetrics.totalTokens,
      hasTokenUsage: tokenMetrics.hasTokenUsage,
      metricsSource: tokenMetrics.metricsSource,
      resultSummary: patch.resultSummary ?? undefined,
      failMessage: patch.failMessage,
      failCode: resolvedFailCode,
      userFacingBucket: userFacingBucket ?? undefined,
      externalTaskId: patch.externalTaskId,
      vendorRequestId: patch.vendorRequestId,
      completedAt,
      pricingModelKey: estimate.pricingModelKey,
      pricingTierRaw: volcengineLayerTierRaw ?? estimate.pricingTierRaw,
      billingKind: estimate.billingKind,
      vendorListUnitCostYuan: estimate.vendorListUnitCostYuan,
      estimatedVendorCostYuan: estimate.estimatedVendorCostYuan,
      canonicalModelKey: canonicalModelKey ?? undefined,
      costSnapshotYuan: costSnapshotYuan ?? undefined,
      marginSnapshot: marginSnapshot ?? undefined,
    },
  });

  // Gen-HotCold-R2 Phase 2：仅当此前为在飞态才翻计数（幂等再 finalize 不重复扣）。
  if (log.status === "PENDING" || log.status === "RUNNING") {
    void bumpGatewayStatusOnFinalize(patch.status);
  }

  // —— 统一积分结算（互斥旧钱包；不阻断主流程）——
  try {
    const settledLog = await prisma.gatewayRequestLog.findUnique({ where: { id: logId } });
    if (settledLog) {
      if (patch.status === "SUCCEEDED") {
        await settleSucceededGatewayLog({
          log: settledLog,
          snapshot: costSnapshot,
          metrics: {
            durationSec:
              resolveBillableAudioSecondsFromLog(settledLog, patch.resultSummary) ??
              parseOutputVideoSecondsFromResult(patch.resultSummary) ??
              videoHints.durationSec,
            totalTokens: tokenMetrics.totalTokens ?? undefined,
            promptTokens: tokenMetrics.promptTokens ?? undefined,
            completionTokens: tokenMetrics.completionTokens ?? undefined,
            images: resolveBillableImageCountFromLog(settledLog),
            inputVideoSec: parseWan30InputVideoSec(settledLog.inputSummary),
            outputVideoSec: parseOutputVideoSecondsFromResult(patch.resultSummary),
          },
        });
      } else if (patch.status === "FAILED") {
        await refundFailedGatewayLog(settledLog);
      }
    }
  } catch (e) {
    console.error("[gateway] 积分结算异常（不影响生成结果）", logId, e);
  }

  if (patch.status === "SUCCEEDED" || patch.status === "FAILED") {
    try {
      const terminalLog = await prisma.gatewayRequestLog.findUnique({
        where: { id: logId },
        select: {
          requestKind: true,
        },
      });
      if (terminalLog?.requestKind === "VIDEO") {
        const { releaseGatewayVideoTrafficSlotIfOccupying } = await import(
          "@/lib/generation/traffic-control/release-gateway-video-traffic-slot"
        );
        await releaseGatewayVideoTrafficSlotIfOccupying({
          logId,
          fireDispatch: true,
        });
      }
    } catch (e) {
      console.warn("[gateway] releaseTrafficSlot 失败（忽略）", logId, e);
    }
  }

  if (patch.status === "FAILED") {
    const { recordGatewayPlatformError } = await import("@/lib/platform-error-log");
    recordGatewayPlatformError({
      logId,
      failCode: resolvedFailCode,
      failMessage: patch.failMessage,
      model: patch.model ?? log.model,
      endpoint: log.endpoint,
      clientPage: log.clientPage,
      storyTaskId: log.storyTaskId,
      userId: log.userId,
      userFacingBucket: userFacingBucket as GenerationUserFacingBucket | undefined,
    });
    if (userFacingBucket) {
      recordUserFacingBucketFeedback({
        logId,
        bucket: userFacingBucket as GenerationUserFacingBucket,
        failCode: resolvedFailCode,
        failMessage: patch.failMessage,
        model: patch.model ?? log.model,
        clientPage: log.clientPage,
        userId: log.userId,
      });
    }
  }
}

export function resolveGatewayChatCompletionsBody(
  providerKind: GatewayProviderKind,
  body: Record<string, unknown>,
): Record<string, unknown> {
  const model = typeof body.model === "string" ? body.model : "";
  if (!model) return body;

  // Kimi 固定参数模型：须先于 providerKind 分支剥离 temperature 等（百炼代销时凭证可能是 DASHSCOPE）
  if (isKimiChatModelKey(model)) {
    const mapped =
      providerKind === "BAILIAN" || providerKind === "DASHSCOPE"
        ? resolveBailianChatModelKey(model)
        : model;
    return resolveKimiChatCompletionsBody({ ...body, model: mapped });
  }

  if (providerKind === "BAILIAN") {
    return { ...body, model: resolveBailianChatModelKey(model) };
  }
  if (providerKind === "VOLCENGINE") {
    return { ...body, model: resolveVolcengineModelKey(model) };
  }
  if (providerKind === "DEEPSEEK") {
    return resolveDeepseekChatCompletionsBody(body);
  }
  if (providerKind === "MOONSHOT") {
    return resolveMoonshotChatCompletionsBody(body);
  }
  return body;
}

async function forwardKieChatViaGateway(
  opts: {
    credentialId: string;
    body: Record<string, unknown>;
    baseUrlOverride?: string | null;
  },
  cred: { apiKey: string; baseUrl: string | null },
): Promise<{ status: number; text: string; durationMs: number }> {
  const started = Date.now();
  const modelKey =
    typeof opts.body.model === "string" ? opts.body.model : "gemini-3-flash";
  const gateway = new KieGateway({
    id: opts.credentialId,
    alias: "",
    kind: "KIE",
    apiKey: cred.apiKey,
    baseUrl: resolveKieApiRoot(opts.baseUrlOverride || cred.baseUrl),
  });
  const messages = Array.isArray(opts.body.messages)
    ? (opts.body.messages as CanvasChatMessage[])
    : [];
  const {
    model: _model,
    messages: _messages,
    stream: _stream,
    ...params
  } = opts.body;

  try {
    const resp = await gateway.chat({ modelKey, messages, params });
    return {
      status: 200,
      text: JSON.stringify({
        id: "chatcmpl-gateway-kie",
        object: "chat.completion",
        model: modelKey,
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: resp.text },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: resp.usage?.promptTokens,
          completion_tokens: resp.usage?.completionTokens,
          total_tokens: resp.usage?.totalTokens,
        },
      }),
      durationMs: Date.now() - started,
    };
  } catch (e) {
    if (e instanceof CanvasGatewayError) {
      throw new Error(e.message);
    }
    throw e;
  }
}

const VOLCENGINE_CHAT_MAX_ATTEMPTS = 3;

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function forwardChatCompletions(opts: {
  credentialId: string;
  providerKind: GatewayProviderKind;
  body: Record<string, unknown>;
  baseUrlOverride?: string | null;
  signal?: AbortSignal;
}): Promise<{ status: number; text: string; durationMs: number }> {
  const cred = await getDecryptedCredentialApiKey(opts.credentialId);
  if (!cred) throw new Error("凭证不可用");

  if (cred.providerKind === "KIE") {
    return forwardKieChatViaGateway(opts, cred);
  }

  const base = resolveOpenAiCompatibleBaseUrl(
    cred.providerKind,
    opts.baseUrlOverride || cred.baseUrl,
  );
  const url = `${base}/chat/completions`;

  const requestBody = resolveGatewayChatCompletionsBody(opts.providerKind, opts.body);
  const bearerKey =
    cred.providerKind === "VOLCENGINE"
      ? resolveVolcengineArkApiKey(cred.apiKey)
      : cred.apiKey;

  const started = Date.now();
  const fetchOpts: RequestInit = {
    method: "POST" as const,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${bearerKey}`,
    },
    body: JSON.stringify(requestBody),
    ...(opts.signal ? { signal: opts.signal } : {}),
  };
  const hopCtx = {
    hop: "upstream" as const,
    providerKind: cred.providerKind,
  };
  const maxAttempts =
    cred.providerKind === "VOLCENGINE" ? VOLCENGINE_CHAT_MAX_ATTEMPTS : 1;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const r = await gatewayFetch(url, fetchOpts, hopCtx);
      const text = await r.text();
      return { status: r.status, text, durationMs: Date.now() - started };
    } catch (e) {
      lastErr = e;
      if (attempt >= maxAttempts) break;
      await sleepMs(800 * attempt);
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error(String(lastErr ?? "chat/completions failed"));
}

/** OpenAI 兼容 /v1/embeddings 转发（平台 AI 导览助手 RAG；当前 BAILIAN 兼容模式）。 */
export async function forwardEmbeddings(opts: {
  credentialId: string;
  providerKind: GatewayProviderKind;
  body: Record<string, unknown>;
  baseUrlOverride?: string | null;
}): Promise<{ status: number; text: string; durationMs: number }> {
  const cred = await getDecryptedCredentialApiKey(opts.credentialId);
  if (!cred) throw new Error("凭证不可用");

  const base = resolveOpenAiCompatibleBaseUrl(
    cred.providerKind,
    opts.baseUrlOverride || cred.baseUrl,
  );
  const url = `${base}/embeddings`;

  const started = Date.now();
  const r = await gatewayFetch(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cred.apiKey}`,
      },
      body: JSON.stringify(opts.body),
    },
    { hop: "upstream", providerKind: cred.providerKind },
  );
  const text = await r.text();
  return { status: r.status, text, durationMs: Date.now() - started };
}

export async function forwardChatCompletionsStream(opts: {
  credentialId: string;
  providerKind: GatewayProviderKind;
  body: Record<string, unknown>;
  baseUrlOverride?: string | null;
}): Promise<{ status: number; body: ReadableStream<Uint8Array> | null; durationMs: number }> {
  const cred = await getDecryptedCredentialApiKey(opts.credentialId);
  if (!cred) throw new Error("凭证不可用");

  const streamModelKey =
    typeof opts.body.model === "string" ? opts.body.model : "";
  if (cred.providerKind === "KIE" && isKieCodexChatModel(streamModelKey)) {
    // Codex 走 /codex/v1/responses，返回 Responses JSON；电商/画布流式解析器只认 OpenAI SSE delta。
    const result = await forwardChatCompletions({
      credentialId: opts.credentialId,
      providerKind: opts.providerKind,
      body: { ...opts.body, stream: false },
      baseUrlOverride: opts.baseUrlOverride,
    });
    if (result.status >= 300) {
      const encoder = new TextEncoder();
      return {
        status: result.status,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode(result.text));
            controller.close();
          },
        }),
        durationMs: result.durationMs,
      };
    }
    return {
      status: 200,
      body: chatCompletionsJsonToOpenAiSseStream(result.text),
      durationMs: result.durationMs,
    };
  }

  const base = resolveOpenAiCompatibleBaseUrl(
    cred.providerKind,
    opts.baseUrlOverride || cred.baseUrl,
  );
  let url = `${base}/chat/completions`;

  if (cred.providerKind === "KIE") {
    const modelKey = streamModelKey || "gemini-3-flash";
    url = `${base}/${resolveKieGeminiChatPath(modelKey)}/v1/chat/completions`;
  }

  const requestBody = resolveGatewayChatCompletionsBody(opts.providerKind, opts.body);
  const bearerKey =
    cred.providerKind === "VOLCENGINE"
      ? resolveVolcengineArkApiKey(cred.apiKey)
      : cred.apiKey;

  const started = Date.now();
  const r = await gatewayFetch(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bearerKey}`,
      },
      body: JSON.stringify({ ...requestBody, stream: true }),
    },
    { hop: "upstream", providerKind: cred.providerKind },
  );
  return {
    status: r.status,
    body: r.body,
    durationMs: Date.now() - started,
  };
}

export async function forwardAudioSpeech(opts: {
  credentialId: string;
  providerKind: GatewayProviderKind;
  body: Record<string, unknown>;
  baseUrlOverride?: string | null;
}): Promise<{
  status: number;
  buffer: Buffer;
  durationMs: number;
  contentType?: string;
  ext?: string;
  vendorJson?: unknown;
}> {
  const model = String(opts.body.model ?? "").trim();
  if (isQwenTtsModel(model)) {
    return forwardQwenTtsSpeech(opts);
  }

  if (isCosyVoiceTtsModel(model)) {
    return forwardCosyVoiceTtsSpeech(opts);
  }

  if (isMinimaxSpeechRouteModel(model) || opts.providerKind === "MINIMAX") {
    const text = String(opts.body.input ?? opts.body.text ?? "").trim();
    const voiceId = String(opts.body.voice ?? opts.body.voice_id ?? "English_expressive_narrator");
    return forwardMinimaxT2a({
      credentialId: opts.credentialId,
      baseUrlOverride: opts.baseUrlOverride,
      input: {
        modelKey: model,
        text,
        voice_id: voiceId,
        speed: typeof opts.body.speed === "number" ? opts.body.speed : undefined,
        vol: typeof opts.body.vol === "number" ? opts.body.vol : undefined,
        pitch: typeof opts.body.pitch === "number" ? opts.body.pitch : undefined,
        output_format:
          opts.body.response_format === "wav"
            ? "wav"
            : opts.body.response_format === "pcm"
              ? "pcm"
              : "mp3",
      },
    });
  }

  const cred = await getDecryptedCredentialApiKey(opts.credentialId);
  if (!cred) throw new Error("凭证不可用");

  const base = resolveOpenAiCompatibleBaseUrl(
    cred.providerKind === "DASHSCOPE" ? "BAILIAN" : cred.providerKind,
    opts.baseUrlOverride || cred.baseUrl,
  );
  const url = `${base}/audio/speech`;

  const started = Date.now();
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cred.apiKey}`,
    },
    body: JSON.stringify(opts.body),
  });
  const buffer = Buffer.from(await r.arrayBuffer());
  return { status: r.status, buffer, durationMs: Date.now() - started };
}
