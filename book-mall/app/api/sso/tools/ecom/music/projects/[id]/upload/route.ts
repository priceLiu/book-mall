import { ecomJson } from "@/lib/ecom/ecom-gateway-log-capture";
import { inferEcomFirstOriginFromUpload } from "@/lib/ecom/ecom-first-origin";
import { uploadEcomMusicAudio } from "@/lib/ecom/ecom-music-service";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const { id } = await ctx.params;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return ecomJson({ error: "无效表单" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof Blob)) {
    return ecomJson({ error: "缺少 file" }, { status: 400 });
  }
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const contentType =
      typeof file.type === "string" && file.type.trim()
        ? file.type
        : "audio/mpeg";
    const firstOrigin =
      (typeof form.get("firstOrigin") === "string"
        ? String(form.get("firstOrigin"))
        : undefined) ?? inferEcomFirstOriginFromUpload();
    const result = await uploadEcomMusicAudio({
      userId: auth.userId,
      projectId: id,
      buf,
      contentType,
      firstOrigin,
    });
    return ecomJson(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "上传失败";
    return ecomJson({ error: msg }, { status: 400 });
  }
}
