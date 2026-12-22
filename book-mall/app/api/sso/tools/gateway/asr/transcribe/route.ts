import { NextResponse } from "next/server";

import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import {
  GatewayV1AsrError,
  runGatewayV1AsrTranscribe,
} from "@/lib/gateway/gateway-v1-asr-service";
import { isVoiceAsrFiletransModel } from "@/lib/voice/voice-gateway-models";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  let body: {
    fileUrl?: string;
    audioUrl?: string;
    model?: string;
    modelId?: string;
    modelKey?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const fileUrl = String(body.fileUrl ?? body.audioUrl ?? "").trim();
  const model = String(body.model ?? body.modelId ?? body.modelKey ?? "").trim();
  if (!fileUrl) {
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

  const gwAuth = await resolveGatewayAuthForBookUser(auth.userId);
  if (!gwAuth) {
    return NextResponse.json(
      { error: "未关联 Gateway Key", code: "GATEWAY_KEY_REQUIRED" },
      { status: 403 },
    );
  }

  try {
    const result = await runGatewayV1AsrTranscribe({
      auth: gwAuth,
      fileUrl,
      model,
      logMeta: { clientPage: "voice/transcribe", clientSource: "TOOL" },
    });
    const transcript = result.segments
      .map((s) => s.text.trim())
      .filter(Boolean)
      .join("");
    return NextResponse.json({
      code: 0,
      data: {
        transcript,
        segments: result.segments,
        noSpeech: result.noSpeech,
        logId: result.logId,
        modelId: model,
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
