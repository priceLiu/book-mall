import type { Metadata } from "next";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { resolveBookAppOpenTargetUrl } from "@/lib/platform-portal-entry";
import { sanitizeAppRedirectPath } from "@/lib/sanitize-app-redirect-path";
import { VoiceOpenClient } from "./voice-open-client";

export const metadata: Metadata = {
  title: "正在打开语音转写…",
  robots: { index: false, follow: false },
};

export default async function VoiceOpenPage({
  searchParams,
}: {
  searchParams: { path?: string };
}) {
  const path = sanitizeAppRedirectPath(searchParams.path, "/");
  const session = await getServerSession(authOptions);
  const targetUrl = resolveBookAppOpenTargetUrl({
    app: "voice",
    path,
    loggedIn: Boolean(session?.user?.id),
  });

  return <VoiceOpenClient reEnterPath={targetUrl} />;
}
