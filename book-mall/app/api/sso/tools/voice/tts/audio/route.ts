import { NextResponse } from "next/server";

import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";
import { getVoiceAudioByUrl } from "@/lib/voice/voice-oss";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  const fileUrl = new URL(request.url).searchParams.get("url")?.trim() || "";
  if (!fileUrl) {
    return NextResponse.json({ error: "缺少音频地址" }, { status: 400 });
  }

  try {
    const audio = await getVoiceAudioByUrl(auth.userId, fileUrl);
    if (!audio) {
      return NextResponse.json({ error: "朗读音频不存在" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(audio.buf), {
      status: 200,
      headers: {
        "Content-Type": audio.contentType,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "无法读取朗读音频" },
      { status: 502 },
    );
  }
}
