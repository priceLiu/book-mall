import { ecomJson } from "@/lib/ecom/ecom-gateway-log-capture";
import { generateEcomMusic } from "@/lib/ecom/ecom-music-service";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const { id } = await ctx.params;
  try {
    const body = (await req.json()) as {
      modelKey?: string;
      prompt?: string;
      params?: Record<string, unknown>;
    };
    const result = await generateEcomMusic({
      userId: auth.userId,
      projectId: id,
      modelKey: String(body.modelKey ?? ""),
      prompt: String(body.prompt ?? ""),
      params: body.params,
    });
    return ecomJson(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "生成失败";
    return ecomJson({ error: msg }, { status: 400 });
  }
}
