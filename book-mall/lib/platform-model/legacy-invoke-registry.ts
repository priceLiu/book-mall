import type {
  CanvasModelRole,
  GatewayProviderKind,
  GatewayRequestKind,
  ModelMediaKind,
} from "@prisma/client";

import {
  MINIMAX_MUSIC_MODELS,
  MINIMAX_SPEECH_MODELS,
} from "@/lib/gateway/minimax-speech-models";
import {
  MINIMAX_VIDEO_KNOWN_MODELS,
  minimaxH3BillingCanonicalFromInput,
} from "@/lib/gateway/minimax-video-models";
import {
  ELEVENLABS_SFX_MODELS,
  ELEVENLABS_STS_MODELS,
  ELEVENLABS_MUSIC_MODELS,
} from "@/lib/gateway/elevenlabs-models";
import {
  KIE_ELEVENLABS_TTS_MODEL_KEY,
  KIE_ELEVENLABS_V3_MODEL_KEY,
  KIE_SUNO_API_MODEL_KEY,
} from "@/lib/gateway/kie-audio-models";
import {
  KIE_2026_IMAGE_MODEL_KEYS,
  KIE_2026_VIDEO_MODEL_KEYS,
  KIE_GPT_63_ASTRA_KEY,
  KIE_MUSIC_API_MODELS,
  kie2026ModelDisplayName,
} from "@/lib/gateway/kie-2026-12-models";

type CanonicalModelDef = {
  canonicalModelKey: string;
  displayName: string;
  description?: string;
  mediaKind: ModelMediaKind;
  role: CanvasModelRole;
  requestKind: GatewayRequestKind;
  appTags: string[];
  sortOrder: number;
  routes: Array<{
    vendor: string;
    modelKey: string;
    providerKind: GatewayProviderKind;
  }>;
  primaryVendor: string;
  billingKind?: "PER_IMAGE" | "PER_SECOND" | "PER_1K_TOKENS" | "PER_CALL";
  unitLabel?: string;
};

/**
 * 历史/工具站直接提交的 vendor modelKey（未走 canonical 选模 UI）。
 * 注册表非空时须经 GatewayModelRoute，否则 createTask 500（同 aitryon 试衣问题）。
 */
const VISUAL = ["canvas", "story", "tool", "ecom"] as const;

function dashVideo(modelKey: string, sortOrder: number): CanonicalModelDef {
  return {
    canonicalModelKey: modelKey,
    displayName: modelKey,
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "aliyun", modelKey, providerKind: "DASHSCOPE" }],
  };
}

function buildMinimaxH3CanonicalRegistryDefs(): CanonicalModelDef[] {
  const grouped = new Map<string, (typeof MINIMAX_VIDEO_KNOWN_MODELS)[number][]>();
  for (const m of MINIMAX_VIDEO_KNOWN_MODELS) {
    const ck = minimaxH3BillingCanonicalFromInput({
      modelKey: m.modelKey,
      resolution: m.defaultParams.resolution as string | undefined,
    });
    const list = grouped.get(ck) ?? [];
    list.push(m);
    grouped.set(ck, list);
  }

  const metaByCanonical: Record<
    string,
    {
      displayName: string;
      mediaKind: ModelMediaKind;
      billingKind: "PER_SECOND" | "PER_1K_TOKENS";
      unitLabel: string;
      sortOrder: number;
    }
  > = {
    "minimax-h3-2k": {
      displayName: "MiniMax H3 · 2K",
      mediaKind: "IMAGE_TO_VIDEO",
      billingKind: "PER_SECOND",
      unitLabel: "元/秒",
      sortOrder: 76.6,
    },
    "minimax-h3-768p": {
      displayName: "MiniMax H3 · 768P",
      mediaKind: "IMAGE_TO_VIDEO",
      billingKind: "PER_SECOND",
      unitLabel: "元/秒",
      sortOrder: 76.7,
    },
    "minimax-h3-regeneration-2k": {
      displayName: "MiniMax H3 再生成",
      mediaKind: "VIDEO_TO_VIDEO",
      billingKind: "PER_SECOND",
      unitLabel: "元/秒",
      sortOrder: 76.8,
    },
    "minimax-h3-context-ir": {
      displayName: "MiniMax H3 Context-IR",
      mediaKind: "TEXT_LLM",
      billingKind: "PER_1K_TOKENS",
      unitLabel: "元/百万 tokens",
      sortOrder: 76.9,
    },
  };

  const defs: CanonicalModelDef[] = [];
  for (const [canonicalModelKey, models] of grouped) {
    const meta = metaByCanonical[canonicalModelKey] ?? {
      displayName: canonicalModelKey,
      mediaKind: "IMAGE_TO_VIDEO" as const,
      billingKind: "PER_SECOND" as const,
      unitLabel: "元/秒",
      sortOrder: 76.6,
    };
    defs.push({
      canonicalModelKey,
      displayName: meta.displayName,
      description: models.map((m) => m.displayName).join(" · "),
      mediaKind: meta.mediaKind,
      role: "VIDEO",
      requestKind: "VIDEO",
      appTags: [...VISUAL],
      sortOrder: meta.sortOrder,
      primaryVendor: "minimax",
      billingKind: meta.billingKind,
      unitLabel: meta.unitLabel,
      routes: models.map((m) => ({
        vendor: "minimax",
        modelKey: m.modelKey,
        providerKind: "MINIMAX" as const,
      })),
    });
  }
  return defs.sort((a, b) => a.sortOrder - b.sortOrder);
}

