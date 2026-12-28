/**
 * 火山方舟（豆包）· OpenAI 兼容 Chat 与视频模型目录。
 * 上游 model 字段见 resolveVolcengineModelKey。
 */

import type { CanvasGatewayListedModel } from "@/lib/canvas/providers/types";
import type { CanvasParamSchema } from "@/lib/canvas/providers/types";

const LLM_TEMP_SCHEMA = [
  {
    key: "temperature",
    label: "temperature",
    type: "number" as const,
    min: 0,
    max: 2,
    step: 0.1,
    defaultValue: 0.7,
  },
  {
    key: "max_tokens",
    label: "max_tokens",
    type: "number" as const,
    min: 256,
    max: 32000,
    step: 128,
    defaultValue: 8000,
  },
] as const;

/** 控制台展示名 / 别名 → 方舟 API model */
export const VOLCENGINE_MODEL_UPSTREAM: Record<string, string> = {
  "doubao-seed-2.0-lite": "doubao-seed-2-0-lite-260215",
  "Doubao-Seed-2.0-lite": "doubao-seed-2-0-lite-260215",
  "doubao-seed-2.0-mini": "doubao-seed-2-0-mini-260215",
  "Doubao-Seed-2.0-mini": "doubao-seed-2-0-mini-260215",
  /** 多模态视觉理解 · 上游 doubao-seed-2-1-pro（须在方舟控制台开通） */
  "doubao-seed-2.1-pro": "doubao-seed-2-1-pro-260628",
  "Doubao-Seed-2.1-pro": "doubao-seed-2-1-pro-260628",
  "doubao-seed-2.0": "doubao-seed-2-1-pro-260628",
  "Doubao-Seed-2.0": "doubao-seed-2-1-pro-260628",
  /** 须在方舟控制台开通对应模型；未开通时返回 ModelNotOpen */
  "doubao-lite-32k": "doubao-1-5-lite-32k-250115",
  "Doubao-lite-32k": "doubao-1-5-lite-32k-250115",
  "doubao-seedance-1.5-pro": "doubao-seedance-1-5-pro-251215",
  "Doubao-Seedance-1.5-pro": "doubao-seedance-1-5-pro-251215",
  "doubao-seedance-2.0": "doubao-seedance-2-0-260128",
  "Doubao-Seedance-2.0": "doubao-seedance-2-0-260128",
  /** Seedream 5.0 Lite / 4.5 已于 2026-11-24 关停，官方替换为 5.0 Pro */
  "doubao-seedream-5-0-lite": "doubao-seedream-5-0-pro-260628",
  "Doubao-Seedream-5.0-lite": "doubao-seedream-5-0-pro-260628",
  "doubao-seedream-5-0-260128": "doubao-seedream-5-0-pro-260628",
  "doubao-seedream-5-0-lite-260128": "doubao-seedream-5-0-pro-260628",
  "doubao-seedream-5-0-pro": "doubao-seedream-5-0-pro-260628",
  "Doubao-Seedream-5.0-pro": "doubao-seedream-5-0-pro-260628",
  /** Seedream 5.5 · 文生图/图生图/图层拆分/RGBA（须在方舟控制台开通） */
  "doubao-seedream-5-5": "doubao-seedream-5-5-261028",
  "Doubao-Seedream-5.5": "doubao-seedream-5-5-261028",
  "doubao-seedream-4-5": "doubao-seedream-5-0-pro-260628",
  "Doubao-Seedream-4.5": "doubao-seedream-5-0-pro-260628",
  "doubao-seedream-4-5-251128": "doubao-seedream-5-0-pro-260628",
};

export const VOLCENGINE_SEEDREAM_55_GATEWAY_KEY = "doubao-seedream-5-5";
export const VOLCENGINE_SEEDREAM_55_UPSTREAM = "doubao-seedream-5-5-261028";

