import { NextResponse } from "next/server";

import { deleteVoiceRecord, getVoiceRecord, sanitizeVoiceId } from "@/lib/voice/voice-oss";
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
    const record = await getVoiceRecord(auth.userId, recordId);
    if (!record) {
      return NextResponse.json({ error: "录音不存在" }, { status: 404 });
    }
    return NextResponse.json({ code: 0, data: record });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "读取历史失败" },
      { status: 502 },
    );
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  const { id } = await ctx.params;
  const recordId = sanitizeVoiceId(id);
  if (!recordId) {
    return NextResponse.json({ error: "无效的记录 ID" }, { status: 400 });
  }

  try {
    const deleted = await deleteVoiceRecord(auth.userId, recordId);
    if (!deleted) {
      return NextResponse.json({ error: "录音不存在" }, { status: 404 });
    }
    return NextResponse.json({ code: 0, data: { id: recordId, deleted: true } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "删除失败" },
      { status: 502 },
    );
  }
}
