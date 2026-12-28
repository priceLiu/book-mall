/**
 * 电商工具箱 → Gateway（支持 PLATFORM 代付 Key）
 */

import type { GatewayClientSource } from "@prisma/client";
import {
  GatewayRequiredError,
  summarizeUpstreamFailMessage,
} from "@/lib/gateway/book-gateway-link";
import { pickCredentialForKind } from "@/lib/gateway/proxy-common";
import { routeGatewayModel } from "@/lib/gateway/model-router";
import { resolveEcomAssistantChatParams, resolveEcomVisionChatParams } from "@/lib/gateway/ecom-storyboard-chat-models";
import {
  GatewayV1ChatError,
  runGatewayV1ChatCompletions,
  runGatewayV1ChatCompletionsStream,
} from "@/lib/gateway/gateway-v1-chat-service";
import { parseOpenAiUsage } from "@/lib/gateway/proxy-common";
import {
  gatewayV1ClientMeta,
  gatewayV1CreateTask,
  gatewayV1Image2ImageAsync,
  gatewayV1ImageOutPainting,
  gatewayV1ImageParsing,
  gatewayV1QwenImageEdit,
} from "@/lib/gateway/gateway-v1-http-client";
import {
  GatewayV1VolcengineImageError,
  runGatewayV1VolcengineImageGenerations,
} from "@/lib/gateway/gateway-v1-volcengine-image-service";
import {
  GatewayV1AsrError,
  runGatewayV1AsrTranscribe,
} from "@/lib/gateway/gateway-v1-asr-service";
import {
  GatewayV1EcomAsyncJobError,
  prepareGatewayV1EcomAsyncJobLog,
  runGatewayV1EcomAsyncJobCreateTask,
  submitGatewayV1EcomAsyncJobWithLog,
  type GatewayV1EcomCreateTaskBody,
  type PreparedGatewayV1EcomAsyncJob,
} from "@/lib/gateway/gateway-v1-ecom-async-job-service";
import type { QwenImageEditParams } from "@/lib/gateway/qwen-image-edit-proxy";
import type { VolcengineImageGenerationsParams } from "@/lib/gateway/volcengine-image-generations-proxy";
import {
  AITRYON_PARSING_MODEL,
  dashscopeExtractTaskImageUrl,
  dashscopeExtractTaskVideoUrl,
  type DashscopeClothesType,
  type DashscopeParsingOutput,
  type DashscopeTaskOutput,
} from "@/lib/gateway/dashscope-client";
import { noteEcomGatewayLogId } from "@/lib/ecom/ecom-gateway-log-capture";
import { resolveEcomGatewayAuthForUser } from "@/lib/ecom/ecom-gateway-auth";
import {
  ecomPollBailianR2vInProcess,
  ecomPollDashscopeVideoInProcess,
  ecomPollKieInProcess,
  ecomPollMinimaxInProcess,
  ecomPollVolcengineInProcess,
} from "@/lib/gateway/gateway-v1-ecom-poll-service";
import type { CanvasChatMessage } from "@/lib/canvas/providers/types";

const CLIENT_SOURCE: GatewayClientSource = "E_COMMERCE";

function captureEcomLog<T extends { logId: string }>(value: T): T {
  noteEcomGatewayLogId(value.logId);
  return value;
}

async function requireEcomGatewayAuth(bookUserId: string) {
  const auth = await resolveEcomGatewayAuthForUser(bookUserId);
  if (!auth) {
    throw new GatewayRequiredError("请先在 Book 个人中心完成 Gateway 配置");
  }
  if (auth.credentials.length === 0) {
    throw new GatewayRequiredError("Gateway API Key 未绑定厂商凭证");
  }
  return auth;
}

