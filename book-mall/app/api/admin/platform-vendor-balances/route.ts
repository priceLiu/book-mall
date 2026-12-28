import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { canViewFinanceCost } from "@/lib/auth/permissions";
import { fetchPlatformVendorBalances } from "@/lib/gateway/platform-vendor-balance";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  if (!canViewFinanceCost(session.user.role)) {
    return NextResponse.json({ error: "无权访问" }, { status: 403 });
  }

  const vendorBalances = await fetchPlatformVendorBalances();
  return NextResponse.json({ vendorBalances, serverTime: new Date().toISOString() });
}
