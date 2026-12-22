import { NextResponse } from "next/server";

import { listVoiceGatewayModels } from "@/lib/voice/voice-gateway-models";
import { requireVoiceToolsUser } from "@/lib/voice/voice-sso-guard";

export const dynamic = "force-dynamic";

const GROUPS: Array<{ category: "asr" | "omni" | "cloud"; label: string }> = [
  { category: "asr", label: "纯 ASR 转写" },
  { category: "omni", label: "音频全模态" },
  { category: "cloud", label: "公有云接口" },
];

export async function GET(request: Request) {
  const auth = await requireVoiceToolsUser(request);
  if (!auth.ok) return auth.res;

  const models = await listVoiceGatewayModels(auth.userId);
  return NextResponse.json({
    code: 0,
    data: {
      groups: GROUPS.map((g) => ({
        ...g,
        models: models.filter((m) => m.category === g.category),
      })),
    },
  });
}
