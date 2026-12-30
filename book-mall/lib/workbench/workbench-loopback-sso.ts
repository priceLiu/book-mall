/** XXAI 桌面 loopback SSO callback 白名单 */

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost"]);

export function normalizeWorkbenchSsoCallbackUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:") return null;
    if (!LOOPBACK_HOSTS.has(u.hostname)) return null;
    if (u.username || u.password) return null;
    const port = u.port ? Number(u.port) : 80;
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;
    const path = u.pathname.replace(/\/$/, "") || "/";
    if (path !== "/auth/sso/callback") return null;
    return `${u.origin}${path}`;
  } catch {
    return null;
  }
}

export function buildWorkbenchLoopbackRedirect(
  callbackBase: string,
  accessToken: string,
  expiresIn: number,
): string {
  const url = new URL(callbackBase);
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("expires_in", String(expiresIn));
  return url.toString();
}