/** 电商异步任务 · 进程内 createTask（避免 dev HTTP 自调用卡死） */
async function ecomGwCreateTaskInProcess(
  bookUserId: string,
  body: GatewayV1EcomCreateTaskBody,
  clientPage?: string,
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  try {
    const created = await runGatewayV1EcomAsyncJobCreateTask({
      auth,
      body,
      logMeta: gatewayV1ClientMeta("E_COMMERCE", { clientPage, bookUserId }),
    });
    return captureEcomLog({ taskId: created.taskId, logId: created.logId });
  } catch (e) {
    if (e instanceof GatewayV1EcomAsyncJobError) {
      throw new GatewayRequiredError(e.message);
    }
    throw e;
  }
}

/** 参考图预处理前先写 GatewayRequestLog，便于控制台立刻看到 RUNNING */
export async function ecomGwPrepareVideoJobLog(
  bookUserId: string,
  body: GatewayV1EcomCreateTaskBody,
  clientPage?: string,
): Promise<{ logId: string; prepared: PreparedGatewayV1EcomAsyncJob }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  try {
    const prepared = await prepareGatewayV1EcomAsyncJobLog({
      auth,
      body,
      logMeta: gatewayV1ClientMeta("E_COMMERCE", { clientPage, bookUserId }),
    });
    return captureEcomLog({ logId: prepared.logId, prepared });
  } catch (e) {
    if (e instanceof GatewayV1EcomAsyncJobError) {
      throw new GatewayRequiredError(e.message);
    }
    throw e;
  }
}

export async function ecomGwSubmitPreparedVideoJob(
  bookUserId: string,
  prepared: PreparedGatewayV1EcomAsyncJob,
  body: GatewayV1EcomCreateTaskBody,
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  try {
    const created = await submitGatewayV1EcomAsyncJobWithLog({
      auth,
      prepared,
      body,
    });
    return captureEcomLog({ taskId: created.taskId, logId: created.logId });
  } catch (e) {
    if (e instanceof GatewayV1EcomAsyncJobError) {
      throw new GatewayRequiredError(e.message);
    }
    throw e;
  }
}

export async function ecomGwCreateDashscopeJob(
  bookUserId: string,
  opts:
    | {
        kind: "wanx";
        model: string;
        prompt: string;
        negativePrompt?: string;
        n: number;
        size?: string;
        refImg?: string;
        refMode?: "repaint" | "refonly";
        refStrength?: number;
        clientPage?: string;
      }
    | {
        kind: "wan27-image";
        model: string;
        content: Array<{ text: string } | { image: string }>;
        size?: string;
        n?: number;
        contentOrder?: "text-first" | "images-first";
        bboxList?: number[][][];
        clientPage?: string;
      }
    | {
        kind: "kling-v3-image";
        model: string;
        content: Array<{ text: string } | { image: string }>;
        aspectRatio?: "16:9" | "9:16" | "1:1";
        resolution?: "1k" | "2k" | "4k";
        n?: number;
        clientPage?: string;
      }
    | {
        kind: "multimodal-image-sync";
        model: string;
        content: Array<{ text: string } | { image: string }>;
        parameters?: QwenImageEditParams;
        clientPage?: string;
      }
    | {
        kind: "video";
        model: string;
        body: Record<string, unknown>;
        clientPage?: string;
      },
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const credentialId = pickCredentialForKind(auth.credentials, "DASHSCOPE");
  if (!credentialId) {
    throw new GatewayRequiredError("Gateway Key 未绑定百炼 / DashScope（阿里云）凭证");
  }

  const model = opts.model.trim();
  routeGatewayModel(model);

  const body =
    opts.kind === "wanx"
      ? {
          model,
          dashscope: {
            jobKind: "wanx" as const,
            prompt: opts.prompt,
            negativePrompt: opts.negativePrompt,
            n: opts.n,
            size: opts.size,
            refImg: opts.refImg,
            refMode: opts.refMode,
            refStrength: opts.refStrength,
          },
        }
      : opts.kind === "wan27-image"
        ? {
            model,
            dashscope: {
              jobKind: "wan27-image" as const,
              content: opts.content,
              size: opts.size,
              n: opts.n,
              contentOrder: opts.contentOrder,
              bboxList: opts.bboxList,
            },
          }
        : opts.kind === "kling-v3-image"
          ? {
              model,
              dashscope: {
                jobKind: "kling-v3-image" as const,
                content: opts.content,
                aspectRatio: opts.aspectRatio,
                resolution: opts.resolution,
                n: opts.n,
              },
            }
          : opts.kind === "multimodal-image-sync"
            ? {
                model,
                dashscope: {
                  jobKind: "multimodal-image-sync" as const,
                  content: opts.content,
                  parameters: opts.parameters,
                },
              }
            : {
              model,
              dashscope: {
                jobKind: "video" as const,
                videoBody: opts.body,
              },
            };

  if (opts.kind === "video") {
    return ecomGwCreateTaskInProcess(bookUserId, body, opts.clientPage);
  }

  const created = await gatewayV1CreateTask({
    apiKeyId: auth.id,
    body,
    meta: gatewayV1ClientMeta("E_COMMERCE", { clientPage: opts.clientPage, bookUserId }),
  });
  return captureEcomLog({ taskId: created.taskId, logId: created.logId });
}

