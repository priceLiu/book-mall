import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { canManagePricing } from "@/lib/auth/permissions";
import { OpsConsoleAdminClient } from "./ops-console-admin-client";

export const dynamic = "force-dynamic";

export default async function AdminOpsConsolePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  if (!canManagePricing(session.user.role) && session.user.role !== "ADMIN") redirect("/admin");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">运维台 · 只读看板</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          展示本机心跳、未关闭工单与厂商余额。修复、换家与发布请在本机运维台（127.0.0.1:3013）操作。
        </p>
      </div>
      <OpsConsoleAdminClient />
    </div>
  );
}
