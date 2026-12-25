import { prisma } from "@/lib/prisma";
import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import {
  GatewayV1ChatError,
  runGatewayV1ChatCompletions,
} from "@/lib/gateway/gateway-v1-chat-service";

const PREFERRED_CHAT_MODELS = [
  "qwen3.5-flash",
  "qwen3.6-flash",
  "qwen3.5-plus",
  "deepseek-chat",
  "deepseek-v4-flash",
];

const LANG_LABEL: Record<string, string> = {
  zh: "简体中文",
  "zh-TW": "繁体中文",
  en: "英语",
  ja: "日语",
  ko: "韩语",
  yue: "粤语",
  sichuan: "四川话",
  shanghai: "上海话",
  minnan: "闽南语",
  beijing: "北京话",
  fr: "法语",
  de: "德语",
  es: "西班牙语",
  pt: "葡萄牙语",
  it: "意大利语",
  ru: "俄语",
  ar: "阿拉伯语",
  hi: "印地语",
  th: "泰语",
  vi: "越南语",
  id: "印尼语",
  ms: "马来语",
  tr: "土耳其语",
  nl: "荷兰语",
  pl: "波兰语",
  sv: "瑞典语",
  da: "丹麦语",
  fi: "芬兰语",
  no: "挪威语",
  cs: "捷克语",
  el: "希腊语",
  he: "希伯来语",
  hu: "匈牙利语",
  ro: "罗马尼亚语",
  uk: "乌克兰语",
  bn: "孟加拉语",
  fa: "波斯语",
  ur: "乌尔都语",
  ta: "泰米尔语",
  fil: "菲律宾语",
  my: "缅甸语",
  km: "高棉语",
  lo: "老挝语",
  mn: "蒙古语",
  kk: "哈萨克语",
  uz: "乌兹别克语",
  sw: "斯瓦希里语",
  af: "南非荷兰语",
  ca: "加泰罗尼亚语",
  sk: "斯洛伐克语",
  sl: "斯洛文尼亚语",
  hr: "克罗地亚语",
  sr: "塞尔维亚语",
  bg: "保加利亚语",
  lt: "立陶宛语",
  lv: "拉脱维亚语",
  et: "爱沙尼亚语",
  is: "冰岛语",
  ga: "爱尔兰语",
  cy: "威尔士语",
  sq: "阿尔巴尼亚语",
  ka: "格鲁吉亚语",
  hy: "亚美尼亚语",
  az: "阿塞拜疆语",
  ne: "尼泊尔语",
  si: "僧伽罗语",
  am: "阿姆哈拉语",
  auto: "原文语言",
};

const DIALECT_WRITE_HINT: Record<string, string> = {
  yue: "请用粤语书写，保留粤语用词和语气，不要改写成普通话。",
  sichuan: "请用四川话书写，保留四川话用词和语气，不要改写成普通话。",
  shanghai: "请用上海话书写，保留上海话用词和语气，不要改写成普通话。",
  minnan: "请用闽南语书写，保留闽南语用词和语气，不要改写成普通话。",
  beijing: "请用北京话书写，保留北京话用词和语气，不要改写成普通话。",
};

export class VoiceTranslateError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "VoiceTranslateError";
    this.status = status;
  }
}

async function pickTranslateModelKey(): Promise<string> {
  const rows = await prisma.gatewayModelRoute.findMany({
    where: {
      active: true,
      catalog: { active: true, gatewayPublished: true, requestKind: "CHAT" },
    },
    select: { modelKey: true },
  });
  const published = new Set(rows.map((r) => r.modelKey));
  const preferred = PREFERRED_CHAT_MODELS.find((key) => published.has(key));
  if (preferred) return preferred;
  const first = rows[0]?.modelKey?.trim();
  if (!first) {
    throw new VoiceTranslateError(503, "Gateway 尚未登记可用的翻译模型");
  }
  return first;
}

/** 翻译不需要推理过程；Qwen3.5/3.6 与 DeepSeek V4 默认开思考，短句也会多等几十秒。 */
export function translateChatParams(modelKey: string): Record<string, unknown> {
  const m = modelKey.trim().toLowerCase();
  if (m.startsWith("deepseek-v4") || m === "deepseek-reasoner") {
    return { enable_thinking: false, thinking_mode: "disabled" };
  }
  return { enable_thinking: false };
}