export function ecomExtractMediaUrl(output: DashscopeTaskOutput): string | null {
  const video = dashscopeExtractTaskVideoUrl(output as Record<string, unknown>);
  if (video) return video;
  const img = dashscopeExtractTaskImageUrl(output as Record<string, unknown>);
  return img ?? null;
}

export async function ecomGwPollDashscope(
  bookUserId: string,
  opts: { taskId: string; gatewayLogId: string },
): Promise<{ status: string; outputUrl?: string; failMessage?: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  return ecomPollDashscopeVideoInProcess(auth, opts);
}

/** 电商 · 非流式 Chat（进程内 Gateway，避免 dev 自调用 HTTP 中断；适合视频拉片等长推理） */
export async function ecomGwChatComplete(
  bookUserId: string,
  opts: {
    modelKey: string;
    messages: CanvasChatMessage[];
    params?: Record<string, unknown>;
    clientPage?: string;
    signal?: AbortSignal;
  },
): Promise<{ text: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const model = opts.modelKey.trim();
  const route = routeGatewayModel(model);
  const credentialId = pickCredentialForKind(auth.credentials, route.providerKind);
  if (!credentialId) {
    throw new GatewayRequiredError(
      `Gateway Key 未绑定 ${route.providerKind} 凭证`,
    );
  }

  const chatParams = { ...(opts.params ?? {}) };
  delete chatParams.model;

  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    stream: false,
    ...resolveEcomAssistantChatParams(model),
    ...resolveEcomVisionChatParams(model),
    ...chatParams,
  };

  try {
    const result = await runGatewayV1ChatCompletions({
      auth,
      body,
      signal: opts.signal,
      logMeta: gatewayV1ClientMeta("E_COMMERCE", {
        clientPage: opts.clientPage,
        bookUserId,
      }),
    });
    if (result.status >= 300) {
      throw new GatewayRequiredError(
        summarizeUpstreamFailMessage(result.text, result.status),
      );
    }
    let parsed: unknown = null;
    try {
      parsed = result.text ? JSON.parse(result.text) : null;
    } catch {
      parsed = null;
    }
    void parseOpenAiUsage(parsed);
    const choice = (parsed as { choices?: { message?: { content?: string } }[] })
      ?.choices?.[0];
    const text =
      typeof choice?.message?.content === "string"
        ? choice.message.content
        : result.text;
    return captureEcomLog({ text: text.trim(), logId: result.logId });
  } catch (e) {
    if (e instanceof GatewayV1ChatError) {
      throw new GatewayRequiredError(e.message);
    }
    throw e;
  }
}

