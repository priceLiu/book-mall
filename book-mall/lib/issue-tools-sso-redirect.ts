import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { isPrismaConnectionUnavailable } from "@/lib/db-unavailable";
import { getToolsSsoEligibility } from "@/lib/tools-sso-access";
import {
  getPlatformAppPublicOrigin,
  type PlatformSsoApp,
} from "@/lib/platform-app-sso";
import {
  getSsoCodeTtlSec,
  getToolsPublicOrigin,
  requireToolsJwtSecret,
  requireToolsSsoServerSecret,
} from "@/lib/sso-tools-env";
import { sanitizeToolsRedirectPath } from "@/lib/sanitize-tools-redirect-path";
import { normalizeWorkbenchSsoCallbackUrl } from "@/lib/workbench/workbench-loopback-sso";
import { userCanAccessEcommerceToolkit } from "@/lib/ecom/ecom-access";
import { resolveToolsNavKeysForUser } from "@/lib/tool-subscription-entitlements";
import {
  loadActiveSsoClient,
  userNavKeysOverlapSsoClient,
} from "@/lib/sso-client-scope";

export type IssueToolsSsoResult =
  | { ok: true; redirectUrl: string; codeTtlSeconds: number }
  | {
      ok: false;
      status: number;
      error: string;
      code?: string;
    };

