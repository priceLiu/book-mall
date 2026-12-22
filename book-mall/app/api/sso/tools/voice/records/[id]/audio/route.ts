import { NextResponse } from "next/server";

import { getVoiceAudioObject, sanitizeVoiceId } from "@/lib/voice/voice-oss";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  const { id } = await ctx.params;
  const recordId = sanitizeVoiceId(id);
  if (!recordId) {
    return NextResponse.json({ error: "无效的记录 ID" }, { status: 400 });
  }

  try {
    const audio = await getVoiceAudioObject(auth.userId, recordId);
    if (!audio) {
      return NextResponse.json({ error: "录音不存在" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(audio.buf), {
      status: 200,
      headers: {
        "Content-Type": audio.contentType,
        "Content-Length": String(audio.buf.byteLength),
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=60",
        "Accept-Ranges": "bytes",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "无法读取源录音" },
      { status: 502 },
    );
  }
}
