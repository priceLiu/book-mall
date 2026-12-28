/**
 * Canvas Provider 列表 · 由 Gateway 统一注册表驱动（模型运营中心）
 */
import type { CanvasModelRole, GatewayProviderKind } from "@prisma/client";

import type { CanvasProviderDto } from "./canvas-provider-service";
import { KIE_KNOWN_MODELS } from "./providers/kie";
import { DEEPSEEK_KNOWN_MODELS } from "./providers/deepseek-system";
import { MOONSHOT_KNOWN_MODELS } from "./providers/moonshot-system";
import { BAILIAN_CHAT_KNOWN_MODELS } from "@/lib/gateway/bailian-chat-models";
import { BAILIAN_IMAGE_KNOWN_MODELS } from "./providers/bailian-image";
import { BAILIAN_R2V_KNOWN_MODELS } from "./providers/bailian-r2v";
import { BAILIAN_DASHSCOPE_T2V_KNOWN_MODELS } from "./providers/bailian-dashscope-t2v";
import { STORY_TTS_GATEWAY_MODELS } from "./providers/story-tts";
import {
  VOLCENGINE_ALL_KNOWN_MODELS,
  VOLCENGINE_IMAGE_KNOWN_MODELS,
  VOLCENGINE_VIDEO_KNOWN_MODELS,
} from "@/lib/gateway/volcengine-chat-models";
import { listHunyuanKnownModels } from "./providers/hunyuan-3d";
import { TOPAZ_KNOWN_MODELS } from "./providers/topaz";
import { MINIMAX_VIDEO_KNOWN_MODELS_CANVAS } from "./providers/minimax-video";
import { MINIMAX_SPEECH_KNOWN_MODELS_CANVAS } from "./providers/minimax-speech";
import { getUserBillingPersona } from "@/lib/billing/billing-persona";
import { getGatewayLinkStatusForUser } from "@/lib/gateway/book-gateway-link";
import { isGatewayProviderBound } from "@/lib/gateway/gateway-credential-match";
import { listModelsForApp, type RegistryModelRow } from "@/lib/gateway/model-registry";
import {
  GATEWAY_BAILIAN_PROVIDER_ID,
  GATEWAY_DEEPSEEK_PROVIDER_ID,
  GATEWAY_HUNYUAN_PROVIDER_ID,
  GATEWAY_KIE_PROVIDER_ID,
  GATEWAY_MINIMAX_VIDEO_PROVIDER_ID,
  GATEWAY_MOONSHOT_PROVIDER_ID,
  GATEWAY_SBV1_VOLCENGINE_PROVIDER_ID,
  GATEWAY_TOPAZ_PROVIDER_ID,
  GATEWAY_VOLCENGINE_PROVIDER_ID,
} from "./canvas-gateway-providers";
import { PLATFORM_OFFERING_PROVIDER_ID } from "./platform-offering-providers";

/** 画布 · 仅走火山方舟，不在选模列表展示 KIE 同名档 */
/** KIE 壳 · 画布统一走火山方舟 Doubao Seedream */
const CANVAS_HIDDEN_IMAGE_MODEL_KEYS = new Set([
  "seedream-5-lite",
  "seedream-4.5",
]);

function sortCanvasModelsByDisplayName<
  T extends { displayName?: string; modelKey: string },
