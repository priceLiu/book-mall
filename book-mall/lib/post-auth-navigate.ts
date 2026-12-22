import { markBookMallSessionActive } from "@/lib/session-kicked-marker";

/** 登录/注册成功后整页跳转，避免 router.push + refresh 双重 RSC 请求造成的 2～3 秒卡顿。 */
export function navigateAfterAuth(href: string): void {
  markBookMallSessionActive();
  window.location.assign(href);
}

/** 仅允许站内相对路径，供登录/注册 callbackUrl 使用。 */
export function safeAuthNextPath(raw: string | null, fallback = "/account"): string {
  if (!raw) return fallback;
  const u = raw.trim();
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  try {
    const parsed = new URL(u);
    if (parsed.pathname.startsWith("/")) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    /* ignore */
  }
  return fallback;
}

export function authHrefWithCallback(
  path: "/login" | "/register",
  callbackUrl: string | null,
): string {
  const next = safeAuthNextPath(callbackUrl, "");
  if (!next) return path;
  return `${path}?callbackUrl=${encodeURIComponent(next)}`;
}
