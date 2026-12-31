/**
 * 平台 AI 导览助手 · 平台代付 Gateway 出口。
 * 用 Platform Admin Key 直接调 Gateway（chat / embeddings），不依赖用户个人 sk-gw、不校验订阅。
 */
import { findPlatformAdminApiKey } from "@/lib/gateway/platform-credential-pool";
import { resolveGatewayApiKeyById } from "@/lib/gateway/api-key-service";
import { routeGatewayModel } from "@/lib/gateway/model-router";
import {
  createRequestLog,
  finalizeRequestLog,
  forwardEmbeddings,
  parseOpenAiUsage,
  pickCredentialForKind,
} from "@/lib/gateway/proxy-common";
import { buildGatewayInputSummary } from "@/lib/gateway/log-input-summary";
import {
  gatewayV1ChatCompletionsStream,
  gatewayV1Embeddings,
  gatewayV1ClientMeta,
} from "@/lib/gateway/gateway-v1-http-client";
import {
  GatewayV1ChatError,
  runGatewayV1ChatCompletions,
} from "@/lib/gateway/gateway-v1-chat-service";
import { resolveModelChain } from "@/lib/platform-assistant/platform-assistant-model-config-service";

export class PlatformAssistantGatewayError extends Error {
  constructor(
    message: string,
    readonly httpStatus = 502,
  ) {
    super(message);
    this.name = "PlatformAssistantGatewayError";
  }
}

async function resolvePlatformApiKeyId(): Promise<string> {
  const key = await findPlatformAdminApiKey();
  if (!key?.id) {
    throw new PlatformAssistantGatewayError(
      "平台 Gateway Key 未就绪，导览助手暂不可用",
      503,
    );
  }
  return key.id;
}

/** 平台代付：文本向量（RAG 检索 / 入库共用）。返回 float[] 数组，与 input 顺序一致。 */
export async function platformEmbedTexts(
  inputs: string[],
  opts: { model: string; dimensions?: number; clientPage?: string; timeoutMs?: number },
): Promise<number[][]> {
  if (inputs.length === 0) return [];
  const apiKeyId = await resolvePlatformApiKeyId();
  const body: Record<string, unknown> = {
    model: opts.model,
    input: inputs,
  };
  if (opts.dimensions) body.dimensions = opts.dimensions;

  // 上限超时：避免内部链路（book-mall → Gateway → DashScope）socket 挂死时无限等待
  let signal: AbortSignal | undefined;
  try {
    signal = AbortSignal.timeout(opts.timeoutMs ?? 45_000);
  } catch {
    signal = undefined;
  }

  const res = await gatewayV1Embeddings({
    apiKeyId,
    body,
    signal,
    meta: gatewayV1ClientMeta("TOOL", {
      clientPage: opts.clientPage ?? "platform-assistant/embed",
    }),
  });
  if (res.status < 200 || res.status >= 300) {
    throw new PlatformAssistantGatewayError(
      `embedding 失败 (HTTP ${res.status}): ${res.text.slice(0, 400)}`,
      502,
    );
  }
  return parseEmbeddingResponse(res.text, inputs);
}

function parseEmbeddingResponse(
  text: string,
  inputs: string[],
): number[][] {
  let parsed: { data?: { embedding?: number[]; index?: number }[] };
  try {
    parsed = JSON.parse(text) as typeof parsed;
  } catch {
    throw new PlatformAssistantGatewayError("embedding 响应非 JSON", 502);
  }
  const rows = parsed.data ?? [];
  const out: number[][] = new Array(inputs.length);
  rows.forEach((row, i) => {
    const idx = typeof row.index === "number" ? row.index : i;
    out[idx] = Array.isArray(row.embedding) ? row.embedding : [];
  });
  return out;
}

/**
 * 入库脚本专用：进程内直调 forwardEmbeddings，并写入 GatewayRequestLog（对账可聚合）。
 * 避免 dev 经 book-mall HTTP 自调用导致路由 404。
 */
