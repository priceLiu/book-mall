import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { canManagePricing } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";

export async function authorizeOpsAdmin(
  req: NextRequest,
): Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }> {
  if (process.env.NODE_ENV !== "production") {
    const host = req.headers.get("host") ?? "";
    if (host.startsWith("localhost:") || host.startsWith("127.0.0.1:")) {
      return { ok: true, userId: "local-dev" };
    }
  }
  const cronSecret = (
    process.env.OPS_CRON_SECRET ??
    process.env.CRON_SECRET ??
    process.env.TOOLS_SSO_SERVER_SECRET ??
    ""
  ).trim();
  if (cronSecret) {
    const auth = req.headers.get("authorization") ?? "";
    const m = auth.match(/^Bearer\s+(.+)$/i);
    const bearer = m ? m[1]!.trim() : "";
    const q = req.nextUrl.searchParams.get("secret") ?? "";
    if ((bearer && bearer === cronSecret) || (q && q === cronSecret)) {
      return { ok: true, userId: "cron" };
    }
  }
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { ok: false, status: 401, error: "未登录" };
  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  if (!canManagePricing(me?.role) && me?.role !== "ADMIN") {
    return { ok: false, status: 403, error: "需要管理员权限" };
  }
  return { ok: true, userId: session.user.id };
}
