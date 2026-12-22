import { NextResponse } from "next/server";

import { listVoiceRecords, saveVoiceRecord } from "@/lib/voice/voice-oss";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  const url = new URL(request.url);
  const page = Math.max(Number(url.searchParams.get("page") || 1) || 1, 1);
  const size = Math.min(Math.max(Number(url.searchParams.get("size") || 20) || 20, 1), 50);

  try {
    const items = await listVoiceRecords(auth.userId, page, size);
    return NextResponse.json({ code: 0, data: { items, page, size } });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "读取历史失败" },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const record = await saveVoiceRecord(auth.userId, body);
    return NextResponse.json({ code: 0, data: record });
  } catch (e) {
    const message = e instanceof Error ? e.message : "保存历史失败";
    const status = /缺少|无效|过大/.test(message) ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
