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
  en: "英语",
  ja: "日语",
  ko: "韩语",
  yue: "粤语",
  auto: "原文语言",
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

  try {
    const result = await runGatewayV1ChatCompletions({
      auth: gwAuth,
      body: {
        model: modelKey,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "你是翻译引擎。只输出译文正文，不要解释、不要引号、不要附加原文。",
          },
          {
            role: "user",
            content: `将下面文本从${sourceLabel}翻译成${targetLabel}：\n\n${text}`,
          },
        ],
      },
      logMeta: { clientPage: "voice/translate", clientSource: "TOOL" },
    });
    if (result.status < 200 || result.status >= 300) {
      throw new VoiceTranslateError(502, "翻译失败");
    }
    const translation = extractChatText(result.text);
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
