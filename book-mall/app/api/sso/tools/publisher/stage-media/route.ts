import { NextResponse } from "next/server";

import { stagePublisherMediaUrls } from "@/lib/publisher/publisher-stage-media";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export const dynamic = "force-dynamic";

/**
 * 发布前将图文/视频 URL 暂存到 Book OSS，供扩展 fetch（避免 localhost 不可达）。
 */
export async function POST(request: Request) {
  const auth = verifyToolsBearer(request);
  if (!auth.ok) return auth.res;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "请求体须为 JSON" }, { status: 400 });
  }

  const imageUrls = Array.isArray(body.imageUrls)
    ? body.imageUrls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
    : undefined;
  const videoUrl = typeof body.videoUrl === "string" ? body.videoUrl : undefined;

  if (!imageUrls?.length && !videoUrl?.trim()) {
    return NextResponse.json({ error: "缺少 imageUrls 或 videoUrl" }, { status: 400 });
  }

  try {
    const staged = await stagePublisherMediaUrls({
      userId: auth.userId,
      imageUrls,
      videoUrl,
    });
    return NextResponse.json({ ok: true, ...staged });
  } catch (e) {
    console.error("[publisher/stage-media] failed", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "暂存失败" },
      { status: 502 },
    );
  }
}