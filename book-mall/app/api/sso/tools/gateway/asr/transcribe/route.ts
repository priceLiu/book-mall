import { NextResponse } from "next/server";

import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import {
  GatewayV1AsrError,
  runGatewayV1AsrTranscribe,
} from "@/lib/gateway/gateway-v1-asr-service";
import {
  isVoiceAsrFiletransModel,
  isVoiceOmniChatModel,
  voiceInlineVendorModel,
  voiceModelSupportsDiarization,
  voiceVendorModelKey,
} from "@/lib/voice/voice-gateway-models";
import {
  transcribeVoiceOmniAudio,
  VoiceOmniTranscribeError,
} from "@/lib/voice/voice-omni-transcribe";
import { voiceAsrHintsForSourceLang } from "@/lib/voice/voice-asr-lang";
import { formatSpeakerTranscript } from "@/lib/voice/voice-speaker-transcript";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 240;

const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

function audioFormatOf(mime: string, filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".mp3") || mime.includes("mpeg")) return "mp3";
  if (lower.endsWith(".webm") || mime.includes("webm")) return "webm";
  if (lower.endsWith(".ogg") || mime.includes("ogg")) return "ogg";
  if (lower.endsWith(".m4a") || mime.includes("mp4")) return "m4a";
  return "wav";
}

async function readAsrInput(request: Request): Promise<
  | {
      fileUrl: string;
      model: string;
      audioBase64: string;
      mimeType: string;
      format: string;
      sampleRate?: number;
      diarization?: boolean;
      sourceLang?: string;
    }
  | NextResponse
> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: "无法读取音频" }, { status: 400 });
    }
    const file = form.get("audio");
    const model = String(form.get("modelId") ?? form.get("model") ?? "").trim();
    const sampleRaw = Number(form.get("sampleRate"));
    const diarizationRaw = String(form.get("diarization") ?? "").trim().toLowerCase();
    const sourceLang = String(form.get("sourceLang") ?? form.get("source_lang") ?? "").trim();
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "缺少录音文件" }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "录音内容无效" }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const mimeType = (file.type || "audio/wav").split(";")[0].trim() || "audio/wav";
    return {
      fileUrl: "",
      model,
      audioBase64: bytes.toString("base64"),
      mimeType,
      format: audioFormatOf(mimeType, file.name || ""),
      ...(Number.isFinite(sampleRaw) && sampleRaw > 0 ? { sampleRate: sampleRaw } : {}),
      ...(diarizationRaw === "0" || diarizationRaw === "false"
        ? { diarization: false }
        : diarizationRaw === "1" || diarizationRaw === "true"
          ? { diarization: true }
          : {}),
      ...(sourceLang ? { sourceLang } : {}),
    };
  }

  let body: {
    fileUrl?: string;
    audioUrl?: string;
    model?: string;
    modelId?: string;
    modelKey?: string;
    diarization?: boolean;
    sourceLang?: string;
    source_lang?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  return {
    fileUrl: String(body.fileUrl ?? body.audioUrl ?? "").trim(),
    model: String(body.model ?? body.modelId ?? body.modelKey ?? "").trim(),
    audioBase64: "",
    mimeType: "audio/wav",
    format: "wav",
    ...(typeof body.diarization === "boolean" ? { diarization: body.diarization } : {}),
    ...(String(body.sourceLang ?? body.source_lang ?? "").trim()
      ? { sourceLang: String(body.sourceLang ?? body.source_lang ?? "").trim() }
      : {}),
  };
}

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  const input = await readAsrInput(request);
  if (input instanceof NextResponse) return input;

  const model = input.model;
  if (!input.fileUrl && !input.audioBase64) {
    return NextResponse.json({ error: "fileUrl required" }, { status: 400 });
  }
  if (!model) {
    return NextResponse.json({ error: "model required" }, { status: 400 });
  }
  if (!isVoiceAsrFiletransModel(model)) {
    return NextResponse.json(
      { error: "该模型尚未接入 Gateway 转写通道", code: "MODEL_UNAVAILABLE" },
      { status: 400 },
    );
  }
  const vendorModel = input.audioBase64 ? voiceInlineVendorModel(model) : null;
  if (input.audioBase64 && !vendorModel && !isVoiceOmniChatModel(model)) {
    return NextResponse.json(
      { error: "该模型需要先上传后再识别", code: "URL_REQUIRED" },
      { status: 400 },
    );
  }

  const gwAuth = await resolveGatewayAuthForBookUser(auth.userId);
  if (!gwAuth) {
    return NextResponse.json(
      { error: "未关联 Gateway Key", code: "GATEWAY_KEY_REQUIRED" },
      { status: 403 },
    );
  }

  if (isVoiceOmniChatModel(model)) {
    try {
      const result = await transcribeVoiceOmniAudio({
        userId: auth.userId,
        modelId: model,
        fileUrl: input.fileUrl,
        audioBase64: input.audioBase64,
        mimeType: input.mimeType,
      });
      return NextResponse.json({
        code: 0,
        data: {
          transcript: result.transcript,
          segments: result.segments,
          noSpeech: result.noSpeech,
          logId: result.logId,
          modelId: result.modelId,
        },
      });
    } catch (e) {
      if (e instanceof VoiceOmniTranscribeError) {
        return NextResponse.json(
          { error: e.message, logId: e.logId },
          { status: e.status },
        );
      }
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "ASR failed" },
        { status: 502 },
      );
    }
  }

  const calledModel = vendorModel || voiceVendorModelKey(model);
  const diarizationEnabled =
    input.diarization === false ? false : voiceModelSupportsDiarization(calledModel);
  const langHints = voiceAsrHintsForSourceLang(input.sourceLang || "auto");
  try {
    const result = await runGatewayV1AsrTranscribe({
      auth: gwAuth,
      fileUrl: input.fileUrl,
      audioBase64: input.audioBase64,
      audioMimeType: input.mimeType,
      audioFormat: input.format,
      sampleRate: input.sampleRate,
      model: calledModel,
      diarizationEnabled,
      keepDialect: langHints.keepDialect && !diarizationEnabled,
      language: langHints.qwen3Language,
      languageHints: langHints.languageHints,
      logMeta: { clientPage: "voice/transcribe", clientSource: "TOOL" },
    });
    const transcript =
      input.diarization === false
        ? result.segments
            .map((segment) => segment.text.trim())
            .filter(Boolean)
            .join("")
        : formatSpeakerTranscript(result.segments);
    return NextResponse.json({
      code: 0,
      data: {
        transcript,
        segments: result.segments,
        noSpeech: result.noSpeech,
        logId: result.logId,
        modelId: calledModel,
      },
    });
  } catch (e) {
    if (e instanceof GatewayV1AsrError) {
      return NextResponse.json(
        { error: e.message, logId: e.logId },
        { status: e.status },
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "ASR failed" },
      { status: 502 },
    );
  }
}