>(models: T[]): T[] {
  return [...models].sort((a, b) => {
    const left = (a.displayName || a.modelKey)
      .replace(/\(kie\)/gi, "")
      .replace(/[-_./]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const right = (b.displayName || b.modelKey)
      .replace(/\(kie\)/gi, "")
      .replace(/[-_./]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const byName = left.localeCompare(right, "zh-CN", {
      numeric: true,
      sensitivity: "base",
    });
    if (byName !== 0) return byName;
    return a.modelKey.localeCompare(b.modelKey, "en", { numeric: true });
  });
}

export function stripCanvasSupersededImageModels(
  providers: CanvasProviderDto[],
): CanvasProviderDto[] {
  return providers.map((p) => ({
    ...p,
    models: p.models.filter(
      (m) => !CANVAS_HIDDEN_IMAGE_MODEL_KEYS.has(m.modelKey),
    ),
  }));
}

type KnownMeta = {
  modelKey: string;
  displayName: string;
  role: CanvasModelRole;
  description?: string | null;
  paramsSchema?: CanvasProviderDto["models"][0]["paramsSchema"];
  defaultParams?: Record<string, unknown> | null;
};

const KNOWN: KnownMeta[] = [
  ...KIE_KNOWN_MODELS,
  ...DEEPSEEK_KNOWN_MODELS,
  ...MOONSHOT_KNOWN_MODELS,
  ...BAILIAN_CHAT_KNOWN_MODELS,
  ...BAILIAN_IMAGE_KNOWN_MODELS,
  ...BAILIAN_R2V_KNOWN_MODELS,
  ...BAILIAN_DASHSCOPE_T2V_KNOWN_MODELS,
  ...STORY_TTS_GATEWAY_MODELS,
  ...VOLCENGINE_ALL_KNOWN_MODELS,
  ...VOLCENGINE_VIDEO_KNOWN_MODELS,
  ...listHunyuanKnownModels(),
  ...TOPAZ_KNOWN_MODELS,
  ...MINIMAX_VIDEO_KNOWN_MODELS_CANVAS.map((m) => ({
    modelKey: m.modelKey,
    displayName: m.displayName,
    role: m.role,
    description: m.description ?? null,
    paramsSchema: m.paramsSchema ?? null,
    defaultParams: m.defaultParams ?? null,
  })),
  ...MINIMAX_SPEECH_KNOWN_MODELS_CANVAS.map((m) => ({
    modelKey: m.modelKey,
    displayName: m.displayName,
    role: m.role,
    description: m.description ?? null,
    paramsSchema: m.paramsSchema ?? null,
    defaultParams: m.defaultParams ?? null,
  })),
];

const KNOWN_BY_KEY = new Map(KNOWN.map((m) => [m.modelKey, m]));

const PROVIDER_KIND_TO_ID: Partial<Record<GatewayProviderKind, string>> = {
  KIE: GATEWAY_KIE_PROVIDER_ID,
  DEEPSEEK: GATEWAY_DEEPSEEK_PROVIDER_ID,
  MOONSHOT: GATEWAY_MOONSHOT_PROVIDER_ID,
  BAILIAN: GATEWAY_BAILIAN_PROVIDER_ID,
  /** 万相 / 千问图像等与百炼共用 DashScope Key，画布统一归「百炼」分组 */
  DASHSCOPE: GATEWAY_BAILIAN_PROVIDER_ID,
  VOLCENGINE: GATEWAY_VOLCENGINE_PROVIDER_ID,
  HUNYUAN: GATEWAY_HUNYUAN_PROVIDER_ID,
  TOPAZ: GATEWAY_TOPAZ_PROVIDER_ID,
  MINIMAX: GATEWAY_MINIMAX_VIDEO_PROVIDER_ID,
};

const PROVIDER_ALIAS: Partial<Record<string, string>> = {
  [GATEWAY_KIE_PROVIDER_ID]: "Gateway · 第三方",
  [GATEWAY_DEEPSEEK_PROVIDER_ID]: "Gateway · DeepSeek",
  [GATEWAY_MOONSHOT_PROVIDER_ID]: "Gateway · Moonshot",
  [GATEWAY_BAILIAN_PROVIDER_ID]: "Gateway · 百炼",
  [GATEWAY_VOLCENGINE_PROVIDER_ID]: "Gateway · 火山方舟",
  [GATEWAY_SBV1_VOLCENGINE_PROVIDER_ID]: "Gateway · 火山方舟 · 分镜视频1.0",
  [GATEWAY_HUNYUAN_PROVIDER_ID]: "Gateway · 混元 3D",
  [GATEWAY_TOPAZ_PROVIDER_ID]: "Gateway · Topaz",
  [GATEWAY_MINIMAX_VIDEO_PROVIDER_ID]: "Gateway · MiniMax H3 视频",
  [PLATFORM_OFFERING_PROVIDER_ID]: "平台模型",
};

function metaForRow(row: RegistryModelRow): KnownMeta {
  const hit = KNOWN_BY_KEY.get(row.modelKey);
  if (hit) return hit;
  return {
    modelKey: row.modelKey,
    displayName: row.displayName,
    role: row.role,
    description: row.description || null,
    paramsSchema: null,
    defaultParams: null,
  };
}

function rowToModelDto(
  providerId: string,
  row: RegistryModelRow,
  idx: number,
): CanvasProviderDto["models"][0] {
  const meta = metaForRow(row);
  return {
    id: `${providerId}::${row.modelKey}`,
    modelKey: row.modelKey,
    displayName:
      meta.displayName && meta.displayName !== row.modelKey
        ? meta.displayName
        : row.displayName || meta.displayName,
    role: meta.role,
    description: meta.description ?? row.description ?? null,
    paramsSchema: meta.paramsSchema ?? null,
    defaultParams: meta.defaultParams ?? null,
    enabled: true,
    sortOrder: row.sortOrder ?? idx,
  };
}

/** sbv1 火山 Seedance · 须走 gateway:sbv1-volcengine（凭证分池） */
const SBV1_VOLCENGINE_VIDEO_MODEL_KEYS = new Set([
  "doubao-seedance-2.0",
  "doubao-seedance-1.5-pro",
]);

function providerIdForRow(row: RegistryModelRow, sceneKey?: string): string {
  const isSbv1VolcVideo =
    row.providerKind === "VOLCENGINE" &&
    row.role === "VIDEO" &&
    (sceneKey === "sbv1-video" || SBV1_VOLCENGINE_VIDEO_MODEL_KEYS.has(row.modelKey));

  if (isSbv1VolcVideo) return GATEWAY_SBV1_VOLCENGINE_PROVIDER_ID;

  const gatewayId = PROVIDER_KIND_TO_ID[row.providerKind];
  if (gatewayId) return gatewayId;

  if (row.platformOffering) return PLATFORM_OFFERING_PROVIDER_ID;
  return `gateway:${row.providerKind.toLowerCase()}`;
}

function buildProviderShell(providerId: string, now: string): Omit<CanvasProviderDto, "models"> {
  return {
    id: providerId,
    alias: PROVIDER_ALIAS[providerId] ?? providerId,
    kind: "OPENAI_COMPAT",
    baseUrl: null,
    apiKeyMasked: providerId === PLATFORM_OFFERING_PROVIDER_ID ? "platform" : "gateway",
    active: true,
    lastTestedAt: null,
    lastTestStatus: providerId === PLATFORM_OFFERING_PROVIDER_ID ? "platform" : "gateway",
    createdAt: now,
    updatedAt: now,
  };
}

export type BuildCanvasRegistryProvidersOpts = {
  sceneKey?: string | null;
  role?: CanvasModelRole;
};

function knownBailianImageToModelDto(
  providerId: string,
  meta: (typeof BAILIAN_IMAGE_KNOWN_MODELS)[number],
  sortOrder: number,
): CanvasProviderDto["models"][0] {
  return {
    id: `${providerId}::${meta.modelKey}`,
    modelKey: meta.modelKey,
    displayName: meta.displayName,
    role: meta.role,
    description: meta.description ?? null,
    paramsSchema: meta.paramsSchema ?? null,
    defaultParams: meta.defaultParams ?? null,
    enabled: true,
    sortOrder,
  };
}

/** 注册表 / 平台上架漏项时，兜底百炼图像清单（含 qwen-image-3.0-pro）。 */
export function mergeKnownBailianImageModelsForCanvas(
  providers: CanvasProviderDto[],
  opts: { role?: CanvasModelRole },
): CanvasProviderDto[] {
  if (opts.role && opts.role !== "IMAGE") return providers;

  const presentKeys = new Set<string>();
  for (const p of providers) {
    for (const m of p.models) presentKeys.add(m.modelKey);
  }

  const missing = BAILIAN_IMAGE_KNOWN_MODELS.filter(
    (m) => m.role === "IMAGE" && !presentKeys.has(m.modelKey),
  );
  if (missing.length === 0) return providers;

  const now = new Date().toISOString();
  const out = providers.map((p) =>
    p.id === GATEWAY_BAILIAN_PROVIDER_ID
      ? { ...p, models: [...p.models] }
      : p,
  );
  let bailian = out.find((p) => p.id === GATEWAY_BAILIAN_PROVIDER_ID);
  if (!bailian) {
    bailian = {
      ...buildProviderShell(GATEWAY_BAILIAN_PROVIDER_ID, now),
      models: [],
    };
    out.push(bailian);
  }

  const baseSort = bailian.models.length;
  for (let i = 0; i < missing.length; i++) {
    bailian.models.push(
      knownBailianImageToModelDto(
        GATEWAY_BAILIAN_PROVIDER_ID,
        missing[i]!,
        baseSort + i,
      ),
    );
  }
  bailian.models = sortCanvasModelsByDisplayName(bailian.models);
  return out;
}

function knownVolcengineImageToModelDto(
  providerId: string,
  meta: (typeof VOLCENGINE_IMAGE_KNOWN_MODELS)[number],
  sortOrder: number,
): CanvasProviderDto["models"][0] {
  return {
    id: `${providerId}::${meta.modelKey}`,
    modelKey: meta.modelKey,
    displayName: meta.displayName,
    role: meta.role,
    description: meta.description ?? null,
    paramsSchema: meta.paramsSchema ?? null,
    defaultParams: meta.defaultParams ?? null,
    enabled: true,
    sortOrder,
  };
}

/** 画布 · 火山 Seedream 固定归在 gateway:volcengine（勿散落在平台/KIE）。 */
export function mergeKnownVolcengineImageModelsForCanvas(
  providers: CanvasProviderDto[],
  opts: { role?: CanvasModelRole },
): CanvasProviderDto[] {
  if (opts.role && opts.role !== "IMAGE") return providers;

  const volcImageKeys = new Set(
    VOLCENGINE_IMAGE_KNOWN_MODELS.filter((m) => m.role === "IMAGE").map(
      (m) => m.modelKey,
    ),
  );

  const now = new Date().toISOString();
  const out = providers.map((p) => {
    if (p.id === GATEWAY_VOLCENGINE_PROVIDER_ID) {
      return { ...p, models: [...p.models] };
    }
    return {
      ...p,
      models: p.models.filter((m) => !volcImageKeys.has(m.modelKey)),
    };
  });

  let volc = out.find((p) => p.id === GATEWAY_VOLCENGINE_PROVIDER_ID);
  if (!volc) {
    volc = {
      ...buildProviderShell(GATEWAY_VOLCENGINE_PROVIDER_ID, now),
      models: [],
    };
    out.push(volc);
  }

  const existing = new Set(volc.models.map((m) => m.modelKey));
  let sort = Math.max(380, ...volc.models.map((m) => m.sortOrder), 0);
  for (const meta of VOLCENGINE_IMAGE_KNOWN_MODELS) {
    if (meta.role !== "IMAGE" || existing.has(meta.modelKey)) continue;
    sort += 1;
    volc.models.push(
      knownVolcengineImageToModelDto(GATEWAY_VOLCENGINE_PROVIDER_ID, meta, sort),
    );
    existing.add(meta.modelKey);
  }
  volc.models = sortCanvasModelsByDisplayName(volc.models);
  return out;
}

function knownMinimaxSpeechToModelDto(
  providerId: string,
  meta: (typeof MINIMAX_SPEECH_KNOWN_MODELS_CANVAS)[number],
  sortOrder: number,
): CanvasProviderDto["models"][0] {
  return {
    id: `${providerId}::${meta.modelKey}`,
    modelKey: meta.modelKey,
    displayName: meta.displayName,
    role: meta.role,
    description: meta.description ?? null,
    paramsSchema: meta.paramsSchema ?? null,
    defaultParams: meta.defaultParams ?? null,
    enabled: true,
    sortOrder,
  };
}

/** 注册表漏项时兜底 MiniMax Speech（Canvas 音频节点 / AI 空间同款） */
export function mergeKnownMinimaxSpeechModelsForCanvas(
  providers: CanvasProviderDto[],
  opts: { role?: CanvasModelRole },
): CanvasProviderDto[] {
  const role = opts.role as string | undefined;
  if (role && role !== "TTS" && role !== "LLM") return providers;

  const presentKeys = new Set<string>();
  for (const p of providers) {
    for (const m of p.models) presentKeys.add(m.modelKey);
  }

  const missing = MINIMAX_SPEECH_KNOWN_MODELS_CANVAS.filter(
    (m) => !presentKeys.has(m.modelKey),
  );
  if (missing.length === 0) return providers;

  const now = new Date().toISOString();
  const out = providers.map((p) =>
    p.id === GATEWAY_MINIMAX_VIDEO_PROVIDER_ID
      ? { ...p, models: [...p.models] }
      : p,
  );
  let minimax = out.find((p) => p.id === GATEWAY_MINIMAX_VIDEO_PROVIDER_ID);
  if (!minimax) {
    minimax = {
      ...buildProviderShell(GATEWAY_MINIMAX_VIDEO_PROVIDER_ID, now),
      models: [],
    };
    out.push(minimax);
  }

  const baseSort = minimax.models.length;
  for (let i = 0; i < missing.length; i++) {
    minimax.models.push(
      knownMinimaxSpeechToModelDto(
        GATEWAY_MINIMAX_VIDEO_PROVIDER_ID,
        missing[i]!,
        baseSort + i,
      ),
    );
  }
  minimax.models = sortCanvasModelsByDisplayName(minimax.models);
  return out;
}

/** 由统一注册表构建 Canvas 虚拟 Provider 列表。 */
export async function buildCanvasProvidersFromRegistry(
  userId: string,
  opts?: BuildCanvasRegistryProvidersOpts,
): Promise<CanvasProviderDto[]> {
  const persona = await getUserBillingPersona(userId);
  const link = await getGatewayLinkStatusForUser(userId);
  const boundKinds = link.boundKinds ?? [];

  const rows = await listModelsForApp({
    appTag: "canvas",
    role: opts?.role,
    sceneKey: opts?.sceneKey,
    persona: persona === "PLATFORM_CREDIT" ? "PLATFORM_CREDIT" : "BYOK",
    boundKinds,
  });

  const now = new Date().toISOString();
  const byProvider = new Map<string, CanvasProviderDto>();

  rows.forEach((row, idx) => {
    const providerId = providerIdForRow(row, opts?.sceneKey ?? undefined);
    let provider = byProvider.get(providerId);
    if (!provider) {
      provider = { ...buildProviderShell(providerId, now), models: [] };
      byProvider.set(providerId, provider);
    }
    provider.models.push(rowToModelDto(providerId, row, idx));
  });

  for (const p of byProvider.values()) {
    p.models = sortCanvasModelsByDisplayName(p.models);
  }

  let providers = [...byProvider.values()];

  const canUseDashscopeImage =
    persona === "PLATFORM_CREDIT" ||
    isGatewayProviderBound(boundKinds, "DASHSCOPE") ||
    isGatewayProviderBound(boundKinds, "BAILIAN");

  if (canUseDashscopeImage) {
    providers = mergeKnownBailianImageModelsForCanvas(providers, {
      role: opts?.role,
    });
  }

  const canUseMinimaxTts =
    persona === "PLATFORM_CREDIT" ||
    isGatewayProviderBound(boundKinds, "MINIMAX");

  if (canUseMinimaxTts) {
    providers = mergeKnownMinimaxSpeechModelsForCanvas(providers, {
      role: opts?.role,
    });
  }

  // 画布选模：Seedream 5.x 统一走火山方舟；兜底列入 lite/pro/5.5（与是否已绑 VOLCENGINE 无关，调用时仍按凭证校验）
  providers = mergeKnownVolcengineImageModelsForCanvas(providers, {
    role: opts?.role,
  });

  providers = stripCanvasSupersededImageModels(providers);

  return providers;
}