function bailianVideo(modelKey: string, sortOrder: number): CanonicalModelDef {
  return {
    canonicalModelKey: modelKey,
    displayName: modelKey,
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "aliyun", modelKey, providerKind: "BAILIAN" }],
  };
}

function kieImage(modelKey: string, sortOrder: number): CanonicalModelDef {
  return {
    canonicalModelKey: modelKey,
    displayName: kie2026ModelDisplayName(modelKey),
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "kie", modelKey, providerKind: "KIE" }],
  };
}

function kieVideo(modelKey: string, sortOrder: number): CanonicalModelDef {
  return {
    canonicalModelKey: modelKey,
    displayName: kie2026ModelDisplayName(modelKey),
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey, providerKind: "KIE" }],
  };
}

function kieV2v(modelKey: string, sortOrder: number): CanonicalModelDef {
  return {
    canonicalModelKey: modelKey,
    displayName: modelKey,
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey, providerKind: "KIE" }],
  };
}

function kieMusic(
  canonicalModelKey: string,
  modelKey: string,
  displayName: string,
  description: string,
  sortOrder: number,
): CanonicalModelDef {
  return {
    canonicalModelKey,
    displayName,
    description,
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "MUSIC",
    appTags: ["canvas", "story", "tool", "ecom"],
    sortOrder,
    primaryVendor: "kie",
    billingKind: "PER_CALL",
    unitLabel: "元/次",
    routes: [{ vendor: "kie", modelKey, providerKind: "KIE" }],
  };
}

function kieTts(
  canonicalModelKey: string,
  modelKey: string,
  displayName: string,
  description: string,
  sortOrder: number,
): CanonicalModelDef {
  return {
    canonicalModelKey,
    displayName,
    description,
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "TTS",
    appTags: ["canvas", "story", "tool"],
    sortOrder,
    primaryVendor: "kie",
    billingKind: "PER_CALL",
    unitLabel: "元/次",
    routes: [{ vendor: "kie", modelKey, providerKind: "KIE" }],
  };
}

function bailianChat(modelKey: string, sortOrder: number): CanonicalModelDef {
  return {
    canonicalModelKey: modelKey,
    displayName: modelKey,
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...VISUAL, "prompt-optimizer"],
    sortOrder,
    primaryVendor: "aliyun",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: [{ vendor: "aliyun", modelKey, providerKind: "BAILIAN" }],
  };
}

