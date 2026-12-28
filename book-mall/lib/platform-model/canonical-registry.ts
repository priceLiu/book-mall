import type {
  CanvasModelRole,
  GatewayProviderKind,
  GatewayRequestKind,
  ModelMediaKind,
} from "@prisma/client";

export type CanonicalRouteDef = {
  vendor: string;
  modelKey: string;
  providerKind: GatewayProviderKind;
};

export type CanonicalModelDef = {
  canonicalModelKey: string;
  displayName: string;
  description?: string;
  mediaKind: ModelMediaKind;
  role: CanvasModelRole;
  requestKind: GatewayRequestKind;
  /** 适用应用 tag：canvas / story / tool / ecom / prompt-optimizer */
  appTags: string[];
  sortOrder: number;
  routes: CanonicalRouteDef[];
  /** 主 vendor（ModelCatalog.vendor 展示用） */
  primaryVendor: string;
  billingKind?: "PER_IMAGE" | "PER_SECOND" | "PER_1K_TOKENS" | "PER_CALL";
  unitLabel?: string;
};

export const PLATFORM_MEDIA_KIND_LABEL: Record<ModelMediaKind, string> = {
  TEXT_TO_IMAGE: "文生图",
  IMAGE_TO_VIDEO: "图生视频",
  VIDEO_TO_VIDEO: "视频生视频",
  TEXT_LLM: "纯文本",
};

const ALL_APPS = ["canvas", "story", "tool", "ecom", "prompt-optimizer", "quick-replica"] as const;
const CHAT_APPS = ["canvas", "story", "tool", "ecom", "prompt-optimizer", "quick-replica"] as const;
const VISUAL_APPS = ["canvas", "story", "tool", "ecom", "quick-replica"] as const;