export const VOLCENGINE_CHAT_KNOWN_MODELS: CanvasGatewayListedModel[] = [
  {
    modelKey: "doubao-seed-2.1-pro",
    displayName: "Doubao Seed 2.1 Pro Vision",
    role: "LLM",
    description:
      "火山方舟 · 多模态图片/视频理解 · 反推提示词（上游 doubao-seed-2-1-pro-260628）",
    paramsSchema: [...LLM_TEMP_SCHEMA],
    defaultParams: { temperature: 0.7, max_tokens: 8000 },
  },
  {
    modelKey: "doubao-seed-2.0",
    displayName: "Doubao Seed 2.0 Pro Vision",
    role: "LLM",
    description:
      "火山方舟 · 兼容别名 · 同上游 doubao-seed-2-1-pro-260628（请优先选 2.1 Pro）",
    paramsSchema: [...LLM_TEMP_SCHEMA],
    defaultParams: { temperature: 0.7, max_tokens: 8000 },
  },
  {
    modelKey: "doubao-seed-2.0-lite",
    displayName: "Doubao-Seed-2.0-lite",
    role: "LLM",
    description: "火山方舟 · 均衡性价比 · 256k 上下文",
    paramsSchema: [...LLM_TEMP_SCHEMA],
    defaultParams: { temperature: 0.7, max_tokens: 8000 },
  },
  {
    modelKey: "doubao-seed-2.0-mini",
    displayName: "Doubao-Seed-2.0-mini",
    role: "LLM",
    description: "火山方舟 · 轻量快速",
    paramsSchema: [...LLM_TEMP_SCHEMA],
    defaultParams: { temperature: 0.7, max_tokens: 8000 },
  },
  {
    modelKey: "doubao-lite-32k",
    displayName: "Doubao-lite-32k",
    role: "LLM",
    description: "火山方舟 · 32k 轻量（上游 doubao-1-5-lite-32k-250115，须在控制台开通）",
    paramsSchema: [...LLM_TEMP_SCHEMA],
    defaultParams: { temperature: 0.7, max_tokens: 4000 },
  },
];

const VIDEO_PARAM_SCHEMA = [
  {
    key: "resolution",
    label: "分辨率",
    type: "select" as const,
    options: [
      { value: "720p", label: "720p" },
      { value: "1080p", label: "1080p" },
    ],
    defaultValue: "1080p",
  },
  {
    key: "duration",
    label: "时长（秒）",
    type: "number" as const,
    min: 4,
    max: 15,
    step: 1,
    defaultValue: 15,
  },
  {
    key: "generate_audio",
    label: "生成音频",
    type: "boolean" as const,
    defaultValue: true,
  },
  {
    key: "watermark",
    label: "水印",
    type: "boolean" as const,
    defaultValue: false,
  },
] satisfies CanvasParamSchema;

export const VOLCENGINE_VIDEO_KNOWN_MODELS: CanvasGatewayListedModel[] = [
  {
    modelKey: "doubao-seedance-2.0",
    displayName: "Seedance 2.0 Real Person",
    role: "VIDEO",
    description:
      "火山方舟 · 图/文/音视频参考 · 真人人像须录入人像库并通过审核（asset://）",
    paramsSchema: [...VIDEO_PARAM_SCHEMA],
    defaultParams: {
      resolution: "720p",
      duration: 15,
      generate_audio: true,
      watermark: false,
    },
  },
  {
    modelKey: "doubao-seedance-1.5-pro",
    displayName: "Seedance 1.5 Pro Real Person",
    role: "VIDEO",
    description:
      "火山方舟 · 首尾帧/有声 · 真人人像库 asset://（须审核通过）",
    paramsSchema: [...VIDEO_PARAM_SCHEMA],
    defaultParams: {
      resolution: "1080p",
      duration: 15,
      generate_audio: true,
      watermark: false,
    },
  },
];

