import { NextResponse } from "next/server";

import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import { GatewayV1AsrError } from "@/lib/gateway/gateway-v1-asr-service";
import { runGatewayV1AudioCaption } from "@/lib/gateway/gateway-v1-caption-service";
import {
  assignSpeakerGenders,
  parseCaptionerResult,
} from "@/lib/voice/voice-speaker-gender";
import { formatSpeakerTranscript } from "@/lib/voice/voice-speaker-transcript";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

type IncomingSegment = {
  startMs?: number;
  endMs?: number;
  text?: string;
  speakerId?: number;
};

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  let body: { fileUrl?: string; segments?: IncomingSegment[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const fileUrl = String(body.fileUrl ?? "").trim();
  const segments = Array.isArray(body.segments) ? body.segments : [];
  if (!fileUrl) {
    return NextResponse.json({ error: "fileUrl required" }, { status: 400 });
  }
  if (!segments.some((segment) => typeof segment.speakerId === "number")) {
    return NextResponse.json({
      code: 0,
      data: {
        transcript: formatSpeakerTranscript(
          segments.map((segment) => ({ text: String(segment.text ?? "") })),
        ),
        segments,
      },
    });
  }

  const gwAuth = await resolveGatewayAuthForBookUser(auth.userId);
  if (!gwAuth) {
    return NextResponse.json(
      { error: "未关联 Gateway Key", code: "GATEWAY_KEY_REQUIRED" },
      { status: 403 },
    );
  }

  try {
    const caption = await runGatewayV1AudioCaption({
      auth: gwAuth,
      fileUrl,
      logMeta: { clientPage: "voice/speakers", clientSource: "TOOL" },
    });
    const genders = assignSpeakerGenders(
      segments.map((segment) => ({
        startMs: Number(segment.startMs) || 0,
        endMs: Number(segment.endMs) || 0,
        speakerId: typeof segment.speakerId === "number" ? segment.speakerId : undefined,
      })),
      parseCaptionerResult(caption.result),
    );
    const labeled = segments.map((segment) => {
      const speakerId = typeof segment.speakerId === "number" ? segment.speakerId : undefined;
      const gender = speakerId == null ? undefined : genders.get(speakerId);
      return {
        startMs: Number(segment.startMs) || 0,
        endMs: Number(segment.endMs) || 0,
        text: String(segment.text ?? ""),
        ...(speakerId == null ? {} : { speakerId }),
        ...(gender ? { gender } : {}),
      };
    });
    return NextResponse.json({
      code: 0,
      data: {
        transcript: formatSpeakerTranscript(labeled, genders),
        segments: labeled,
        logId: caption.logId,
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
      { error: e instanceof Error ? e.message : "说话人识别失败" },
      { status: 502 },
    );
  }
}
