import { NextResponse } from "next/server";

import { createPin } from "@/lib/ai-space/ai-space-pin-service";
import { createAiSpaceVideoMaterial } from "@/lib/ai-space/ai-space-video-material-service";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";
import { uploadWorkbenchBuffer } from "@/lib/workbench/workbench-oss";

export const dynamic = "force-dynamic";

function extVideo(mime: string, name: string): string {
  const base = mime.split(";")[0].trim().toLowerCase();
  if (base === "video/mp4") return "mp4";
  if (base === "video/quicktime") return "mov";
  if (base === "video/webm") return "webm";
  const lower = name.toLowerCase();
  if (lower.endsWith(".mp4")) return "mp4";
  if (lower.endsWith(".mov")) return "mov";
  if (lower.endsWith(".webm")) return "webm";
  return "mp4";
}

function extImage(mime: string, name: string): string {
  const base = mime.split(";")[0].trim().toLowerCase();
  if (base === "image/jpeg") return "jpg";
  if (base === "image/png") return "png";
  if (base === "image/webp") return "webp";
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".webp")) return "webp";
  return "jpg";
}

export async function POST(request: Request) {
  const auth = verifyToolsBearer(request);
  if (!auth.ok) return auth.res;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "无法读取上传内容" }, { status: 400 });
  }

  const video = form.get("video");
  if (!(video instanceof File) || video.size <= 0) {
    return NextResponse.json({ error: "缺少视频文件" }, { status: 400 });
  }

  const title =
    (typeof form.get("title") === "string" ? String(form.get("title")).trim() : "") ||
    "XXAI 成片";
  const durationRaw = Number(form.get("durationSec"));
  const durationSec =
    Number.isFinite(durationRaw) && durationRaw > 0 ? Math.round(durationRaw) : 0;

  const poster = form.get("poster");
  const projectId =
    typeof form.get("projectId") === "string" ? String(form.get("projectId")).trim() : "";
  const versionN = Number(form.get("versionN"));

  try {
    const videoBuf = Buffer.from(await video.arrayBuffer());
    const videoUrl = await uploadWorkbenchBuffer({
      userId: auth.userId,
      kind: "video",
      buf: videoBuf,
      contentType: video.type || "video/mp4",
      ext: extVideo(video.type || "", video.name || ""),
    });

    let posterUrl: string | null = null;
    if (poster instanceof File && poster.size > 0) {
      const posterBuf = Buffer.from(await poster.arrayBuffer());
      posterUrl = await uploadWorkbenchBuffer({
        userId: auth.userId,
        kind: "image",
        buf: posterBuf,
        contentType: poster.type || "image/jpeg",
        ext: extImage(poster.type || "", poster.name || ""),
      });
    }

    const material = await createAiSpaceVideoMaterial({
      userId: auth.userId,
      name: title.slice(0, 120),
      category: "compose",
      videoUrl,
      durationSec,
      sourceKind: "upload",
      meta: {
        workbench: true,
        ...(projectId ? { projectId } : {}),
        ...(Number.isFinite(versionN) ? { versionN } : {}),
        ...(posterUrl ? { posterUrl } : {}),
      },
    });

    await createPin({
      userId: auth.userId,
      sourceType: "ai_space_video",
      sourceId: material.id,
      sourceApp: "workbench",
      caption: title.slice(0, 120),
    });

    return NextResponse.json({
      ok: true,
      videoUrl,
      posterUrl,
      materialId: material.id,
    });
  } catch (e) {
    console.error("[workbench/deliverables] POST failed", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "入库失败" },
      { status: 502 },
    );
  }
}