import { NextResponse, type NextRequest } from "next/server";

import { authorizeOpsAdmin } from "@/lib/ops/ops-auth";
import { runOpsDetect } from "@/lib/ops/ops-service";

export const dynamic = "force-dynamic";

async function run(req: NextRequest) {
  const auth = await authorizeOpsAdmin(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const hours = Number(req.nextUrl.searchParams.get("hours") ?? "2");
  const result = await runOpsDetect({ hours: Number.isFinite(hours) ? hours : 2 });
  return NextResponse.json({ ok: true, ...result, at: new Date().toISOString() });
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
