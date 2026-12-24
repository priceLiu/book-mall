import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import {
  GatewayV1ChatError,
  runGatewayV1ChatCompletions,
} from "@/lib/gateway/gateway-v1-chat-service";
import { voiceVendorModelKey } from "@/lib/voice/voice-gateway-models";

export class VoiceOmniTranscribeError extends Error {
  readonly status: number;
  readonly logId?: string;
  constructor(status: number, message: string, logId?: string) {
    super(message);
    this.name = "VoiceOmniTranscribeError";
    this.status = status;
    this.logId = logId;
  }
}

function audioFormatOf(mime: string, fileUrl: string): string {
  const lower = `${mime} ${fileUrl}`.toLowerCase();
  if (lower.includes("mpeg") || lower.includes(".mp3")) return "mp3";
  if (lower.includes("webm")) return "webm";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4") || lower.includes("m4a")) return "m4a";
  return "wav";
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

export async function transcribeVoiceOmniAudio(opts: {
  userId: string;
  modelId: string;
  fileUrl?: string;
  audioBase64?: string;
  mimeType?: string;
}): Promise<{
  transcript: string;
  segments: Array<{ startMs: number; endMs: number; text: string }>;
  noSpeech: boolean;
  logId: string;
  modelId: string;
}> {
  const vendorModel = voiceVendorModelKey(opts.modelId);
  const fileUrl = opts.fileUrl?.trim() || "";
  const audioBase64 = opts.audioBase64?.trim() || "";
  if (!fileUrl && !audioBase64) {
    throw new VoiceOmniTranscribeError(400, "缺少录音");
  }

  const gwAuth = await resolveGatewayAuthForBookUser(opts.userId);
  if (!gwAuth) {
    throw new VoiceOmniTranscribeError(403, "未关联 Gateway Key");
  }

  const mime = (opts.mimeType || "audio/wav").split(";")[0].trim() || "audio/wav";
  const format = audioFormatOf(mime, fileUrl);
  const data = fileUrl
    ? fileUrl
    : audioBase64.startsWith("data:")
      ? audioBase64
      : `data:${mime};base64,${audioBase64}`;

  try {
    const result = await runGatewayV1ChatCompletions({
      auth: gwAuth,
      body: {
        model: vendorModel,
        modalities: ["text"],
        messages: [
          {
            role: "user",
            content: [
              {
                type: "input_audio",
                input_audio: { data, format },
              },
              {
                type: "text",
                text: "请把这段音频完整转写成原文。只输出转写文本，不要解释，不要翻译。",
              },
            ],
          },
        ],
      },
      logMeta: { clientPage: "voice/transcribe", clientSource: "TOOL" },
    });
    if (result.status < 200 || result.status >= 300) {
      throw new VoiceOmniTranscribeError(502, "转写失败", result.logId);
    }
    const transcript = extractChatText(result.text);
    return {
      transcript,
      segments: transcript
        ? [{ startMs: 0, endMs: 3000, text: transcript }]
        : [],
      noSpeech: !transcript,
      logId: result.logId,
      modelId: vendorModel,
    };
  } catch (e) {
    if (e instanceof VoiceOmniTranscribeError) throw e;
    if (e instanceof GatewayV1ChatError) {
      throw new VoiceOmniTranscribeError(e.status, e.message);
    }
    throw new VoiceOmniTranscribeError(
      502,
      e instanceof Error ? e.message : "转写失败",
    );
  }
}
