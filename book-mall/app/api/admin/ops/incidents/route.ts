import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { prisma } from "@/lib/prisma";
import { ensureDefaultOpsProjects } from "@/lib/ops/ops-service";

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