export async function platformEmbedTextsInProcess(
  inputs: string[],
  opts: { model: string; dimensions?: number; clientPage?: string },
): Promise<number[][]> {
  if (inputs.length === 0) return [];
  const key = await findPlatformAdminApiKey();
  if (!key?.id || !key.userId) {
    throw new PlatformAssistantGatewayError(
      "平台 Gateway Key 未就绪，导览助手暂不可用",
      503,
    );
  }
  const auth = await resolveGatewayApiKeyById(key.id);
  if (!auth) {
    throw new PlatformAssistantGatewayError("平台 Gateway Key 无效", 503);
  }

  const body: Record<string, unknown> = {
    model: opts.model,
    input: inputs,
  };
  if (opts.dimensions) body.dimensions = opts.dimensions;

  const route = routeGatewayModel(opts.model);
  const credentialId = pickCredentialForKind(auth.credentials, route.providerKind);
  if (!credentialId) {
    throw new PlatformAssistantGatewayError(
      `平台凭证未绑定 ${route.providerKind}`,
      503,
    );
  }

  const { model: _modelField, ...restBody } = body;
  const started = Date.now();
  let log;
  try {
    log = await createRequestLog({
      userId: key.userId,
      apiKeyId: key.id,
      credentialId,
      model: opts.model,
      endpoint: "/v1/embeddings",
      providerKind: route.providerKind,
      requestKind: "OTHER",
      clientSource: "TOOL",
      clientPage: opts.clientPage ?? "platform-assistant/index-embed",
      inputSummary: buildGatewayInputSummary(opts.model, restBody),
      actorBookUserId: key.userId,
    });
  } catch (e) {
    throw new PlatformAssistantGatewayError(
      e instanceof Error ? e.message : "创建 Gateway 日志失败",
      503,
    );
  }

  try {
    const result = await forwardEmbeddings({
      credentialId,
      providerKind: route.providerKind,
      body,
    });
    let usage;
    try {
      usage = parseOpenAiUsage(JSON.parse(result.text));
    } catch {
      usage = undefined;
    }
    await finalizeRequestLog(log.id, {
      status: result.status >= 200 && result.status < 300 ? "SUCCEEDED" : "FAILED",
      durationMs: result.durationMs || Date.now() - started,
      usage,
      model: opts.model,
      failCode: result.status >= 300 ? "UPSTREAM_ERROR" : undefined,
    });
    if (result.status < 200 || result.status >= 300) {
      throw new PlatformAssistantGatewayError(
        `embedding 失败 (HTTP ${result.status}): ${result.text.slice(0, 400)}`,
        502,
      );
    }
    return parseEmbeddingResponse(result.text, inputs);
  } catch (e) {
    if (!(e instanceof PlatformAssistantGatewayError)) {
      await finalizeRequestLog(log.id, {
        status: "FAILED",
        durationMs: Date.now() - started,
        failCode: "UPSTREAM_ERROR",
        failMessage: e instanceof Error ? e.message : String(e),
        model: opts.model,
      }).catch(() => undefined);
    }
    throw e;
  }
}

function isVendorInsufficientBalance(status: number, errText: string): boolean {
  if (status !== 402) return false;
  return /insufficient|余额|balance|quota|credit/i.test(errText);
}

/** 主模型超时 / 502 / 504 / 余额不足时切兜底链（热闻文档：失败走 flash）。 */
export function shouldFallbackPlatformAssistantChat(
  status: number,
  errText: string,
): boolean {
  if (isVendorInsufficientBalance(status, errText)) return true;
  if (status === 408 || status === 502 || status === 504) return true;
  return /连接超时|timeout|timed out|Gateway Time-out|fetch failed/i.test(errText);
}

/**
 * Qwen3.5 默认开启思考。非流式热闻若思考占满 max_tokens，`content` 会空，
 * 推理过程在 `reasoning_content`。热闻只要成稿，关闭思考。
 */
export function platformAssistantNonThinkingParams(
  modelKey: string,
): Record<string, unknown> {
  const m = modelKey.trim().toLowerCase();
  if (m.startsWith("deepseek-v4") || m === "deepseek-reasoner") {
    return { enable_thinking: false, thinking_mode: "disabled" };
  }
  return { enable_thinking: false };
}

function textFromChatContent(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part === "string" && part.trim()) {
      parts.push(part.trim());
      continue;
    }
    if (!part || typeof part !== "object") continue;
    const p = part as { type?: unknown; text?: unknown };
    if (p.type === "text" && typeof p.text === "string" && p.text.trim()) {
      parts.push(p.text.trim());
    }
  }
  return parts.join("\n").trim();
}

/** 只取 assistant `content`；思考过程不能当热闻正文。 */
export function extractAssistantChatText(raw: string): string {
  if (!raw.trim()) return "";
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return raw.trim();
  }
  if (!parsed || typeof parsed !== "object") return raw.trim();
  const choice = (
    parsed as { choices?: { message?: { content?: unknown } }[] }
  ).choices?.[0];
  if (!choice) return "";
  return textFromChatContent(choice.message?.content);
}

