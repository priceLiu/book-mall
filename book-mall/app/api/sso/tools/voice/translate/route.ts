import { NextResponse } from "next/server";

import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";
import {
  translateVoiceText,
  VoiceTranslateError,
} from "@/lib/voice/voice-translate";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

function wantsTranslateStream(request: Request): boolean {
  const accept = (request.headers.get("accept") || "").toLowerCase();
  return accept.includes("text/event-stream") || accept.includes("application/x-ndjson");
}

function sseLine(payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  let body: {
    text?: string;
    sourceLang?: string;
    targetLang?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text = String(body.text ?? "").trim();
  const sourceLang = String(body.sourceLang ?? "auto").trim() || "auto";
  const targetLang = String(body.targetLang ?? "").trim();
  if (!text) {
    return NextResponse.json({ error: "text required" }, { status: 400 });
  }
  if (!targetLang) {
    return NextResponse.json({ error: "targetLang required" }, { status: 400 });
  }

  const run = () =>
    translateVoiceText({
      userId: auth.userId,
      text,
      sourceLang,
      targetLang,
    });

  if (!wantsTranslateStream(request)) {
    try {
      const result = await run();
      return NextResponse.json({
        code: 0,
        data: result,
      });
    } catch (e) {
      if (e instanceof VoiceTranslateError) {
        return NextResponse.json({ error: e.message }, { status: e.status });
      }
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "翻译失败" },
        { status: 502 },
      );
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(sseLine(payload)));
      };
      send({ event: "step", message: "正在翻译" });
      const heartbeat = setInterval(() => {
        send({ event: "step", message: "正在翻译" });
      }, 5000);
      try {
        const result = await run();
        send({ event: "done", code: 0, data: result });
      } catch (e) {
        const status = e instanceof VoiceTranslateError ? e.status : 502;
        const message =
          e instanceof VoiceTranslateError
            ? e.message
            : e instanceof Error
              ? e.message
              : "翻译失败";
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
