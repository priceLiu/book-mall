import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { appendOpsLog } from "@/lib/ops/ops-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const incidentId = req.nextUrl.searchParams.get("incidentId") ?? undefined;
  const logs = await prisma.opsActionLog.findMany({
    where: incidentId ? { incidentId } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json({ logs });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = (await req.json().catch(() => ({}))) as {
    incidentId?: string;
    actor?: string;
    agentId?: string;
    action?: string;
    summary?: string;
    detail?: string;
  };
  if (!body.action || !body.summary) {
    return NextResponse.json({ error: "缺少 action/summary" }, { status: 400 });
  }
  const log = await appendOpsLog({
    incidentId: body.incidentId,
    actor: body.actor || auth.userId,
    agentId: body.agentId,
    action: body.action,
    summary: body.summary,
    detail: body.detail,
  });
  return NextResponse.json({ log });
}