/** 平台代付：流式对话，返回可直接透传的 SSE ReadableStream。 */
export async function platformChatStream(opts: {
  model: string;
  fallbackModels?: string[];
  messages: { role: string; content: string }[];
  maxTokens?: number;
  temperature?: number;
  clientPage?: string;
}): Promise<{ status: number; body: ReadableStream<Uint8Array> }> {
  const apiKeyId = await resolvePlatformApiKeyId();
  const models = resolveModelChain(opts.model, opts.fallbackModels ?? []);
  let lastErr = "";

  for (const model of models) {
    const body: Record<string, unknown> = {
      model,
      messages: opts.messages,
      stream: true,
      stream_options: { include_usage: true },
      max_tokens: opts.maxTokens ?? 1024,
      temperature: opts.temperature ?? 0.4,
    };
    const res = await gatewayV1ChatCompletionsStream({
      apiKeyId,
      body,
      meta: gatewayV1ClientMeta("TOOL", {
        clientPage: opts.clientPage ?? "platform-assistant/chat",
      }),
    });
    if (res.body && res.status < 300) {
      return { status: res.status, body: res.body };
    }
    const errText = res.body ? await new Response(res.body).text() : `HTTP ${res.status}`;
    lastErr = errText;
    if (isVendorInsufficientBalance(res.status, errText) && model !== models.at(-1)) {
      console.warn(
        `[platform-assistant] chat model ${model} insufficient balance, trying fallback`,
      );
      continue;
    }
    throw new PlatformAssistantGatewayError(
      `对话失败 (HTTP ${res.status}): ${errText.slice(0, 200)}`,
      502,
    );
  }

  throw new PlatformAssistantGatewayError(
    `对话失败：厂商余额不足，请稍后再试。${lastErr.slice(0, 120)}`,
    502,
  );
}

/** 平台代付：非流式对话，返回 assistant 文本。进程内直调 Gateway，避免公网自调用被 nginx 504。 */
export async function platformChatCompletion(opts: {
  model: string;
  fallbackModels?: string[];
  messages: { role: string; content: string }[];
  maxTokens?: number;
  temperature?: number;
  clientPage?: string;
  disableThinking?: boolean;
}): Promise<string> {
  const apiKeyId = await resolvePlatformApiKeyId();
  const auth = await resolveGatewayApiKeyById(apiKeyId);
  if (!auth) {
    throw new PlatformAssistantGatewayError("平台 Gateway Key 无效", 503);
  }
  const models = resolveModelChain(opts.model, opts.fallbackModels ?? []);
  let lastErr = "";

  for (const model of models) {
    const body: Record<string, unknown> = {
      model,
      messages: opts.messages,
      stream: false,
      max_tokens: opts.maxTokens ?? 1024,
      temperature: opts.temperature ?? 0.5,
      ...(opts.disableThinking ? platformAssistantNonThinkingParams(model) : {}),
    };
    try {
      const res = await runGatewayV1ChatCompletions({
        auth,
        body,
        logMeta: {
          clientSource: "TOOL",
          clientPage: opts.clientPage ?? "platform-assistant/completion",
        },
      });
      if (res.status >= 200 && res.status < 300) {
        const text = extractAssistantChatText(res.text);
        if (text) return text;
        lastErr = "模型返回空内容";
        if (model !== models.at(-1)) {
          console.warn(
            `[platform-assistant] chat model ${model} returned empty content, trying fallback`,
          );
          continue;
        }
        throw new PlatformAssistantGatewayError("对话失败：模型返回空内容", 502);
      }
      lastErr = res.text;
      if (
        shouldFallbackPlatformAssistantChat(res.status, res.text) &&
        model !== models.at(-1)
      ) {
        console.warn(
          `[platform-assistant] chat model ${model} failed HTTP ${res.status}, trying fallback`,
        );
        continue;
      }
      throw new PlatformAssistantGatewayError(
        `对话失败 (HTTP ${res.status}): ${res.text.slice(0, 200)}`,
        502,
      );
    } catch (e) {
      if (e instanceof PlatformAssistantGatewayError) throw e;
      const status = e instanceof GatewayV1ChatError ? e.status : 502;
      const errText = e instanceof Error ? e.message : String(e);
      lastErr = errText;
      if (
        shouldFallbackPlatformAssistantChat(status, errText) &&
        model !== models.at(-1)
      ) {
        console.warn(
          `[platform-assistant] chat model ${model} failed: ${errText.slice(0, 160)}, trying fallback`,
        );
        continue;
      }
      throw new PlatformAssistantGatewayError(
        `对话失败 (HTTP ${status}): ${errText.slice(0, 200)}`,
        502,
      );
    }
  }

  throw new PlatformAssistantGatewayError(
    `对话失败：厂商暂不可用，请稍后再试。${lastErr.slice(0, 120)}`,
    502,
  );
}
