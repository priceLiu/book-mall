import { prisma } from "@/lib/prisma";
import { getGatewayLinkStatusForUser } from "@/lib/gateway/book-gateway-link";
import { isGatewayProviderBound } from "@/lib/gateway/gateway-credential-match";
import type { GatewayProviderKind } from "@prisma/client";

export type VoiceGatewayModel = {
  modelId: string;
  name: string;
  category: "asr" | "omni" | "cloud";
  deployType: "open_source" | "closed_api";
  supportedLangs: string[];
  features: string[];
  enabled: boolean;
  reason?: string;
};

const QWEN_AUDIO_31_LANGS = ["zh", "en", "ja", "ko", "yue", "sichuan", "shanghai", "minnan", "beijing"];
const QWEN3_ASR_LANGS = ["zh", "en", "ja", "ko", "yue", "sichuan", "shanghai", "minnan", "beijing"];

const PRD_MODELS: Array<Omit<VoiceGatewayModel, "enabled" | "reason">> = [
  { modelId: "funasr", name: "FunASR", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en", "ja"], features: ["translate"] },
  { modelId: "whisper", name: "Whisper", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en", "ja", "ko"], features: ["translate"] },
  { modelId: "qwen-audio-3.1-asr-flash", name: "Qwen Audio 3.1 ASR · 说话人分离", category: "asr", deployType: "closed_api", supportedLangs: QWEN_AUDIO_31_LANGS, features: ["translate", "diarization"] },
  { modelId: "qwen-audio-3.1-asr-flash-filetrans", name: "Qwen Audio 3.1 ASR · 长音频", category: "asr", deployType: "closed_api", supportedLangs: QWEN_AUDIO_31_LANGS, features: ["translate", "diarization"] },
  { modelId: "qwen3-asr-flash-filetrans", name: "Qwen3 ASR Flash Filetrans", category: "asr", deployType: "closed_api", supportedLangs: QWEN3_ASR_LANGS, features: ["translate"] },
  { modelId: "qwen3-asr-flash", name: "Qwen3 ASR Flash", category: "asr", deployType: "closed_api", supportedLangs: QWEN3_ASR_LANGS, features: ["translate"] },
  { modelId: "sensevoice", name: "SenseVoice", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en", "ja", "ko", "yue"], features: ["emotion"] },
  { modelId: "wenet", name: "WeNet", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en"], features: [] },
  { modelId: "nvidia-parakeet-canary", name: "NVIDIA Parakeet / Canary", category: "asr", deployType: "open_source", supportedLangs: ["en"], features: [] },
  { modelId: "moonshine", name: "Moonshine", category: "asr", deployType: "open_source", supportedLangs: ["en"], features: [] },
  { modelId: "wav2vec2-xls-r", name: "Wav2Vec2-XLS-R", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en"], features: [] },
  { modelId: "qwen3-omni-flash", name: "Qwen Omni", category: "omni", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "qwen-audio", name: "Qwen-Audio", category: "omni", deployType: "open_source", supportedLangs: ["zh", "en"], features: [] },
  { modelId: "minicpm-o", name: "MiniCPM-o", category: "omni", deployType: "open_source", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "voxtral", name: "Voxtral", category: "omni", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "gpt-4o", name: "GPT-4o", category: "omni", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "gemini", name: "Gemini", category: "omni", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "glm-audio", name: "GLM-Audio", category: "omni", deployType: "closed_api", supportedLangs: ["zh", "en"], features: [] },
  { modelId: "phi-4-audio", name: "Phi-4-audio", category: "omni", deployType: "closed_api", supportedLangs: ["en"], features: [] },
  { modelId: "volcengine-asr", name: "火山方舟 ASR", category: "cloud", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "baidu-asr", name: "百度智能云语音", category: "cloud", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "tencent-asr", name: "腾讯云 ASR", category: "cloud", deployType: "closed_api", supportedLangs: ["zh", "en", "yue"], features: ["translate"] },
  { modelId: "aliyun-nls-asr", name: "阿里云语音服务", category: "cloud", deployType: "closed_api", supportedLangs: ["zh", "en", "sichuan", "shanghai"], features: ["translate"] },
  { modelId: "assemblyai", name: "AssemblyAI", category: "cloud", deployType: "closed_api", supportedLangs: ["en"], features: [] },
];

/** PRD 下拉 id → Gateway 已登记的厂商 modelKey。 */
const VOICE_VENDOR_MODEL: Record<string, string> = {
  funasr: "fun-asr",
  sensevoice: "fun-asr",
  "qwen-audio": "qwen3-omni-flash",
  "aliyun-nls-asr": "paraformer-v2",
};

const DASHSCOPE_ASR_KEYS = new Set([
  "qwen-audio-3.1-asr-flash",
  "qwen-audio-3.1-asr-flash-filetrans",
  "qwen3-asr-flash-filetrans",
  "qwen3-asr-flash",
  "fun-asr",
  "paraformer-v2",
]);

const OMNI_CHAT_KEYS = new Set(["qwen3-omni-flash", "qwen2-audio-instruct"]);

const UNCONNECTED_REASON: Record<string, string> = {
  whisper: "Gateway 尚未接入该厂商",
  wenet: "Gateway 尚未接入该开源模型",
  "nvidia-parakeet-canary": "Gateway 尚未接入该开源模型",
  moonshine: "Gateway 尚未接入该开源模型",
  "wav2vec2-xls-r": "Gateway 尚未接入该开源模型",
  "minicpm-o": "Gateway 尚未接入该开源模型",
  voxtral: "Gateway 尚未接入该厂商",
  "gpt-4o": "Gateway 尚未接入该厂商",
  gemini: "Gateway 尚未接入该厂商的音频转写",
  "glm-audio": "Gateway 尚未接入该厂商",
  "phi-4-audio": "Gateway 尚未接入该厂商",
  "volcengine-asr": "Gateway 尚未接入该厂商语音接口",
  "baidu-asr": "Gateway 尚未接入该厂商",
  "tencent-asr": "Gateway 尚未接入该厂商语音接口",
  assemblyai: "Gateway 尚未接入该厂商",
};

export function voiceVendorModelKey(modelId: string): string {
  const key = modelId.trim();
  return VOICE_VENDOR_MODEL[key] ?? key;
}

export function voiceModelSupportsDiarization(modelId: string): boolean {
  const key = voiceVendorModelKey(modelId);
  return (
    key === "qwen-audio-3.1-asr-flash" ||
    key === "qwen-audio-3.1-asr-flash-filetrans" ||
    key === "fun-asr"
  );
}

/** 录音不超过 5 分钟时，用可直接接收音频内容的模型，识别不必等上传完成。 */
export function voiceInlineVendorModel(modelId: string): string | null {
  const key = voiceVendorModelKey(modelId);
  if (key === "qwen-audio-3.1-asr-flash" || key === "qwen-audio-3.1-asr-flash-filetrans") {
    return "qwen-audio-3.1-asr-flash";
  }
  if (key === "qwen3-asr-flash") return "qwen3-asr-flash";
  return null;
}

export function isVoiceOmniChatModel(modelId: string): boolean {
  return OMNI_CHAT_KEYS.has(voiceVendorModelKey(modelId));
}

export function isVoiceDashscopeAsrModel(modelId: string): boolean {
  return DASHSCOPE_ASR_KEYS.has(voiceVendorModelKey(modelId));
}

export async function listVoiceGatewayModels(
  userId: string,
): Promise<VoiceGatewayModel[]> {
  const [routes, link] = await Promise.all([
    prisma.gatewayModelRoute.findMany({
      where: {
        active: true,
        catalog: { active: true, gatewayPublished: true },
      },
      include: {
        catalog: { select: { displayName: true, canonicalKey: true } },
      },
    }),
    getGatewayLinkStatusForUser(userId),
  ]);

  const published = new Map(
    routes.map((r) => [
      r.modelKey,
      {
        name: r.catalog.displayName,
        providerKind: r.providerKind,
      },
    ]),
  );
  const bound = (link.boundKinds ?? []) as GatewayProviderKind[];
  const gatewayLinked = link.linked;

  return PRD_MODELS.map((item) => {
    const vendorKey = voiceVendorModelKey(item.modelId);
    const registered = published.get(vendorKey) ?? published.get(item.modelId);
    if (!registered) {
      return {
        ...item,
        enabled: false,
        reason: UNCONNECTED_REASON[item.modelId] ?? "Gateway 尚未登记",
      };
    }
    if (!gatewayLinked) {
      return {
        ...item,
        enabled: false,
        reason: "未关联 Gateway Key",
      };
    }
    if (!isVoiceDashscopeAsrModel(item.modelId) && !isVoiceOmniChatModel(item.modelId)) {
      return {
        ...item,
        enabled: false,
        reason: "转写通道待 Gateway 接入",
      };
    }
    if (!isGatewayProviderBound(bound, registered.providerKind)) {
      return {
        ...item,
        enabled: false,
        reason: "未配置密钥",
      };
    }
    return {
      ...item,
      enabled: true,
    };
  });
}

export function isVoiceAsrFiletransModel(modelId: string): boolean {
  return isVoiceDashscopeAsrModel(modelId) || isVoiceOmniChatModel(modelId);
}