const SOURCE_SPEAKER_LABEL_RE = /^(男\s*\d+|女\s*\d+|说话人\s*\d+)$/;
const TRANSLATED_SPEAKER_LABEL_RE =
  /^(男\s*\d+|女\s*\d+|说话人\s*\d+|male\s*\d+|female\s*\d+|speaker\s*\d+|man\s*\d+|woman\s*\d+)$/i;

/** 关闭思考后，模型更容易把「男1」译成 Male 1；按原文顺序改回原标签。 */
export function restoreSpeakerLabels(source: string, translation: string): string {
  const sourceLabels = source
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => SOURCE_SPEAKER_LABEL_RE.test(line));
  if (sourceLabels.length === 0) return translation;

  let index = 0;
  return translation
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (index < sourceLabels.length && TRANSLATED_SPEAKER_LABEL_RE.test(trimmed)) {
        const restored = sourceLabels[index];
        index += 1;
        return restored ?? line;
      }
      return line;
    })
    .join("\n");
}

function extractChatText(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = parsed.choices?.[0]?.message?.content;
    if (typeof content === "string") return content.trim();
    if (Array.isArray(content)) {
      return content
        .map((part) =>
          typeof part === "string"
            ? part
            : part && typeof part === "object" && "text" in part
              ? String((part as { text?: unknown }).text ?? "")
              : "",
        )
        .join("")
        .trim();
    }
  } catch {
    /* ignore */
  }
  return "";
}

export async function translateVoiceText(opts: {
  userId: string;
  text: string;
  sourceLang: string;
  targetLang: string;
}): Promise<{ translation: string; modelKey: string; logId: string }> {
  const text = opts.text.trim();
  if (!text) {
    throw new VoiceTranslateError(400, "原文为空，无法翻译");
  }
  const targetLang = opts.targetLang.trim();
  if (!targetLang || targetLang === "original") {
    return { translation: text, modelKey: "", logId: "" };
  }
  if (opts.sourceLang !== "auto" && opts.sourceLang === targetLang) {
    return { translation: text, modelKey: "", logId: "" };
  }

  const gwAuth = await resolveGatewayAuthForBookUser(opts.userId);
  if (!gwAuth) {
    throw new VoiceTranslateError(403, "未关联 Gateway Key");
  }

  const modelKey = await pickTranslateModelKey();
  const targetLabel = LANG_LABEL[targetLang] ?? targetLang;
  const sourceLabel = LANG_LABEL[opts.sourceLang] ?? "原文语言";
  const dialectHint = DIALECT_WRITE_HINT[targetLang] ?? "";
  const maxTokens = Math.min(16384, Math.max(2048, Math.ceil(text.length * 2)));

  try {
    const result = await runGatewayV1ChatCompletions({
      auth: gwAuth,
      body: {
        model: modelKey,
        temperature: 0.2,
        max_tokens: maxTokens,
        ...translateChatParams(modelKey),
        messages: [
          {
            role: "system",
            content:
              "你是翻译引擎。只输出译文正文，不要解释、不要引号、不要附加原文。若原文含「男1」「女1」「说话人 1」等说话人标记，必须原样保留这些汉字标记和原有分段，禁止译成 Male、Female、Speaker 或其他语言。",
          },
          {
            role: "user",
            content: `将下面文本从${sourceLabel}翻译成${targetLabel}。${dialectHint}\n\n${text}`,
          },
        ],
      },
      logMeta: { clientPage: "voice/translate", clientSource: "TOOL" },
    });
    if (result.status < 200 || result.status >= 300) {
      throw new VoiceTranslateError(502, "翻译失败");
    }
    const translation = restoreSpeakerLabels(text, extractChatText(result.text));
    if (!translation) {
      throw new VoiceTranslateError(502, "翻译结果为空");
    }
    return { translation, modelKey, logId: result.logId };
  } catch (e) {
    if (e instanceof VoiceTranslateError) throw e;
    if (e instanceof GatewayV1ChatError) {
      throw new VoiceTranslateError(e.status, e.message);
    }
    throw new VoiceTranslateError(
      502,
      e instanceof Error ? e.message : "翻译失败",
    );
  }
}
