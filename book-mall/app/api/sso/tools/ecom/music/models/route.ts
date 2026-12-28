import { ecomJson } from "@/lib/ecom/ecom-gateway-log-capture";
import { loadEcomMusicModels } from "@/lib/ecom/ecom-music-service";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const payload = await loadEcomMusicModels(auth.userId);
  return ecomJson(payload);
}
