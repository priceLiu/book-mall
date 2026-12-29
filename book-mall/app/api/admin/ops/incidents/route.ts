import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { prisma } from "@/lib/prisma";
import { ensureDefaultOpsProjects, reportOpsIncident } from "@/lib/ops/ops-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  await ensureDefaultOpsProjects();
  const status = req.nextUrl.searchParams.get("status");
  const incidents = await prisma.opsIncident.findMany({
    where: status ? { status: status as never } : undefined,
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { project: true },
  });
  return NextResponse.json({ incidents });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = (await req.json().catch(() => ({}))) as {
    projectId?: string;
    fingerprint?: string;
    kind?: "SYSTEM" | "VENDOR_BALANCE" | "USER" | "VENDOR_TRANSIENT" | "UNKNOWN";
    title?: string;
    summary?: string;
    failCode?: string;
    affectedUsers?: number;
    occurrenceKey?: string;
    occurrenceCount?: number;
  };
  if (!body.projectId || !body.fingerprint || !body.title) {
    return NextResponse.json({ error: "缺少工单字段" }, { status: 400 });
  }
  const incident = await reportOpsIncident({
    projectId: body.projectId,
    fingerprint: body.fingerprint,
    kind: body.kind || "SYSTEM",
    title: body.title,
    summary: body.summary || body.title,
    failCode: body.failCode || "",
    affectedUsers: body.affectedUsers ?? 1,
    occurrenceKey: body.occurrenceKey,
    occurrenceCount: body.occurrenceCount,
  });
  return NextResponse.json({ incident });
}