function dedupeRoutes(list: CanonicalRouteDef[]): CanonicalRouteDef[] {
  const seen = new Set<string>();
  const out: CanonicalRouteDef[] = [];
  for (const r of list) {
    const k = `${r.vendor}:${r.modelKey}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

function dedupeCanonicals(list: CanonicalModelDef[]): CanonicalModelDef[] {
  const seen = new Set<string>();
  const out: CanonicalModelDef[] = [];
  for (const def of list) {
    if (seen.has(def.canonicalModelKey)) continue;
    seen.add(def.canonicalModelKey);
    out.push(def);
  }
  return out;
}

import { LEGACY_INVOKE_MODEL_REGISTRY } from "@/lib/platform-model/legacy-invoke-registry";

/** Gateway 统一 canonical 注册表（seed + 自动上架数据源）。 */
const CORE_GATEWAY_CANONICAL_REGISTRY: CanonicalModelDef[] = [
  {
    canonicalModelKey: "deepseek-chat",
    displayName: "DeepSeek Chat Flash",
    description: "对话 / 助手 / 文案",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 10,
    primaryVendor: "deepseek",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "deepseek", modelKey: "deepseek-v4-flash", providerKind: "DEEPSEEK" },
      { vendor: "deepseek", modelKey: "deepseek-v4-pro", providerKind: "DEEPSEEK" },
      { vendor: "deepseek", modelKey: "deepseek-chat", providerKind: "DEEPSEEK" },
    ]),
  },
  {
    canonicalModelKey: "kimi-k3",
    displayName: "Kimi K3",
    description: "旗舰 · 1M 上下文 · 剧本 / 长文",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 12,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "kimi/kimi-k3", providerKind: "BAILIAN" },
      { vendor: "aliyun", modelKey: "kimi-k3", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "kimi-k2.6",
    displayName: "Kimi K2.6",
    description: "256K · 可选深度思考 · 剧本创作",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 13,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "kimi/kimi-k2.6", providerKind: "BAILIAN" },
      { vendor: "aliyun", modelKey: "kimi-k2.6", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "kimi-k2.7-code",
    displayName: "Kimi K2.7 Code",
    description: "256K · 结构化剧本 / 代码",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 14,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "kimi/kimi-k2.7-code", providerKind: "BAILIAN" },
      { vendor: "aliyun", modelKey: "kimi-k2.7-code", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "qwen3.8-max",
    displayName: "Qwen3.8 Max",
    description:
      "千问 3.8 Max · 文本生成 / 深度思考 / 图片理解 / 长视频理解 · 1M 上下文",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 10.5,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen3.8-max", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "qwen3-omni-flash",
    displayName: "Qwen3-Omni Flash",
    description:
      "千问 Omni Flash · 文本/图片/音频/视频理解 · 全模态 · 1M 上下文",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 10.45,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen3-omni-flash", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "qwen2.5-vl-72b-instruct",
    displayName: "Qwen2.5-VL 72B",
    description: "千问 2.5-VL Max · 图片/视频理解 · 128K 上下文",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 10.42,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      {
        vendor: "aliyun",
        modelKey: "qwen2.5-vl-72b-instruct",
        providerKind: "BAILIAN",
      },
    ]),
  },
  {
    canonicalModelKey: "glm-5.3-flash",
    displayName: "GLM-5.3 Flash",
    description:
      "智谱 GLM-5.3 Flash · 百炼直供 · 图片/视频/文件理解 · 1M 上下文 · 深度思考",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 10.41,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "ZHIPU/GLM-5.3-Flash", providerKind: "BAILIAN" },
      { vendor: "aliyun", modelKey: "glm-5.3-flash", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "qwen-turbo",
    displayName: "Qwen Turbo Flash",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 11,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen3.5-flash", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "gemini-flash",
    displayName: "Gemini 4 Hydrogen Chat",
    description:
      "KIE Gemini Flash 旧键（gemini-3-flash / preview / 2.5）已关闭，上游改走 Gemini 4 Hydrogen",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 12,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "google/gemini-3-flash-preview", providerKind: "KIE" },
      { vendor: "kie", modelKey: "gemini-3-flash", providerKind: "KIE" },
      { vendor: "kie", modelKey: "gemini-2.5-flash", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "gpt-5-5-chat",
    displayName: "GPT-6.1 Sol Chat",
    description: "OpenAI GPT-6.1 Sol · 复杂推理 / 剧本脚本（兼容旧键 gpt-5-5）",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 13,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "gpt-5-5", providerKind: "KIE" },
      { vendor: "kie", modelKey: "gpt-6-1-sol", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "doubao-seed-2.1-pro",
    displayName: "Doubao Seed 2.1 Pro Vision",
    description:
      "火山方舟 · 多模态图片理解 · 画布文本节点反推提示词（上游 doubao-seed-2-1-pro-260628）",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 14,
    primaryVendor: "volcengine",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "volcengine", modelKey: "doubao-seed-2.1-pro", providerKind: "VOLCENGINE" },
    ]),
  },
  {
    canonicalModelKey: "doubao-seed-2.0",
    displayName: "Doubao Seed 2.0 Pro Vision",
    description:
      "火山方舟 · 多模态图片理解 · 画布文本节点反推提示词（上游 doubao-seed-2-1-pro-260628）",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 14,
    primaryVendor: "volcengine",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: dedupeRoutes([
      { vendor: "volcengine", modelKey: "doubao-seed-2.0", providerKind: "VOLCENGINE" },
    ]),
  },
  {
    canonicalModelKey: "wan2.7-image",
    displayName: "Wan 2.7 Image",
    description: "多图参考生图",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 20,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.7-image", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wan2.7-image-pro",
    displayName: "Wan 2.7 Image Pro",
    description: "通义万相 2.7 Pro · 文生图 / 多图参考 / 图像编辑",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 21,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.7-image-pro", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wan2.6-image",
    displayName: "Wan 2.6 Image Edit",
    description: "通义万相 2.6 · 多图参考 / 图像编辑（非纯文生图）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 21.5,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.6-image", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "qwen-image-3.0-pro",
    displayName: "Qwen Image 3.0 Pro",
    description: "千问图像 3.0 Pro · 文生图 / 图生图（最多 3 张参考）· 小字与版面",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 19,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen-image-3.0-pro", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "z-image-turbo",
    displayName: "Z-Image Turbo",
    description: "百炼 Z-Image Turbo · 快速低成本文生图（不支持参考图编辑）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 18,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "z-image-turbo", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "kling-3.0-image",
    displayName: "Kling 3.0 Image",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 22,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "kling-3.0-image", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "lib-nano-pro",
    displayName: "Nano Banana Pro (KIE)",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 23,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "nano-banana-pro", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "aitryon",
    displayName: "AI Try-On Basic",
    description: "百炼 aitryon 虚拟试衣成片",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "TRYON",
    appTags: ["tool", ...VISUAL_APPS],
    sortOrder: 21,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "aitryon", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "aitryon-plus",
    displayName: "AI Try-On Plus",
    description: "百炼 aitryon-plus 虚拟试衣成片",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "TRYON",
    appTags: ["tool", ...VISUAL_APPS],
    sortOrder: 22,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "aitryon-plus", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "aitryon-parsing-v1",
    displayName: "AI Try-On Parsing",
    description: "全身图上下装分割（角色资产服装槽 / 试衣预处理）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "TRYON",
    appTags: [...VISUAL_APPS],
    sortOrder: 24,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张（输入）",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "aitryon-parsing-v1", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "aitryon-refiner",
    displayName: "AI Try-On Refiner",
    description: "百炼 aitryon-refiner 试衣精修（阶梯价）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "TRYON",
    appTags: ["tool", ...VISUAL_APPS],
    sortOrder: 25,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "aitryon-refiner", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "seedance-2.0",
    displayName: "Seedance 2.0 I2V",
    description: "图生视频 / 分镜成片",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 30,
    primaryVendor: "volcengine",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "volcengine", modelKey: "doubao-seedance-2.0", providerKind: "VOLCENGINE" },
    ]),
  },
  {
    canonicalModelKey: "kling-3.0-video",
    displayName: "Kling 3.0 I2V/T2V",
    description: "百炼 · 可灵 3.0 · 图生/文生视频，首帧/首尾帧 + 参考图。",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 31,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "kling-3.0/video", providerKind: "DASHSCOPE" },
      { vendor: "aliyun", modelKey: "kling/kling-v3-video-generation", providerKind: "DASHSCOPE" },
      { vendor: "aliyun", modelKey: "kling/kling-v3-omni-video-generation", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "kling-3.0-turbo-i2v",
    displayName: "Kling 3.0 Turbo I2V",
    description: "KIE · 可灵 3.0 Turbo · 首帧图生视频，速度优先。",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 311,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "kling/v3-turbo-image-to-video", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "kling-3.0-turbo-t2v",
    displayName: "Kling 3.0 Turbo T2V",
    description: "KIE · 可灵 3.0 Turbo · 纯文生视频，速度优先。",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 312,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "kling/v3-turbo-text-to-video", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "kling-3.0-motion-control",
    displayName: "Kling 3.0 Motion Control",
    description: "KIE · 可灵 3.0 Motion Control · 参考图 + 动作视频驱动角色。",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 313,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "kling-3.0/motion-control", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "kling-2.6-motion-control",
    displayName: "Kling 2.6 Motion Control",
    description: "KIE · 可灵 2.6 Motion Control · 参考图 + 动作视频驱动角色。",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 314,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "kling-2.6/motion-control", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "kling-ai-avatar-standard",
    displayName: "Kling AI Avatar Standard",
    description: "KIE · 可灵 AI Avatar · 头像图 + 音频生成口型同步数字人视频。",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 315,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "kling/ai-avatar-standard", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "kling-ai-avatar-pro",
    displayName: "Kling AI Avatar Pro",
    description: "KIE · 可灵 AI Avatar Pro · 头像图 + 音频生成高质量口型同步数字人视频。",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 316,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "kie", modelKey: "kling/ai-avatar-pro", providerKind: "KIE" },
    ]),
  },
  {
    canonicalModelKey: "wan3.0-video",
    displayName: "Wan 3.0 Video",
    description:
      "万相 3.0 All-in-One · 文生视频 / 图生视频（首帧·首尾帧）/ 参考生视频 · 480P–1080P · 最长 30s",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 31,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan3.0-video", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "wan3.0-video-prime",
    displayName: "Wan 3.0 Video Prime",
    description:
      "万相 3.0 优速版 · 能力对齐标准版，生成速度更快 · 文生/图生/参考生视频 · 480P–1080P · 最长 30s",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 32,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan3.0-video-prime", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "qwen-audio-3.1-captioner",
    displayName: "Qwen Audio 3.1 Captioner",
    description: "百炼 · 音频打标 · 返回说话人性别描述",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 15,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 Token",
    routes: dedupeRoutes([
      {
        vendor: "aliyun",
        modelKey: "qwen-audio-3.1-captioner",
        providerKind: "DASHSCOPE",
      },
    ]),
  },
  {
    canonicalModelKey: "qwen-audio-3.1-asr-flash",
    displayName: "Qwen Audio 3.1 ASR · 说话人分离",
    description: "百炼 · 5 分钟内短音频 · 可直接传音频并区分说话人",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 16,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 Token",
    routes: dedupeRoutes([
      {
        vendor: "aliyun",
        modelKey: "qwen-audio-3.1-asr-flash",
        providerKind: "DASHSCOPE",
      },
    ]),
  },
  {
    canonicalModelKey: "qwen-audio-3.1-asr-flash-filetrans",
    displayName: "Qwen Audio 3.1 ASR · 长音频",
    description: "百炼 · 文件转写 · 可区分说话人",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 17,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 Token",
    routes: dedupeRoutes([
      {
        vendor: "aliyun",
        modelKey: "qwen-audio-3.1-asr-flash-filetrans",
        providerKind: "DASHSCOPE",
      },
    ]),
  },
  {
    canonicalModelKey: "fun-asr",
    displayName: "Fun-ASR",
    description: "百炼 · 文件转写 · 说话人分离，用于核对同一个人",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 18,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒（音频）",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "fun-asr", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "qwen3-asr-flash-filetrans",
    displayName: "Qwen3 ASR Flash Filetrans",
    description: "百炼 · 文件/URL 语音转写",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 19,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒（音频）",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen3-asr-flash-filetrans", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "qwen3-asr-flash",
    displayName: "Qwen3 ASR Flash",
    description: "百炼 · 5 分钟内短音频同步转写",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 19.1,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒（音频）",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen3-asr-flash", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "paraformer-v2",
    displayName: "Paraformer v2",
    description: "百炼 · 录音文件识别 · 阿里云语音",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "OTHER",
    appTags: [...CHAT_APPS],
    sortOrder: 19.2,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒（音频）",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "paraformer-v2", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "qwen2-audio-instruct",
    displayName: "Qwen-Audio",
    description: "百炼 · 音频理解 · 可转写",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...CHAT_APPS],
    sortOrder: 19.3,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 Token",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen2-audio-instruct", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wanxiang-video-2.7-i2v",
    displayName: "Wan 2.7 I2V",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 32,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.7-i2v", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "happyhorse-r2v",
    displayName: "HappyHorse R2V",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 40,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "happyhorse-1.0-r2v", providerKind: "BAILIAN" },
      { vendor: "aliyun", modelKey: "happyhorse-1.1-r2v", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wanxiang-video-2.6",
    displayName: "Wan 2.6 R2V",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 41,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.6-r2v", providerKind: "BAILIAN" },
      { vendor: "aliyun", modelKey: "wan2.6-r2v-flash", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wanxiang-video-2.7",
    displayName: "Wan 2.7 R2V",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL_APPS],
    sortOrder: 42,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.7-r2v", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "qwen-image-edit",
    displayName: "Qwen Image Edit",
    description: "百炼 · 局部修图 / 多图融合（qwen-image-edit）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 35,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen-image-edit", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "qwen-image-edit-max",
    displayName: "Qwen Image Edit Max",
    description: "百炼 · 增强工业设计与几何推理（qwen-image-edit-max）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 36,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "qwen-image-edit-max", providerKind: "DASHSCOPE" },
    ]),
  },
  {
    canonicalModelKey: "doubao-seedream-5-0-lite",
    displayName: "Doubao Seedream 5.0 Lite",
    description:
      "火山方舟 · Seedream 5.0 Lite 已下线，请求改走官方替换型号 5.0 Pro（doubao-seedream-5-0-pro-260628）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 37,
    primaryVendor: "volcengine",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      {
        vendor: "volcengine",
        modelKey: "doubao-seedream-5-0-lite",
        providerKind: "VOLCENGINE",
      },
      {
        vendor: "volcengine",
        modelKey: "doubao-seedream-5-0-260128",
        providerKind: "VOLCENGINE",
      },
    ]),
  },
  {
    canonicalModelKey: "doubao-seedream-5-0-pro",
    displayName: "Doubao Seedream 5.0 Pro",
    description: "火山方舟 · 旗舰文生图/图生图（doubao-seedream-5-0-pro-260628）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 36.5,
    primaryVendor: "volcengine",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      {
        vendor: "volcengine",
        modelKey: "doubao-seedream-5-0-pro",
        providerKind: "VOLCENGINE",
      },
      {
        vendor: "volcengine",
        modelKey: "doubao-seedream-5-0-pro-260628",
        providerKind: "VOLCENGINE",
      },
    ]),
  },
  {
    canonicalModelKey: "doubao-seedream-5-5",
    displayName: "Doubao Seedream 5.5",
    description:
      "火山方舟 · 文生图/图生图/交互编辑/图层拆分/RGBA（doubao-seedream-5-5-261028）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 36.4,
    primaryVendor: "volcengine",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      {
        vendor: "volcengine",
        modelKey: "doubao-seedream-5-5",
        providerKind: "VOLCENGINE",
      },
      {
        vendor: "volcengine",
        modelKey: "doubao-seedream-5-5-261028",
        providerKind: "VOLCENGINE",
      },
    ]),
  },
  {
    canonicalModelKey: "image-out-painting",
    displayName: "Bailian Out-Painting",
    description: "阿里百炼 image-out-painting · 等比/定向/旋转扩图",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 38,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "image-out-painting", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wanx-x-painting",
    displayName: "Wanx Local Inpaint",
    description: "百炼 wanx-x-painting · 涂抹区域局部重绘",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 39,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wanx-x-painting", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "wanx-background-generation-v2",
    displayName: "万相 · 换背景",
    description:
      "百炼 wanx-background-generation-v2 · 透明底主体换场景；文本 / 参考图 / 边缘引导",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 39.5,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      {
        vendor: "aliyun",
        modelKey: "wanx-background-generation-v2",
        providerKind: "BAILIAN",
      },
    ]),
  },
  {
    canonicalModelKey: "wan2.5-i2i-preview",
    displayName: "Wan 2.5 Image Edit",
    description: "百炼 wan2.5-i2i-preview · 单图/多图融合编辑",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL_APPS],
    sortOrder: 40,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: dedupeRoutes([
      { vendor: "aliyun", modelKey: "wan2.5-i2i-preview", providerKind: "BAILIAN" },
    ]),
  },
  {
    canonicalModelKey: "portrait-virtual",
    displayName: "Virtual Portrait Library",
    description: "火山方舟 Assets API · 虚拟人像入库 asset://",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "OTHER",
    appTags: ["canvas", "story"],
    sortOrder: 90,
    primaryVendor: "volcengine",
    billingKind: "PER_CALL",
    unitLabel: "元/次",
    routes: dedupeRoutes([
      { vendor: "volcengine", modelKey: "portrait:virtual", providerKind: "VOLCENGINE" },
    ]),
  },
  {
    canonicalModelKey: "portrait-real",
    displayName: "Real Portrait Library",
    description: "火山方舟 Assets API · H5 活体 + 真人 CreateAsset",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "OTHER",
    appTags: ["canvas", "story"],
    sortOrder: 91,
    primaryVendor: "volcengine",
    billingKind: "PER_CALL",
    unitLabel: "元/次",
    routes: dedupeRoutes([
      { vendor: "volcengine", modelKey: "portrait:real", providerKind: "VOLCENGINE" },
    ]),
  },
];

/**
 * 核心表在前：与 legacy 表 canonicalModelKey 撞车时以核心定义为准。
 * 必须去重——下游按 `count(canonicalKey in keys) >= keys.length` 判断 DB 是否已同步，
 * 重复项会让该条件永远不成立，导致每次请求都触发全量 upsert。
 */
export const GATEWAY_CANONICAL_REGISTRY: CanonicalModelDef[] = dedupeCanonicals([
  ...CORE_GATEWAY_CANONICAL_REGISTRY,
  ...LEGACY_INVOKE_MODEL_REGISTRY,
]);

/** 四媒介槽默认 canonical（无用户选模时 fallback）。 */
export const PLATFORM_MEDIA_DEFAULTS: Record<ModelMediaKind, string> = {
  TEXT_LLM: "qwen-turbo",
  TEXT_TO_IMAGE: "wan2.7-image",
  IMAGE_TO_VIDEO: "seedance-2.0",
  VIDEO_TO_VIDEO: "happyhorse-r2v",
};

export function canonicalByKey(key: string): CanonicalModelDef | undefined {
  return GATEWAY_CANONICAL_REGISTRY.find((c) => c.canonicalModelKey === key);
}

export function canonicalsForAppTag(appTag: string): CanonicalModelDef[] {
  const tag = appTag.trim().toLowerCase();
  return GATEWAY_CANONICAL_REGISTRY.filter((c) =>
    c.appTags.some((t) => t.toLowerCase() === tag),
  ).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** @deprecated 使用 canonicalModelKey；保留别名供旧 import 过渡 */
export type PlatformMediaKind = ModelMediaKind;
