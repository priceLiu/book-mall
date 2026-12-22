import { prisma } from "@/lib/prisma";
import { getGatewayLinkStatusForUser } from "@/lib/gateway/book-gateway-link";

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

const PRD_MODELS: Array<Omit<VoiceGatewayModel, "enabled" | "reason">> = [
  { modelId: "funasr", name: "FunASR", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en", "ja"], features: ["translate"] },
  { modelId: "whisper", name: "Whisper", category: "asr", deployType: "open_source", supportedLangs: ["zh", "en", "ja", "ko"], features: ["translate"] },
  { modelId: "qwen-audio-3.1-asr-flash", name: "Qwen Audio 3.1 ASR · 说话人分离", category: "asr", deployType: "closed_api", supportedLangs: ["zh", "en", "ja", "ko", "yue"], features: ["translate", "diarization"] },
  { modelId: "qwen-audio-3.1-asr-flash-filetrans", name: "Qwen Audio 3.1 ASR · 长音频", category: "asr", deployType: "closed_api", supportedLangs: ["zh", "en", "ja", "ko", "yue"], features: ["translate", "diarization"] },
  { modelId: "qwen3-asr-flash-filetrans", name: "Qwen3 ASR Flash Filetrans", category: "asr", deployType: "closed_api", supportedLangs: ["zh", "en", "ja", "ko", "yue"], features: ["translate"] },
  { modelId: "qwen3-asr-flash", name: "Qwen3 ASR Flash", category: "asr", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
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
  { modelId: "aliyun-nls-asr", name: "阿里云语音服务", category: "cloud", deployType: "closed_api", supportedLangs: ["zh", "en"], features: ["translate"] },
  { modelId: "assemblyai", name: "AssemblyAI", category: "cloud", deployType: "closed_api", supportedLangs: ["en"], features: [] },
];

const ASR_FILETRANS_KEYS = new Set([
  "qwen-audio-3.1-asr-flash",
  "qwen-audio-3.1-asr-flash-filetrans",
  "qwen3-asr-flash-filetrans",
  "qwen3-asr-flash",
]);

export function voiceModelSupportsDiarization(modelId: string): boolean {
  const key = modelId.trim();
  return key === "qwen-audio-3.1-asr-flash" || key === "qwen-audio-3.1-asr-flash-filetrans";
}

/** 录音不超过 5 分钟时，用可直接接收音频内容的模型，识别不必等上传完成。 */
export function voiceInlineVendorModel(modelId: string): string | null {
  const key = modelId.trim();
  if (key === "qwen-audio-3.1-asr-flash" || key === "qwen-audio-3.1-asr-flash-filetrans") {
    return "qwen-audio-3.1-asr-flash";
  }
  return null;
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
  const bound = new Set(link.boundKinds ?? []);
  const gatewayLinked = link.linked;

  return PRD_MODELS.map((item) => {
    const registered = published.get(item.modelId);
    if (!registered) {
      return {
        ...item,
        enabled: false,
        reason: "Gateway 尚未登记",
      };
    }
    if (!gatewayLinked) {
      return {
        ...item,
        name: registered.name || item.name,
        enabled: false,
        reason: "未关联 Gateway Key",
      };
    }
    if (!ASR_FILETRANS_KEYS.has(item.modelId)) {
      return {
        ...item,
        name: registered.name || item.name,
        enabled: false,
        reason: "转写通道待 Gateway 接入",
      };
    }
    if (!bound.has(registered.providerKind) && !bound.has("DASHSCOPE")) {
      return {
        ...item,
        name: registered.name || item.name,
        enabled: false,
        reason: "未配置密钥",
      };
    }
    return {
      ...item,
      name: registered.name || item.name,
      enabled: true,
    };
  });
}

export function isVoiceAsrFiletransModel(modelId: string): boolean {
  return ASR_FILETRANS_KEYS.has(modelId.trim());
}
