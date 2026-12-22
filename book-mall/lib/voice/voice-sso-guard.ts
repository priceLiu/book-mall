import { NextResponse } from "next/server";

import {
  GatewayRequiredError,
  assertGatewayApiKeyLinkedForUser,
} from "@/lib/gateway/book-gateway-link";
import {
  PlatformEntitlementError,
  assertPlatformGatewayEntitlement,
} from "@/lib/platform-gateway-entitlement";
import { verifyToolsBearer } from "@/lib/sso-tools-bearer";

export async function requireVoiceToolsUser(request: Request): Promise<
  | { ok: true; userId: string }
  | { ok: false; res: NextResponse }
> {
  const auth = verifyToolsBearer(request);
  if (!auth.ok) return auth;

  try {
    await assertGatewayApiKeyLinkedForUser(auth.userId);
    await assertPlatformGatewayEntitlement(auth.userId);
  } catch (e) {
    if (e instanceof PlatformEntitlementError) {
      return {
        ok: false,
        res: NextResponse.json(
          { error: e.message, code: e.code },
          { status: e.httpStatus },
        ),
      };
    }
    if (e instanceof GatewayRequiredError) {
      return {
        ok: false,
        res: NextResponse.json(
          { error: e.message, code: e.code },
          { status: 403 },
        ),
      };
    }
    throw e;
  }

  return { ok: true, userId: auth.userId };
}
