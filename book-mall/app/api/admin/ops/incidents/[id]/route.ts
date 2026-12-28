import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { appendOpsLog } from "@/lib/ops/ops-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await ctx.params;
  const incident = await prisma.opsIncident.findUnique({
    where: { id },
    include: { project: true, actions: { orderBy: { createdAt: "asc" } } },
  });
  if (!incident) return NextResponse.json({ error: "工单不存在" }, { status: 404 });
  return NextResponse.json({ incident });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    status?: string;
    agentId?: string;
    branchName?: string;
    lastError?: string;
  };
  const incident = await prisma.opsIncident.update({
    where: { id },
    data: {
      status: body.status as never,
      agentId: body.agentId,
      branchName: body.branchName,
      lastError: body.lastError,
      resolvedAt: body.status === "RESOLVED" || body.status === "IGNORED" ? new Date() : undefined,
    },
  });
  await appendOpsLog({
    incidentId: id,
    actor: auth.userId,
    agentId: body.agentId,
    action: "incident.patch",
    summary: `工单状态 ${incident.status}`,
  });
  return NextResponse.json({ incident });
}