/** 电商拆图拆视频 · Gateway ASR（进程内，避免 mall 自调用 HTTP 卡死无日志） */
export async function ecomGwAsrTranscribe(
  bookUserId: string,
  opts: { fileUrl: string; modelKey?: string; clientPage?: string },
): Promise<{ segments: Array<{ startMs: number; endMs: number; text: string }>; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  try {
    return captureEcomLog(await runGatewayV1AsrTranscribe({
      auth,
      fileUrl: opts.fileUrl,
      model: opts.modelKey,
      logMeta: gatewayV1ClientMeta("E_COMMERCE", {
        clientPage: opts.clientPage,
        bookUserId,
      }),
    }));
  } catch (e) {
    if (e instanceof GatewayV1AsrError) {
      throw new Error(e.message);
    }
    throw e;
  }
}

/** 电商故事版 · Gateway 流式 Chat（进程内，避免 dev HTTP 自调用卡死 + 漏收口） */
export async function ecomGwChatStream(
  bookUserId: string,
  opts: {
    modelKey: string;
    messages: CanvasChatMessage[];
    params?: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ logId: string; status: number; body: ReadableStream<Uint8Array> }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const model = opts.modelKey.trim();
  const route = routeGatewayModel(model);
  const credentialId = pickCredentialForKind(auth.credentials, route.providerKind);
  if (!credentialId) {
    throw new GatewayRequiredError(
      `Gateway Key 未绑定 ${route.providerKind} 凭证`,
    );
  }

  const body: Record<string, unknown> = {
    model,
    messages: opts.messages,
    stream: true,
    stream_options: { include_usage: true },
    ...resolveEcomAssistantChatParams(model),
    ...resolveEcomVisionChatParams(model),
    ...(opts.params ?? {}),
  };

  try {
    const result = await runGatewayV1ChatCompletionsStream({
      auth,
      body,
      logMeta: gatewayV1ClientMeta("E_COMMERCE", {
        clientPage: opts.clientPage,
        bookUserId,
      }),
    });
    return captureEcomLog({
      logId: result.logId,
      status: result.status,
      body: result.body,
    });
  } catch (e) {
    if (e instanceof GatewayV1ChatError) {
      throw new GatewayRequiredError(e.message);
    }
    throw e;
  }
}

