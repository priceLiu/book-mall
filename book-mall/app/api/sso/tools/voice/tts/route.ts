import { NextResponse } from "next/server";

import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";
import { getVoiceRecord } from "@/lib/voice/voice-oss";
import { synthesizeAndSaveTranslationAudio, VoiceTtsError } from "@/lib/voice/voice-tts";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

function sseLine(payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  let body: { text?: string; lang?: string; recordId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const recordId = String(body.recordId ?? "").trim();
  let text = String(body.text ?? "").trim();
  let lang = String(body.lang ?? "").trim();
  if (recordId) {
    const record = await getVoiceRecord(auth.userId, recordId);
    if (!record) {
      return NextResponse.json({ error: "录音不存在" }, { status: 404 });
    }
    if (!text) text = String(record.translation_text ?? "").trim();
    if (!lang) lang = String(record.target_lang ?? "zh").trim();
  }
  if (!lang || lang === "original") lang = "zh";
  if (!text) {
    return NextResponse.json({ error: "译文为空" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(sseLine(payload)));
      };
      send({ event: "step", message: "正在保存译文语音" });
      const heartbeat = setInterval(() => {
        send({ event: "step", message: "正在保存译文语音" });
      }, 5000);
      try {
        const saved = await synthesizeAndSaveTranslationAudio({
          userId: auth.userId,
          text,
          lang,
          recordId: recordId || undefined,
        });
        send({
          event: "done",
          code: 0,
          fileUrl: saved.fileUrl,
          contentType: saved.contentType,
          modelKey: saved.modelKey,
          voiceKey: saved.voiceKey,
        });
      } catch (e) {
        const status = e instanceof VoiceTtsError ? e.status : 502;
        const message =
          e instanceof VoiceTtsError
            ? e.message
            : e instanceof Error
              ? e.message
              : "朗读失败";
        send({ event: "error", code: status, message });
      } finally {
        clearInterval(heartbeat);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
