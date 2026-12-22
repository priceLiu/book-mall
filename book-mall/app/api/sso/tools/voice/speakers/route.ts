import { NextResponse } from "next/server";

import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import {
  GatewayV1AsrError,
  runGatewayV1AsrTranscribe,
} from "@/lib/gateway/gateway-v1-asr-service";
import { runGatewayV1AudioCaption } from "@/lib/gateway/gateway-v1-caption-service";
import { FUN_ASR_MODEL } from "@/lib/gateway/dashscope-client";
import { alignSpeakerIds } from "@/lib/voice/voice-speaker-align";
import {
  assignSpeakerGenders,
  parseCaptionerResult,
  type CaptionAnnotation,
} from "@/lib/voice/voice-speaker-gender";
import { formatSpeakerTranscript } from "@/lib/voice/voice-speaker-transcript";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type IncomingSegment = {
  startMs?: number;
  endMs?: number;
  text?: string;
  speakerId?: number;
};

type TimedSegment = {
  startMs: number;
  endMs: number;
  text: string;
  speakerId?: number;
};

function normalizeSegments(segments: IncomingSegment[]): TimedSegment[] {
  return segments.map((segment) => ({
    startMs: Number(segment.startMs) || 0,
    endMs: Number(segment.endMs) || 0,
    text: String(segment.text ?? ""),
    ...(typeof segment.speakerId === "number" ? { speakerId: segment.speakerId } : {}),
  }));
}

function applySpeakerIds(
  segments: TimedSegment[],
  speakerIds: Array<number | undefined>,
): TimedSegment[] {
  return segments.map((segment, index) => {
    const speakerId = speakerIds[index];
    return {
      startMs: segment.startMs,
      endMs: segment.endMs,
      text: segment.text,
      ...(typeof speakerId === "number" ? { speakerId } : {}),
    };
  });
}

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

  const timed = normalizeSegments(segments);
  let captionLogId = "";
  let annotation: CaptionAnnotation = { speakers: [], segments: [] };

  try {
    const caption = await runGatewayV1AudioCaption({
      auth: gwAuth,
      fileUrl,
      logMeta: { clientPage: "voice/speakers", clientSource: "TOOL" },
    });
    captionLogId = caption.logId;
    annotation = parseCaptionerResult(caption.result);
  } catch (e) {
    if (e instanceof GatewayV1AsrError && (e.status === 401 || e.status === 403)) {
      return NextResponse.json(
        { error: e.message, logId: e.logId },
        { status: e.status },
      );
    }
  }

  let aligned = alignSpeakerIds(
    timed,
    annotation.segments.map((segment) => ({
      startMs: segment.startMs,
      endMs: segment.endMs,
      speakerKey: segment.speakerIndex,
    })),
  );
  let identitySource: "caption" | "fun-asr" | "asr" = aligned.suitable ? "caption" : "asr";

  if (!aligned.suitable) {
    try {
      const diarized = await runGatewayV1AsrTranscribe({
        auth: gwAuth,
        fileUrl,
        model: FUN_ASR_MODEL,
        diarizationEnabled: true,
        maxWaitMs: 120_000,
        logMeta: { clientPage: "voice/speakers", clientSource: "TOOL" },
      });
      const fallback = alignSpeakerIds(
        timed,
        diarized.segments
          .filter((segment) => typeof segment.speakerId === "number")
          .map((segment) => ({
            startMs: segment.startMs,
            endMs: segment.endMs,
            speakerKey: `FUN_${segment.speakerId}`,
          })),
      );
      if (fallback.suitable) {
        aligned = fallback;
        identitySource = "fun-asr";
      }
    } catch (e) {
      if (e instanceof GatewayV1AsrError && (e.status === 401 || e.status === 403)) {
        return NextResponse.json(
          { error: e.message, logId: e.logId },
          { status: e.status },
        );
      }
    }
  }

  const identified = aligned.suitable ? applySpeakerIds(timed, aligned.speakerIds) : timed;
  const genders = assignSpeakerGenders(identified, annotation);
  const labeled = identified.map((segment) => {
    const gender =
      typeof segment.speakerId === "number" ? genders.get(segment.speakerId) : undefined;
    return {
      ...segment,
      ...(gender ? { gender } : {}),
    };
  });

  return NextResponse.json({
    code: 0,
    data: {
      transcript: formatSpeakerTranscript(labeled, genders),
      segments: labeled,
      logId: captionLogId,
      identitySource,
    },
  });
}
