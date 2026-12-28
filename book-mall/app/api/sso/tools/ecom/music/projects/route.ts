import { ecomJson } from "@/lib/ecom/ecom-gateway-log-capture";
import {
  createEcomMusicProject,
  listEcomMusicProjects,
} from "@/lib/ecom/ecom-music-service";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  const rows = await listEcomMusicProjects(auth.userId);
  const items = rows.map((row) => ({
    ...row,
    workspace: row.settings,
  }));
  return ecomJson({ items });
}

export async function POST(req: Request) {
  const auth = verifyToolsBearer(req);
  if (!auth.ok) return auth.res;
  let title: string | undefined;
  try {
    const body = (await req.json()) as { title?: string };
    title = body.title;
  } catch {
    title = undefined;
  }
  const project = await createEcomMusicProject(auth.userId, title);
  return ecomJson({
    project: { ...project, workspace: project.settings },
  });
}
