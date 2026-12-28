import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { appendOpsLog, ensureDefaultOpsProjects } from "@/lib/ops/ops-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  await ensureDefaultOpsProjects();
  const projects = await prisma.opsProject.findMany({ orderBy: { id: "asc" } });
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    cwd?: string;
    healthUrl?: string;
    cloudbaseService?: string;
    typecheckCmd?: string;
    buildCmd?: string;
    autoFix?: boolean;
    enabled?: boolean;
    repairAgentId?: string;
  };
  if (!body.id || !body.name) {
    return NextResponse.json({ error: "缺少 id/name" }, { status: 400 });
  }
  const project = await prisma.opsProject.upsert({
    where: { id: body.id },
    create: {
      id: body.id,
      name: body.name,
      cwd: body.cwd ?? "",
      healthUrl: body.healthUrl ?? "",
      cloudbaseService: body.cloudbaseService ?? "",
      typecheckCmd: body.typecheckCmd ?? "",
      buildCmd: body.buildCmd ?? "",
      autoFix: body.autoFix ?? true,
      autoDeploy: false,
      enabled: body.enabled ?? true,
      repairAgentId: body.repairAgentId ?? "",
    },
    update: {
      name: body.name,
      cwd: body.cwd,
      healthUrl: body.healthUrl,
      cloudbaseService: body.cloudbaseService,
      typecheckCmd: body.typecheckCmd,
      buildCmd: body.buildCmd,
      autoFix: body.autoFix,
      enabled: body.enabled,
      repairAgentId: body.repairAgentId,
    },
  });
  await appendOpsLog({
    actor: auth.userId,
    action: "project.upsert",
    summary: `登记项目 ${project.id}`,
  });
  return NextResponse.json({ project });
}
