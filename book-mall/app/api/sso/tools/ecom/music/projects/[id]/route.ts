import { ecomJson } from "@/lib/ecom/ecom-gateway-log-capture";
import {
  deleteEcomMusicProject,
  getEcomMusicProject,
  saveEcomMusicWorkspace,
  type EcomMusicWorkspace,
} from "@/lib/ecom/ecom-music-service";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const { id } = await ctx.params;
  const project = await getEcomMusicProject(auth.userId, id);
  if (!project) return ecomJson({ error: "未找到" }, { status: 404 });
  return ecomJson({ project });
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const { id } = await ctx.params;
  try {
    const body = (await req.json()) as Partial<EcomMusicWorkspace>;
    const workspace = await saveEcomMusicWorkspace(auth.userId, id, body);
    return ecomJson({ workspace });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "保存失败";
    return ecomJson({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const { id } = await ctx.params;
  try {
    await deleteEcomMusicProject(auth.userId, id);
    return ecomJson({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "删除失败";
    return ecomJson({ error: msg }, { status: 400 });
  }
}
