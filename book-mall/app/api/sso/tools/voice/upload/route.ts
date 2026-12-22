import { NextResponse } from "next/server";

import { uploadVoiceAudioBuffer } from "@/lib/voice/voice-oss";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";

const MAX_BYTES = 20 * 1024 * 1024;

function extForAudio(mime: string, filename: string): string {
  const base = mime.split(";")[0].trim().toLowerCase();
  if (base === "audio/wav" || base === "audio/x-wav" || base === "audio/wave") {
    return "wav";
  }
  if (base === "audio/mpeg" || base === "audio/mp3") return "mp3";
  if (base === "audio/webm") return "webm";
  if (base === "audio/ogg") return "ogg";
  if (base === "audio/mp4" || base === "audio/m4a") return "m4a";
  const lower = filename.toLowerCase();
  if (lower.endsWith(".wav")) return "wav";
  if (lower.endsWith(".mp3")) return "mp3";
  if (lower.endsWith(".webm")) return "webm";
  if (lower.endsWith(".ogg")) return "ogg";
  if (lower.endsWith(".m4a")) return "m4a";
  return "wav";
}

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "无法读取上传内容" }, { status: 400 });
  }

  const file = form.get("audio");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "缺少录音文件" }, { status: 400 });
  }
  if (file.size <= 0) {
    return NextResponse.json({ error: "录音内容为空" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "录音文件超过 20MB" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const contentType = file.type || "audio/wav";
  const ext = extForAudio(contentType, file.name || "");

  try {
    const uploaded = await uploadVoiceAudioBuffer({
      userId: auth.userId,
      buf,
      contentType,
      ext,
    });
    return NextResponse.json({
      code: 0,
      data: {
        fileUrl: uploaded.fileUrl,
        objectKey: uploaded.objectKey,
        sizeBytes: buf.length,
        format: ext,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "OSS 上传失败" },
      { status: 502 },
    );
  }
}
