import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { issueToolsAccessTokenForUser } from "@/lib/issue-tools-access-token-for-user";
import {
  buildWorkbenchLoopbackRedirect,
  normalizeWorkbenchSsoCallbackUrl,
} from "@/lib/workbench/workbench-loopback-sso";
import { WorkbenchOpenClient } from "./workbench-open-client";

export const metadata: Metadata = {
  title: "正在登录 XXAI…",
  robots: { index: false, follow: false },
};

export default async function WorkbenchOpenPage({
  searchParams,
}: {
  searchParams: { loopback?: string };
}) {
  const loopback = normalizeWorkbenchSsoCallbackUrl(searchParams.loopback ?? "");
  if (!loopback) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-sm">
        <h1 className="mb-2 text-lg font-semibold">无法登录 XXAI</h1>
        <p>loopback 须为 http://127.0.0.1:&lt;端口&gt;/auth/sso/callback。</p>
      </main>
    );
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    const callback = `/workbench-open?loopback=${encodeURIComponent(loopback)}`;
    redirect(`/login?callbackUrl=${encodeURIComponent(callback)}`);
  }

  const issued = await issueToolsAccessTokenForUser(session.user.id);
  if (!issued.ok) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-sm">
        <h1 className="mb-2 text-lg font-semibold">签发登录凭证失败</h1>
        <p>{issued.error}</p>
      </main>
    );
  }

  const target = buildWorkbenchLoopbackRedirect(
    loopback,
    issued.accessToken,
    issued.expiresIn,
  );
  return <WorkbenchOpenClient targetUrl={target} />;
}