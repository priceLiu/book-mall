import { NextResponse } from "next/server";

import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";
import {
  translateVoiceText,
  VoiceTranslateError,
} from "@/lib/voice/voice-translate";

export const dynamic = "force-dynamic";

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

  try {
    const result = await translateVoiceText({
      userId: auth.userId,
      text,
      sourceLang,
      targetLang,
    });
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