export async function ecomGwCreateVolcengineVideoJob(
  bookUserId: string,
  opts: {
    model: string;
    body: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const route = routeGatewayModel(opts.model);
  if (route.providerKind !== "VOLCENGINE" || route.requestKind !== "VIDEO") {
    throw new GatewayRequiredError(`模型 ${opts.model} 非火山方舟视频`);
  }
  const credentialId = pickCredentialForKind(auth.credentials, "VOLCENGINE");
  if (!credentialId) {
    throw new GatewayRequiredError("Gateway Key 未绑定火山方舟凭证");
  }

  const model = opts.model.trim();
  return ecomGwCreateTaskInProcess(
    bookUserId,
    { model, input: opts.body },
    opts.clientPage,
  );
}

export async function ecomGwCreateMinimaxVideoJob(
  bookUserId: string,
  opts: {
    model: string;
    input: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const route = routeGatewayModel(opts.model);
  if (route.providerKind !== "MINIMAX" || route.requestKind !== "VIDEO") {
    throw new GatewayRequiredError(`模型 ${opts.model} 非 MiniMax H3 视频`);
  }
  const credentialId = pickCredentialForKind(auth.credentials, "MINIMAX");
  if (!credentialId) {
    throw new GatewayRequiredError("Gateway Key 未绑定 MiniMax 凭证");
  }

  const model = opts.model.trim();
  return ecomGwCreateTaskInProcess(
    bookUserId,
    { model, input: opts.input },
    opts.clientPage,
  );
}

export async function ecomGwPollMinimax(
  bookUserId: string,
  opts: { taskId: string; gatewayLogId: string },
): Promise<{ status: string; outputUrl?: string; failMessage?: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  return ecomPollMinimaxInProcess(auth, opts);
}

export async function ecomGwPollVolcengine(
  bookUserId: string,
  opts: { taskId: string; gatewayLogId: string },
): Promise<{ status: string; outputUrl?: string; failMessage?: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  return ecomPollVolcengineInProcess(auth, opts);
}

export async function ecomGwCreateKieJob(
  bookUserId: string,
  opts: {
    model: string;
    /** 用户选模键；上游 model 与登记键不同时必须传入（如 GPT Image 2.6 / Kling 4.x） */
    gatewayModelKey?: string;
    input: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const model = opts.model.trim();
  const gatewayModelKey = opts.gatewayModelKey?.trim() || model;
  const route = routeGatewayModel(gatewayModelKey);
  const credentialId = pickCredentialForKind(auth.credentials, "KIE");
  if (!credentialId) {
    throw new GatewayRequiredError("Gateway Key 未绑定 KIE 凭证");
  }
  if (route.providerKind !== "KIE") {
    throw new GatewayRequiredError(`模型 ${gatewayModelKey} 不是 KIE 任务`);
  }

  return ecomGwCreateTaskInProcess(
    bookUserId,
    { model, gatewayModelKey, input: opts.input, callBackUrl: null },
    opts.clientPage,
  );
}

export async function ecomGwPollKie(
  bookUserId: string,
  opts: { taskId: string; gatewayLogId: string },
): Promise<{ status: string; outputUrl?: string; failMessage?: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  return ecomPollKieInProcess(auth, opts);
}

export async function ecomGwCreateBailianR2vJob(
  bookUserId: string,
  opts: {
    model: string;
    prompt: string;
    referenceImageUrls: string[];
    resolution: "720P" | "1080P";
    ratio: string;
    duration: number;
    seedStr?: string;
    parameterExtras?: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ taskId: string; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const credentialId = pickCredentialForKind(auth.credentials, "BAILIAN");
  if (!credentialId) {
    throw new GatewayRequiredError("Gateway Key 未绑定百炼 / DashScope（阿里云）凭证");
  }

  const model = opts.model.trim();
  return ecomGwCreateTaskInProcess(
    bookUserId,
    {
      model,
      bailian: {
        prompt: opts.prompt,
        referenceImageUrls: opts.referenceImageUrls,
        resolution: opts.resolution,
        ratio: opts.ratio,
        duration: opts.duration,
        seedStr: opts.seedStr,
        parameterExtras: opts.parameterExtras,
      },
    },
    opts.clientPage,
  );
}

export async function ecomGwPollBailianR2v(
  bookUserId: string,
  opts: { taskId: string; gatewayLogId: string },
): Promise<{ status: string; outputUrl?: string; failMessage?: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  return ecomPollBailianR2vInProcess(auth, opts);
}

export async function ecomGwQwenImageEdit(
  bookUserId: string,
  opts: {
    model: string;
    content: Array<{ image?: string; text?: string }>;
    parameters?: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ imageUrls: string[]; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const model = opts.model.trim();
  routeGatewayModel(model);
  if (!pickCredentialForKind(auth.credentials, "BAILIAN")) {
    throw new GatewayRequiredError("Gateway Key 未绑定百炼 / DashScope 凭证");
  }
  return captureEcomLog(await gatewayV1QwenImageEdit({
    apiKeyId: auth.id,
    body: {
      model,
      content: opts.content,
      parameters: opts.parameters,
    },
    meta: gatewayV1ClientMeta("E_COMMERCE", {
      clientPage: opts.clientPage,
      bookUserId,
    }),
  }));
}

export async function ecomGwVolcengineImageEdit(
  bookUserId: string,
  opts: {
    model: string;
    prompt: string;
    image?: string | string[];
    parameters?: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{
  images: Array<{ url?: string; b64?: string }>;
  layers?: Array<{
    url: string;
    zIndex: number;
    bbox?: { normalized?: number[]; absolute?: number[] };
    name?: string;
    isBackground: boolean;
  }>;
  logId: string;
}> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const model = opts.model.trim();
  routeGatewayModel(model);
  if (!pickCredentialForKind(auth.credentials, "VOLCENGINE")) {
    throw new GatewayRequiredError("Gateway Key 未绑定火山方舟凭证");
  }
  try {
    return captureEcomLog(
      await runGatewayV1VolcengineImageGenerations({
        auth,
        body: {
          model,
          prompt: opts.prompt,
          image: opts.image,
          parameters: opts.parameters as VolcengineImageGenerationsParams | undefined,
        },
        logMeta: gatewayV1ClientMeta("E_COMMERCE", {
          clientPage: opts.clientPage,
          bookUserId,
        }),
      }),
    );
  } catch (e) {
    if (e instanceof GatewayV1VolcengineImageError) {
      throw new Error(e.message);
    }
    throw e;
  }
}

export async function ecomGwImageOutPainting(
  bookUserId: string,
  opts: {
    imageUrl: string;
    parameters?: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ imageUrls: string[]; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  routeGatewayModel("image-out-painting");
  if (!pickCredentialForKind(auth.credentials, "BAILIAN")) {
    throw new GatewayRequiredError("Gateway Key 未绑定百炼 / DashScope 凭证");
  }
  return captureEcomLog(await gatewayV1ImageOutPainting({
    apiKeyId: auth.id,
    body: {
      imageUrl: opts.imageUrl,
      parameters: opts.parameters,
    },
    meta: gatewayV1ClientMeta("E_COMMERCE", {
      clientPage: opts.clientPage,
      bookUserId,
    }),
  }));
}

export async function ecomGwImage2ImageAsync(
  bookUserId: string,
  opts: {
    model: string;
    input: Record<string, unknown>;
    parameters?: Record<string, unknown>;
    clientPage?: string;
  },
): Promise<{ imageUrls: string[]; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  const model = opts.model.trim();
  routeGatewayModel(model);
  if (!pickCredentialForKind(auth.credentials, "BAILIAN")) {
    throw new GatewayRequiredError("Gateway Key 未绑定百炼 / DashScope 凭证");
  }
  return captureEcomLog(await gatewayV1Image2ImageAsync({
    apiKeyId: auth.id,
    body: {
      model,
      input: opts.input,
      parameters: opts.parameters,
    },
    meta: gatewayV1ClientMeta("E_COMMERCE", {
      clientPage: opts.clientPage,
      bookUserId,
    }),
  }));
}

/** 电商 · 百炼 AI 试衣图片分割（同步，经 Gateway） */
export async function ecomGwImageParsing(
  bookUserId: string,
  opts: {
    imageUrl: string;
    clothesType?: DashscopeClothesType[];
    clientPage?: string;
  },
): Promise<{ output: DashscopeParsingOutput; logId: string }> {
  const auth = await requireEcomGatewayAuth(bookUserId);
  routeGatewayModel(AITRYON_PARSING_MODEL);
  if (!pickCredentialForKind(auth.credentials, "DASHSCOPE")) {
    throw new GatewayRequiredError("Gateway Key 未绑定 DashScope 凭证");
  }

  const clothesType = opts.clothesType?.length
    ? opts.clothesType
    : (["upper", "lower"] as DashscopeClothesType[]);

  const result = await gatewayV1ImageParsing({
    apiKeyId: auth.id,
    body: {
      imageUrl: opts.imageUrl,
      clothesType,
      model: AITRYON_PARSING_MODEL,
    },
    meta: gatewayV1ClientMeta("E_COMMERCE", {
      clientPage: opts.clientPage,
      bookUserId,
    }),
  });

  return captureEcomLog({
    output: result.output as DashscopeParsingOutput,
    logId: result.logId,
  });
}
