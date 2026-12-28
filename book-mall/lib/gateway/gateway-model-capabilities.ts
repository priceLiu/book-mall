/**
 * Gateway 模型能力标签（图生图 / 图生视频 / 视频生视频等）与路由展示名。
 */
import type { ModelMediaKind } from "@prisma/client";

import marketPresentation from "@/config/gateway-market-presentation.json";

export type MarketTaskTag =
  | "text-to-image"
  | "image-to-image"
  | "text-to-video"
  | "image-to-video"
  | "video-to-video"
  | "motion-control"
  | "video-upscale"
  | "text-to-music"
  | "text-to-speech"
  | "chat";

type PresentationFile = {
  models?: Record<string, { taskTags?: string[] }>;
};

const PRESENTATION = marketPresentation as PresentationFile;

function normalizeTaskTag(raw: string): MarketTaskTag | null {
  const s = raw.trim().toLowerCase().replace(/\s+/g, "-");
  const map: Record<string, MarketTaskTag> = {
    "text-to-image": "text-to-image",
    "image-to-image": "image-to-image",
    "image-to-video": "image-to-video",
    "video-to-video": "video-to-video",
    "text-to-video": "text-to-video",
    "motion-control": "motion-control",
    "video-upscale": "video-upscale",
    "text-to-music": "text-to-music",
    "text-to-speech": "text-to-speech",
    chat: "chat",
  };
  return map[s] ?? null;
}

/** 按 API 能力推断任务标签（同一 modelKey 可对应多个类别）。 */
export function marketTaskTagsForModel(input: {
  canonicalKey: string;
  mediaKind: ModelMediaKind | null;
  requestKind: string;
  role: string;
  modelKey: string;
}): MarketTaskTag[] {
  const preset = PRESENTATION.models?.[input.canonicalKey]?.taskTags;
  if (preset?.length) {
    return [...new Set(preset.map(normalizeTaskTag).filter(Boolean) as MarketTaskTag[])];
  }

  const k = input.modelKey.toLowerCase();
  if (input.requestKind === "CHAT" || input.role === "LLM") {
    if (k.includes("suno")) return ["text-to-music"];
    if (k.startsWith("elevenlabs/")) return ["text-to-speech"];
    return ["chat"];
  }
  if (k.includes("motion-control")) return ["motion-control"];
  if (k.includes("topaz") || k.includes("upscale")) return ["video-upscale"];

  if (k === "google/nano-banana-edit") return ["image-to-image"];
  if (
    k === "qwen-image-edit" ||
    k === "qwen-image-edit-max" ||
    k.startsWith("qwen-image-edit")
  ) {
    return ["image-to-image"];
  }
  if (k === "wan2.6-image") return ["text-to-image", "image-to-image"];
  if (k === "wan2.7-image-pro") return ["text-to-image", "image-to-image"];
  if (k === "google/nano-banana") return ["text-to-image", "image-to-image"];
  if (k === "4o-image") return ["text-to-image", "image-to-image"];
  if (k === "nano-banana-2" || k === "nano-banana-3" || k.startsWith("gpt-image-2-6") || k === "muse/image-2-0") {
    return ["text-to-image", "image-to-image"];
  }

  if (k === "wan3.0-video" || k === "wan3.0-video-prime") return ["image-to-video"];
  if (k === "bytedance/seedance-2" || k === "bytedance/seedance-2-5" || k.startsWith("kling-4") || k.startsWith("happywan/") || k === "muse/video-2-0") {
    return ["text-to-video", "image-to-video", "video-to-video"];
  }
  if (k === "bytedance/seedance-2-mini") return ["image-to-video", "video-to-video"];

  if (k === "veo3" || k === "veo3.1" || k === "veo3_fast") {
    return ["image-to-video", "video-to-video"];
  }

  if (k.includes("hailuo") && k.includes("image-to-video")) return ["image-to-video"];
  if (k.includes("minimax-h3-t2v")) return ["image-to-video"];
  if (k.includes("minimax-h3-i2v") || k.includes("minimax-h3-fl2v")) {
    return ["image-to-video"];
  }
  if (k.includes("minimax-h3-r2v") || k.includes("minimax-h3-s2v")) {
    return ["image-to-video"];
  }
  if (k.includes("minimax-h3-regeneration")) return ["video-upscale"];
  if (k.includes("minimax-h3-context-ir")) return ["chat"];
  if (k.includes("kling/v2-5-turbo-image-to-video")) return ["image-to-video"];
  if (k.includes("kling/v2-5-turbo-text-to-video")) return ["image-to-video"];

  if (input.mediaKind === "VIDEO_TO_VIDEO" || k.includes("video-to-video")) {
    return ["video-to-video"];
  }
  if (input.mediaKind === "IMAGE_TO_VIDEO" || k.includes("i2v") || k.includes("image-to-video")) {
    return ["image-to-video"];
  }
  if (input.mediaKind === "TEXT_TO_IMAGE") {
    const tags: MarketTaskTag[] = ["text-to-image"];
    if (
      k.includes("gpt-image") ||
      k.includes("flux") ||
      k.includes("seedream") ||
      k.includes("nano") ||
      k.includes("4o-image") ||
      k.includes("edit")
    ) {
      tags.push("image-to-image");
    }
    return tags;
  }
  return [];
}

