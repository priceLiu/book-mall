import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { getOpsDashboard } from "@/lib/ops/ops-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const dashboard = await getOpsDashboard();
  return NextResponse.json(dashboard);
}
