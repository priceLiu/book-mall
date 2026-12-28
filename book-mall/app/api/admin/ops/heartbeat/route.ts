import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = (await req.json().catch(() => ({}))) as {
    hostname?: string;
    version?: string;
    busy?: boolean;
  };
  const heartbeat = await prisma.opsHeartbeat.upsert({
    where: { id: "local" },
    create: {
      id: "local",
      hostname: body.hostname ?? "",
      version: body.version ?? "1.0.0",
      busy: Boolean(body.busy),
      lastSeenAt: new Date(),
    },
    update: {
      hostname: body.hostname ?? "",
      version: body.version ?? "1.0.0",
      busy: Boolean(body.busy),
      lastSeenAt: new Date(),
    },
  });
  return NextResponse.json({ heartbeat });
}