function redirectMatchesRegisteredUri(redirectUri: string, allowed: string[]): boolean {
  try {
    const u = new URL(redirectUri);
    const normalized = `${u.origin}${u.pathname}`.replace(/\/$/, "") || u.origin;
    return allowed.some((a) => {
      try {
        const r = new URL(a.trim());
        const reg = `${r.origin}${r.pathname}`.replace(/\/$/, "") || r.origin;
        return reg === normalized;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

/** 与 POST /api/sso/tools/issue 共用：签发一次性 code 并得到子应用 callback URL */
export async function issueToolsSsoRedirect(opts: {
  userId: string;
  redirectPath?: string;
  /** 内置子应用：tool / canvas / story / prompt-optimizer */
  app?: PlatformSsoApp;
  /** Phase F：注册第三方 client；redirectUri 须在其 redirectUris 白名单内 */
  clientId?: string;
  /** workbench 桌面：loopback `/auth/sso/callback`（动态端口） */
  redirectUri?: string;
}): Promise<IssueToolsSsoResult> {
  try {
    requireToolsSsoServerSecret();
    requireToolsJwtSecret();
  } catch {
    return {
      ok: false,
      status: 503,
      error: "SSO 环境变量未正确配置（TOOLS_PUBLIC_ORIGIN / TOOLS_SSO_*）",
      code: "TOOLS_SSO_SECRETS_MISSING",
    };
  }

  const redirectPath = sanitizeToolsRedirectPath(opts.redirectPath);
  const app = opts.app ?? "tool";

  let callbackBase: string | null = null;
  let ssoClientAllowedNavKeys: string[] = [];

  if (opts.clientId?.trim()) {
    let client;
    try {
      client = await loadActiveSsoClient(opts.clientId);
    } catch (e) {
      if (isPrismaConnectionUnavailable(e)) {
        return {
          ok: false,
          status: 503,
          error: "系统繁忙，请稍后重试",
          code: "TOOLS_SSO_UNAVAILABLE",
        };
      }
      throw e;
    }
    if (!client) {
      return {
        ok: false,
        status: 403,
        error: "无效的 client_id 或客户端已停用",
        code: "SSO_CLIENT_INVALID",
      };
    }
    const uri = opts.redirectUri?.trim();
    if (!uri || !redirectMatchesRegisteredUri(uri, client.redirectUris)) {
      return {
        ok: false,
        status: 400,
        error: "redirect_uri 不在该 client 注册的白名单内",
        code: "SSO_REDIRECT_URI_INVALID",
      };
    }
    callbackBase = uri.split("?")[0] ?? uri;
    ssoClientAllowedNavKeys = client.allowedNavKeys;
  } else {
    if (app === "workbench" && opts.redirectUri?.trim()) {
      const normalized = normalizeWorkbenchSsoCallbackUrl(opts.redirectUri);
      if (!normalized) {
        return {
          ok: false,
          status: 400,
          error: "redirect_uri 须为 http://127.0.0.1:<端口>/auth/sso/callback",
          code: "WORKBENCH_REDIRECT_INVALID",
        };
      }
      callbackBase = normalized;
    } else {
      callbackBase = `${getPlatformAppPublicOrigin(app) ?? getToolsPublicOrigin()}/auth/sso/callback`;
    }
    if (!callbackBase.startsWith("http")) {
      return {
        ok: false,
        status: 503,
        error: "子应用公网 Origin 未配置（TOOLS_PUBLIC_ORIGIN / NEXT_PUBLIC_*_WEB_ORIGIN）",
        code: "TOOLS_PUBLIC_ORIGIN_INVALID",
      };
    }
  }

  let elig;
  try {
    elig = await getToolsSsoEligibility(opts.userId);
  } catch (e) {
    if (isPrismaConnectionUnavailable(e)) {
      return {
        ok: false,
        status: 503,
        error: "系统繁忙，请稍后重试",
        code: "TOOLS_SSO_UNAVAILABLE",
      };
    }
    throw e;
  }
  const ecomApp = app === "e-commerce";
  let ecomOk = false;
  if (ecomApp) {
    try {
      ecomOk = await userCanAccessEcommerceToolkit(opts.userId);
    } catch (e) {
      if (isPrismaConnectionUnavailable(e)) {
        return {
          ok: false,
          status: 503,
          error: "系统繁忙，请稍后重试",
          code: "TOOLS_SSO_UNAVAILABLE",
        };
      }
      throw e;
    }
  }
  const entitled = elig.isAdmin || elig.ok || ecomOk;
  const isThirdParty = Boolean(opts.clientId?.trim());

  // 第一方门户（tool/canvas/story/quick-replica/e-commerce）：登录即可换票进门户，
  // 未开通签发 member 令牌（生成时网关复查 entitlement）。仅第三方注册客户端仍严格要求已开通。
  if (isThirdParty && !entitled) {
    return {
      ok: false,
      status: 403,
      error:
        "当前不满足工具站准入条件（须管理员，或至少一项有效工具技术服务费）",
      code: "TOOLS_ACCESS_DENIED",
    };
  }

  if (opts.clientId?.trim() && !elig.isAdmin && ssoClientAllowedNavKeys.length > 0) {
    let resolved;
    try {
      resolved = await resolveToolsNavKeysForUser(opts.userId);
    } catch (e) {
      if (isPrismaConnectionUnavailable(e)) {
        return {
          ok: false,
          status: 503,
          error: "系统繁忙，请稍后重试",
          code: "TOOLS_SSO_UNAVAILABLE",
        };
      }
      throw e;
    }
    if (!userNavKeysOverlapSsoClient(resolved.keys, ssoClientAllowedNavKeys)) {
      return {
        ok: false,
        status: 403,
        error: "当前账户的工具技术服务费不包含该第三方客户端所需的分组",
        code: "SSO_CLIENT_NAV_DENIED",
      };
    }
  }

  const code = randomBytes(24).toString("hex");
  const ttlSec = getSsoCodeTtlSec();
  try {
    await prisma.ssoAuthorizationCode.create({
      data: {
        code,
        userId: opts.userId,
        expiresAt: new Date(Date.now() + ttlSec * 1000),
        ...(opts.clientId?.trim() ? { clientId: opts.clientId.trim() } : {}),
      },
    });
  } catch (e) {
    if (isPrismaConnectionUnavailable(e)) {
      return {
        ok: false,
        status: 503,
        error: "系统繁忙，请稍后重试",
        code: "TOOLS_SSO_UNAVAILABLE",
      };
    }
    console.error("[issueToolsSsoRedirect] prisma.ssoAuthorizationCode.create", e);
    return {
      ok: false,
      status: 500,
      error:
        "写入授权码失败：数据库可能尚未包含 SsoAuthorizationCode 表。请在 book-mall 目录执行 pnpm run db:deploy 后重启。",
      code: "SSO_CODE_PERSIST_FAILED",
    };
  }

  const q = new URLSearchParams({
    code,
    redirect: redirectPath,
  });
  const redirectUrl = `${callbackBase}?${q}`;
  return { ok: true, redirectUrl, codeTtlSeconds: ttlSec };
}