export function taskTagsToCapabilities(tags: MarketTaskTag[]): string[] {
  return tags.map((t) =>
    t
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" "),
  );
}

/** 路由级展示名（区分文生图 / 图生图 / 独立 video modelKey）。 */
export function gatewayRouteDisplayName(
  catalog: { displayName: string; canonicalKey: string },
  modelKey: string,
): string {
  const mk = modelKey.trim();
  const labels: Record<string, string> = {
    "gpt-image-2": "GPT Image 2.0 (KIE) T2I/I2I",
    "google/nano-banana": "NanoBanana Gemini 2.5 Flash T2I",
    "google/nano-banana-edit": "NanoBanana Gemini 2.5 Flash I2I",
    "4o-image": "4o Image T2I/I2I",
    "nano-banana-2": "Nano Banana 2",
    "flux-2-pro": "Flux 2 Pro",
    "qwen-text-to-image": "Qwen Text to Image",
    "seedream-4.5": "Seedream 4.5",
    "seedream-5-lite": "Seedream 5 Lite",
    "happyhorse-1.0-t2v": "HappyHorse 1.0 T2V",
    "happyhorse-1.0-i2v": "HappyHorse 1.0 I2V",
    "happyhorse-1.0-r2v": "HappyHorse 1.0 R2V",
    "happyhorse-1.0-video-edit": "HappyHorse 1.0 Video Edit",
    "happyhorse-1.1-t2v": "HappyHorse 1.1 T2V",
    "happyhorse-1.1-i2v": "HappyHorse 1.1 I2V",
    "happyhorse-1.1-r2v": "HappyHorse 1.1 R2V",
    "kling-2.6/motion-control": "Kling 2.6 Motion Control",
    "pixverse-c1-t2v": "PixVerse C1 T2V",
    "pixverse-c1-it2v": "PixVerse C1 I2V",
    "pixverse-v6-t2v": "PixVerse V6 T2V",
    "pixverse-v6-it2v": "PixVerse V6 I2V",
    "veo-2": "Veo 2",
    "wan/2-6-video-to-video": "Wan 2.6 Video to Video",
    "wan2.5-i2v-preview": "Wan 2.5 I2V Preview",
    "wan2.5-t2v-preview": "Wan 2.5 T2V Preview",
    "wan2.6-i2v": "Wan 2.6 I2V",
    "wan2.6-i2v-flash": "Wan 2.6 I2V Flash",
    "wan2.6-r2v-flash": "Wan 2.6 R2V Flash",
    "wan2.6-t2v": "Wan 2.6 T2V",
    "wan2.7-i2v-2026-04-25": "Wan 2.7 I2V 2026-04-25",
    "wan2.7-t2v": "Wan 2.7 T2V",
    "wan2.7-t2v-2026-04-25": "Wan 2.7 T2V 2026-04-25",
    "bytedance/seedance-2": "Seedance 2.0",
    "bytedance/seedance-2-mini": "Seedance 2.0 Mini (KIE)",
    "bytedance/seedance-2-5": "Seedance 2.5",
    "nano-banana-3": "Nano Banana 3",
    "nano-banana-3-layer-decomposition": "Nano Banana 3 Layer Decomposition",
    "gpt-image-2-6-flare": "GPT Image 2.6 Flare",
    "gpt-image-2-6-sunburst": "GPT Image 2.6 Sunburst",
    "gpt-image-2-6-economy": "GPT Image 2.6 Economy",
    "muse/image-2-0": "Muse Image 2.0",
    "kling-4.0": "Kling 4.0",
    "kling-4.0-flash": "Kling 4.0 Flash",
    "kling-4.5-preview": "Kling 4.5 Preview",
    "happywan/video": "HappyWan",
    "happywan/video-prime": "HappyWan Prime",
    "muse/video-2-0": "Muse Video 2.0",
    "gpt-6-3-astra": "GPT 6.3 Astra",
    "ai-music-api/generate": "Music API Generate",
    "ai-music-api/extend": "Music API Extend",
    "ai-music-api/upload-and-cover-audio": "Music API Cover",
    "ai-music-api/upload-and-extend-audio": "Music API Upload Extend",
    "ai-music-api/add-vocals": "Music API Add Vocals",
    "ai-music-api/add-instrumental": "Music API Add Instrumental",
    "ai-music-api/mashup": "Music API Mashup",
    "ai-music-api/replace-section": "Music API Replace Section",
    "ai-music-api/separate-vocals": "Music API Separate Vocals",
    "ai-music-api/generate-midi-from-audio": "Music API MIDI",
    "ai-music-api/convert-to-wav-format": "Music API WAV",
    veo3: "Veo 3",
    "veo3.1": "Veo 3.1",
    "hailuo/2-3-image-to-video-standard": "Hailuo 2.3 I2V Standard",
    "hailuo/2-3-image-to-video-pro": "Hailuo 2.3 I2V Pro",
    "MiniMax/MiniMax-H3-t2v": "MiniMax H3 文生视频",
    "MiniMax/MiniMax-H3-i2v": "MiniMax H3 图生视频",
    "MiniMax/MiniMax-H3-fl2v": "MiniMax H3 首尾帧",
    "MiniMax/MiniMax-H3-r2v": "MiniMax H3 参考生视频",
    "MiniMax/MiniMax-H3-s2v": "MiniMax H3 主体参考",
    "MiniMax/MiniMax-H3-regeneration": "MiniMax H3 768P→2K",
    "MiniMax/MiniMax-H3-context-ir": "MiniMax H3 Context-IR",
    "kling/v2-5-turbo-image-to-video-pro": "Kling 2.5 Turbo I2V",
    "kling/v2-5-turbo-text-to-video-pro": "Kling 2.5 Turbo T2V",
    "wan3.0-video": "万相 3.0 · 文生/图生/参考生视频",
    "wan3.0-video-prime": "万相 3.0 优速版 · 文生/图生/参考生视频",
    "qwen3.8-max": "Qwen3.8 Max · 文本/视觉/视频理解",
    "qwen3-omni-flash": "Qwen3-Omni Flash · 全模态/视频理解",
    "qwen2.5-vl-72b-instruct": "Qwen2.5-VL 72B · 图片/视频理解",
    "glm-5.3-flash": "GLM-5.3 Flash · 图片/视频/文件理解",
    "suno/generate": "Suno API · 文生音乐",
    "elevenlabs/text-to-dialogue-v3": "ElevenLabs V3",
    "elevenlabs/text-to-speech-multilingual-v2": "ElevenLabs Text to Speech",
    "deepseek-v4-flash": "DeepSeek V4 Flash",
    "deepseek-v4-pro": "DeepSeek V4 Pro",
    "deepseek-chat": "DeepSeek Chat（旧 ID → V4 Flash）",
    "deepseek-reasoner": "DeepSeek Reasoner（旧 ID → V4 思考）",
  };
  return labels[mk] ?? catalog.displayName;
}

/** Gateway 模型管理页：隐藏 invoke 别名路由，避免同一产品重复展示。 */
export function shouldShowRouteInGatewayCatalog(modelKey: string): boolean {
  const hidden = new Set([
    "gpt-image-2-text-to-image",
    "gpt-image-2-image-to-image",
  ]);
  return !hidden.has(modelKey.trim());
}