export const LEGACY_INVOKE_MODEL_REGISTRY: CanonicalModelDef[] = [
  {
    canonicalModelKey: "wanx2.1-t2i-plus",
    displayName: "Wanx 2.1 T2I Plus",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: ["tool"],
    sortOrder: 50,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "aliyun", modelKey: "wanx2.1-t2i-plus", providerKind: "DASHSCOPE" }],
  },
  {
    canonicalModelKey: "wanx2.1-t2i-turbo",
    displayName: "Wanx 2.1 T2I Turbo",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: ["tool", "ecom"],
    sortOrder: 51,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "aliyun", modelKey: "wanx2.1-t2i-turbo", providerKind: "DASHSCOPE" }],
  },
  {
    canonicalModelKey: "qwen3-tts-flash",
    displayName: "Qwen3 TTS Flash",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "TTS",
    appTags: ["canvas", "story"],
    sortOrder: 52,
    primaryVendor: "aliyun",
    routes: [{ vendor: "aliyun", modelKey: "qwen3-tts-flash", providerKind: "BAILIAN" }],
  },
  {
    canonicalModelKey: "qwen3-tts",
    displayName: "Qwen3 TTS",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "TTS",
    appTags: ["canvas", "story", "book"],
    sortOrder: 53,
    primaryVendor: "aliyun",
    routes: [{ vendor: "aliyun", modelKey: "qwen3-tts", providerKind: "BAILIAN" }],
  },
  // 我的 AI 空间 · 音频库 TTS（非实时语音合成 SpeechSynthesizer）
  {
    canonicalModelKey: "cosyvoice-v3-flash",
    displayName: "CosyVoice v3 Flash",
    description: "百炼非实时语音合成，支持系统音色与复刻音色，24 小时音频链接",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "TTS",
    appTags: ["book", "canvas", "story"],
    sortOrder: 531,
    primaryVendor: "aliyun",
    routes: [
      { vendor: "aliyun", modelKey: "cosyvoice-v3-flash", providerKind: "BAILIAN" },
    ],
  },
  {
    canonicalModelKey: "cosyvoice-v3-plus",
    displayName: "CosyVoice v3 Plus",
    description: "百炼非实时语音合成 Plus 档，音质更佳",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "TTS",
    appTags: ["book", "canvas", "story"],
    sortOrder: 532,
    primaryVendor: "aliyun",
    routes: [
      { vendor: "aliyun", modelKey: "cosyvoice-v3-plus", providerKind: "BAILIAN" },
    ],
  },
  dashVideo("happyhorse-1.0-i2v", 54),
  dashVideo("happyhorse-1.0-t2v", 55),
  dashVideo("happyhorse-1.1-i2v", 551),
  dashVideo("happyhorse-1.1-t2v", 552),
  bailianVideo("happyhorse-1.1-r2v", 553),
  dashVideo("happyhorse-1.0-video-edit", 56),
  dashVideo("wan2.6-i2v", 57),
  dashVideo("wan2.6-t2v", 58),
  dashVideo("wan2.6-i2v-flash", 59),
  bailianVideo("wan2.6-r2v-flash", 60),
  dashVideo("wan2.7-i2v-2026-04-25", 61),
  dashVideo("wan2.7-t2v", 62),
  dashVideo("wan2.7-t2v-2026-04-25", 63),
  dashVideo("wan3.0-video", 631),
  dashVideo("wan3.0-video-prime", 632),
  // 数字人对口型（我的 AI 空间 · 合成台）：形象图 + 人声音频 → 口播视频；厂商同时处理中任务数为 1
  {
    canonicalModelKey: "wan2.2-s2v",
    displayName: "万相 2.2 数字人（S2V）",
    description: "单张形象图 + 20 秒内人声音频，生成口型/表情同步的口播视频",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: ["book", ...VISUAL],
    sortOrder: 639,
    primaryVendor: "aliyun",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "aliyun", modelKey: "wan2.2-s2v", providerKind: "DASHSCOPE" }],
  },
  // 形象图预检：同步接口，提交 S2V 前拦掉不合格人像（S2V 排队常达数十分钟，失败代价高）
  {
    canonicalModelKey: "wan2.2-s2v-detect",
    displayName: "万相 2.2 数字人形象检测",
    description: "同步检测形象图是否满足 S2V 人像规范（是否为人像、是否合规）",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: ["book", ...VISUAL],
    sortOrder: 640,
    primaryVendor: "aliyun",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [
      { vendor: "aliyun", modelKey: "wan2.2-s2v-detect", providerKind: "DASHSCOPE" },
    ],
  },
  dashVideo("wan2.5-i2v-preview", 64),
  dashVideo("wan2.5-t2v-preview", 65),
  dashVideo("pixverse-c1-it2v", 66),
  dashVideo("pixverse-c1-t2v", 67),
  dashVideo("pixverse-v6-it2v", 68),
  dashVideo("pixverse-v6-t2v", 69),
  kieImage("flux-2-pro", 70),
  {
    canonicalModelKey: "gpt-image-1",
    displayName: "GPT Image 1.5 (KIE)",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder: 71,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "kie", modelKey: "gpt-image-1", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "gpt-image-2",
    displayName: "GPT Image 2 (KIE)",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder: 72,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [
      { vendor: "kie", modelKey: "gpt-image-2", providerKind: "KIE" },
      { vendor: "kie", modelKey: "gpt-image-2-text-to-image", providerKind: "KIE" },
      { vendor: "kie", modelKey: "gpt-image-2-image-to-image", providerKind: "KIE" },
    ],
  },
  kieImage("seedream-4.5", 73),
  kieImage("seedream-5-lite", 74),
  {
    canonicalModelKey: "google-nano-banana",
    displayName: "NanoBanana Gemini 2.5 Flash T2I",
    description: "KIE · google/nano-banana 文生图",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder: 74.5,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "kie", modelKey: "google/nano-banana", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "google-nano-banana-i2i",
    displayName: "NanoBanana Gemini 2.5 Flash I2I",
    description: "KIE · google/nano-banana-edit 图生图 / 编辑",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder: 74.55,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "kie", modelKey: "google/nano-banana-edit", providerKind: "KIE" }],
  },
  kieImage("nano-banana-2", 74.6),
  {
    canonicalModelKey: "kie-4o-image",
    displayName: "4o Image T2I/I2I",
    description: "KIE · 4o-image API · 文生图 / 参考图编辑",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder: 74.7,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "kie", modelKey: "4o-image", providerKind: "KIE" }],
  },
  kieImage("qwen-text-to-image", 75),
  {
    canonicalModelKey: "grok-imagine/text-to-image",
    displayName: "Grok Imagine T2I",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: [...VISUAL],
    sortOrder: 87,
    primaryVendor: "kie",
    billingKind: "PER_IMAGE",
    unitLabel: "元/张",
    routes: [{ vendor: "kie", modelKey: "grok-imagine/text-to-image", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "grok-imagine/image-to-video",
    displayName: "Grok Imagine I2V",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 88,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey: "grok-imagine/image-to-video", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "grok-imagine-video-1-5-preview",
    displayName: "Grok Imagine Video 1.5",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 89,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [
      { vendor: "kie", modelKey: "grok-imagine-video-1-5-preview", providerKind: "KIE" },
    ],
  },
  kieV2v("wan/2-6-video-to-video", 90),
  kieV2v("kling-2.6/motion-control", 91),
  kieV2v("kling-3.0/motion-control", 92),
  {
    canonicalModelKey: "topaz-labs/video-enhance",
    displayName: "Topaz Video Upscale",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 92.5,
    primaryVendor: "topaz",
    billingKind: "PER_SECOND",
    unitLabel: "元/次",
    routes: [
      {
        vendor: "topaz",
        modelKey: "topaz-labs/video-enhance",
        providerKind: "TOPAZ" as const,
      },
    ],
  },
  {
    canonicalModelKey: "topaz/video-upscale",
    displayName: "Topaz Video Upscale (KIE)",
    mediaKind: "VIDEO_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 93,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/次",
    routes: [{ vendor: "kie", modelKey: "topaz/video-upscale", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "kie-seedance-2.0",
    displayName: "Seedance 2.0",
    description: "KIE · bytedance/seedance-2 · 图/视频/音频多参考生视频",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 75.8,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey: "bytedance/seedance-2", providerKind: "KIE" }],
  },
  kieVideo("veo-2", 76),
  {
    canonicalModelKey: "veo-3",
    displayName: "Google Veo 3",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 76.1,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey: "veo3", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "veo-3.1",
    displayName: "Google Veo 3.1",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 76.2,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey: "veo3.1", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "seedance-2.0-mini",
    displayName: "Seedance 2.0 Mini",
    description: "KIE · bytedance/seedance-2-mini · 图/文生视频",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 76.3,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [{ vendor: "kie", modelKey: "bytedance/seedance-2-mini", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "hailuo-2.3-i2v",
    displayName: "Hailuo 2.3 I2V",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 76.4,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [
      { vendor: "kie", modelKey: "hailuo/2-3-image-to-video-standard", providerKind: "KIE" },
      { vendor: "kie", modelKey: "hailuo/2-3-image-to-video-pro", providerKind: "KIE" },
    ],
  },
  {
    canonicalModelKey: "kling-2.5-turbo-i2v",
    displayName: "Kling 2.5 Turbo I2V",
    mediaKind: "IMAGE_TO_VIDEO",
    role: "VIDEO",
    requestKind: "VIDEO",
    appTags: [...VISUAL],
    sortOrder: 76.5,
    primaryVendor: "kie",
    billingKind: "PER_SECOND",
    unitLabel: "元/秒",
    routes: [
      { vendor: "kie", modelKey: "kling/v2-5-turbo-image-to-video-pro", providerKind: "KIE" },
      { vendor: "kie", modelKey: "kling/v2-5-turbo-text-to-video-pro", providerKind: "KIE" },
    ],
  },
  {
    canonicalModelKey: "claude-opus-4-8",
    displayName: "Claude Opus 4.8",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...VISUAL, "prompt-optimizer"],
    sortOrder: 77.1,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: [{ vendor: "kie", modelKey: "claude-opus-4-8", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "claude-opus-4-5",
    displayName: "Claude Opus 4.5",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...VISUAL, "prompt-optimizer"],
    sortOrder: 77.2,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: [{ vendor: "kie", modelKey: "claude-opus-4-5", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "gemini-3-5-flash",
    displayName: "Gemini 3.5 Flash",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...VISUAL, "prompt-optimizer"],
    sortOrder: 77.3,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: [{ vendor: "kie", modelKey: "gemini-3-5-flash", providerKind: "KIE" }],
  },
  {
    canonicalModelKey: "gemini-3-pro",
    displayName: "Gemini 3 Pro",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...VISUAL, "prompt-optimizer"],
    sortOrder: 77.4,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: [{ vendor: "kie", modelKey: "gemini-3-pro", providerKind: "KIE" }],
  },
  bailianChat("qwen-vl-max", 78),
  bailianChat("qwen-vl-plus", 78),
  bailianChat("qwen3-vl-plus", 79),
  bailianChat("qwen3-vl-flash", 80),
  bailianChat("qwen3.7-plus", 80.5),
  bailianChat("qwen3.5-plus", 81),
  bailianChat("qwen3.5-27b", 82),
  bailianChat("qwen3.6-plus", 83),
  bailianChat("qwen3.8-max", 83.2),
  bailianChat("qwen3.6-flash", 84),
  kieMusic(
    "kie-suno-api",
    KIE_SUNO_API_MODEL_KEY,
    "Suno API",
    "KIE · 兼容旧键，上游 ai-music-api/generate",
    72.5,
  ),
  {
    canonicalModelKey: "gpt-6-3-astra",
    displayName: "GPT 6.3 Astra",
    description: "KIE · 文本/图像/文件 · Codex responses",
    mediaKind: "TEXT_LLM",
    role: "LLM",
    requestKind: "CHAT",
    appTags: [...VISUAL, "prompt-optimizer"],
    sortOrder: 13.5,
    primaryVendor: "kie",
    billingKind: "PER_1K_TOKENS",
    unitLabel: "元/百万 tokens",
    routes: [{ vendor: "kie", modelKey: KIE_GPT_63_ASTRA_KEY, providerKind: "KIE" }],
  },
  ...KIE_2026_IMAGE_MODEL_KEYS.map((modelKey, i) =>
    kieImage(modelKey, 24 + i * 0.01),
  ),
  ...KIE_2026_VIDEO_MODEL_KEYS.filter((k) => k !== "bytedance/seedance-2").map(
    (modelKey, i) => kieVideo(modelKey, 76.8 + i * 0.01),
  ),
  ...KIE_MUSIC_API_MODELS.map((modelKey, i) =>
    kieMusic(
      modelKey.replaceAll("/", "-"),
      modelKey,
      kie2026ModelDisplayName(modelKey),
      "KIE Music API",
      72.8 + i * 0.01,
    ),
  ),
  kieTts(
    "kie-elevenlabs-v3",
    KIE_ELEVENLABS_V3_MODEL_KEY,
    "ElevenLabs V3",
    "KIE · ElevenLabs 多语言对白 · 情感表达",
    72.6,
  ),
  kieTts(
    "kie-elevenlabs-tts",
    KIE_ELEVENLABS_TTS_MODEL_KEY,
    "ElevenLabs Text to Speech",
    "KIE · ElevenLabs 多语言 TTS",
    72.7,
  ),
  {
    canonicalModelKey: "hunyuan-3d-express",
    displayName: "Hunyuan 3D Express",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: ["canvas"],
    sortOrder: 85,
    primaryVendor: "tencent",
    routes: [{ vendor: "tencent", modelKey: "hunyuan-3d-express", providerKind: "HUNYUAN" }],
  },
  {
    canonicalModelKey: "hy-3d-express",
    displayName: "Hunyuan 3D Express Alias",
    mediaKind: "TEXT_TO_IMAGE",
    role: "IMAGE",
    requestKind: "IMAGE",
    appTags: ["canvas"],
    sortOrder: 86,
    primaryVendor: "tencent",
    routes: [{ vendor: "tencent", modelKey: "hy-3d-express", providerKind: "HUNYUAN" }],
  },
  ...MINIMAX_SPEECH_MODELS.map((m, i) => ({
    canonicalModelKey: m.modelKey,
    displayName: m.label,
    description: m.subtitle,
    mediaKind: "TEXT_LLM" as const,
    role: "LLM" as const,
    requestKind: "TTS" as const,
    appTags: ["tool", "canvas", "story"],
    sortOrder: 100 + i,
    primaryVendor: "minimax",
    billingKind: "PER_CALL" as const,
    unitLabel: "元/次",
    routes: [{ vendor: "minimax", modelKey: m.modelKey, providerKind: "MINIMAX" as const }],
  })),
  ...MINIMAX_MUSIC_MODELS.map((m, i) => ({
    canonicalModelKey: m.modelKey,
    displayName: m.label,
    description: m.subtitle,
    mediaKind: "TEXT_LLM" as const,
    role: "LLM" as const,
    requestKind: "MUSIC" as const,
    appTags: ["tool"],
    sortOrder: 110 + i,
    primaryVendor: "minimax",
    billingKind: "PER_CALL" as const,
    unitLabel: "元/次",
    routes: [{ vendor: "minimax", modelKey: m.modelKey, providerKind: "MINIMAX" as const }],
  })),
  ...ELEVENLABS_STS_MODELS.map((m, i) => ({
    canonicalModelKey: m.modelKey,
    displayName: m.label,
    description: m.subtitle,
    mediaKind: "TEXT_LLM" as const,
    role: "LLM" as const,
    requestKind: "TTS" as const,
    appTags: ["tool"],
    sortOrder: 120 + i,
    primaryVendor: "elevenlabs",
    billingKind: "PER_CALL" as const,
    unitLabel: "元/次",
    routes: [{ vendor: "elevenlabs", modelKey: m.modelKey, providerKind: "ELEVENLABS" as const }],
  })),
  ...ELEVENLABS_SFX_MODELS.map((m, i) => ({
    canonicalModelKey: m.modelKey,
    displayName: m.label,
    description: m.subtitle,
    mediaKind: "TEXT_LLM" as const,
    role: "LLM" as const,
    requestKind: "OTHER" as const,
    appTags: ["tool"],
    sortOrder: 125 + i,
    primaryVendor: "elevenlabs",
    billingKind: "PER_CALL" as const,
    unitLabel: "元/次",
    routes: [{ vendor: "elevenlabs", modelKey: m.modelKey, providerKind: "ELEVENLABS" as const }],
  })),
  ...ELEVENLABS_MUSIC_MODELS.map((m, i) => ({
    canonicalModelKey: m.modelKey,
    displayName: m.label,
    description: m.subtitle,
    mediaKind: "TEXT_LLM" as const,
    role: "LLM" as const,
    requestKind: "MUSIC" as const,
    appTags: ["tool"],
    sortOrder: 128 + i,
    primaryVendor: "elevenlabs",
    billingKind: "PER_CALL" as const,
    unitLabel: "元/次",
    routes: [{ vendor: "elevenlabs", modelKey: m.modelKey, providerKind: "ELEVENLABS" as const }],
  })),
  ...buildMinimaxH3CanonicalRegistryDefs(),
];