/** 火山方舟 · 图像生成（Seedream） */
export const VOLCENGINE_IMAGE_KNOWN_MODELS: CanvasGatewayListedModel[] = [
  {
    modelKey: "doubao-seedream-4-5",
    displayName: "Doubao Seedream 4.5",
    role: "IMAGE",
    description:
      "火山方舟 · Seedream 4.5 已下线，请求改走官方替换型号 5.0 Pro（doubao-seedream-5-0-pro-260628）",
    paramsSchema: [],
    defaultParams: {},
  },
  {
    modelKey: "doubao-seedream-5-0-lite",
    displayName: "Doubao Seedream 5.0 Lite",
    role: "IMAGE",
    description:
      "火山方舟 · Seedream 5.0 Lite 已下线，请求改走官方替换型号 5.0 Pro（doubao-seedream-5-0-pro-260628）",
    paramsSchema: [],
    defaultParams: {},
  },
  {
    modelKey: "doubao-seedream-5-0-pro",
    displayName: "Doubao Seedream 5.0 Pro",
    role: "IMAGE",
    description:
      "火山方舟 · 旗舰文生图/图生图/交互编辑（可框选或纯提示词换背景，上游 doubao-seedream-5-0-pro-260628）",
    paramsSchema: [],
    defaultParams: {},
  },
  {
    modelKey: VOLCENGINE_SEEDREAM_55_GATEWAY_KEY,
    displayName: "Doubao Seedream 5.5",
    role: "IMAGE",
    description:
      "火山方舟 · 文生图/图生图/交互编辑/图层拆分/RGBA（上游 doubao-seedream-5-5-261028）",
    paramsSchema: [],
    defaultParams: {},
  },
];

export const VOLCENGINE_ALL_KNOWN_MODELS: CanvasGatewayListedModel[] = [
  ...VOLCENGINE_CHAT_KNOWN_MODELS,
  ...VOLCENGINE_VIDEO_KNOWN_MODELS,
  ...VOLCENGINE_IMAGE_KNOWN_MODELS,
];

export function resolveVolcengineModelKey(modelKey: string): string {
  const raw = modelKey.trim();
  const lower = raw.toLowerCase();
  return (
    VOLCENGINE_MODEL_UPSTREAM[raw] ??
    VOLCENGINE_MODEL_UPSTREAM[lower] ??
    raw
  );
}

/** Canvas / 电商 · 火山方舟 Seedream 5.0 文生图/图生图 */
export function isVolcengineSeedream55ModelKey(modelKey: string): boolean {
  const m = modelKey.trim().toLowerCase();
  return (
    m === VOLCENGINE_SEEDREAM_55_GATEWAY_KEY ||
    m === VOLCENGINE_SEEDREAM_55_UPSTREAM ||
    m.includes("doubao-seedream-5-5")
  );
}

export function isVolcengineSeedreamImageModelKey(modelKey: string): boolean {
  const m = modelKey.trim().toLowerCase();
  if (isVolcengineSeedream55ModelKey(m)) return true;
  return (
    m === "doubao-seedream-5-0-lite" ||
    m === "doubao-seedream-5-0-260128" ||
    m === "doubao-seedream-5-0-pro" ||
    m === "doubao-seedream-5-0-pro-260628" ||
    m === "doubao-seedream-4-5" ||
    m === "doubao-seedream-4-5-251128" ||
    (m.includes("doubao-seedream-5") &&
      (m.includes("lite") || m.includes("pro"))) ||
    (m.includes("doubao-seedream-4") && m.includes("5"))
  );
}

/** 火山方舟 Seedream 同步 /images/generations 入参 */
export function buildVolcengineSeedreamImageCall(args: {
  prompt: string;
  imageUrls?: string[];
  params?: Record<string, unknown>;
}): {
  prompt: string;
  image?: string | string[];
  parameters: { size: string; n: number; watermark: false };
} {
  const params = args.params ?? {};
  const resolution = typeof params.resolution === "string" ? params.resolution.trim() : "";
  const sizeFromParams = typeof params.size === "string" ? params.size.trim() : "";
  const size =
    sizeFromParams ||
    (resolution === "1K" || resolution === "2K" || resolution === "4K"
      ? resolution
      : "2K");
  const n = Math.min(4, Math.max(1, Number(params.n ?? 1) || 1));
  const urls = (args.imageUrls ?? []).filter(
    (u) => typeof u === "string" && /^https?:\/\//.test(u.trim()),
  );
  const image: string | string[] | undefined =
    urls.length > 1 ? urls : urls[0];
  return {
    prompt: args.prompt,
    ...(image ? { image } : {}),
    parameters: { size, n, watermark: false },
  };
}

export const VOLCENGINE_CHAT_MODEL_KEYS = new Set(
  VOLCENGINE_CHAT_KNOWN_MODELS.map((m) => m.modelKey.toLowerCase()),
);

export const VOLCENGINE_VIDEO_MODEL_KEYS = new Set(
  VOLCENGINE_VIDEO_KNOWN_MODELS.map((m) => m.modelKey.toLowerCase()),
);
