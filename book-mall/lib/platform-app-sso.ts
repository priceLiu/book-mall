import {
  getCanvasWebOrigin,
  getCommonToolsOrigin,
  getDirectorWebOrigin,
  getEcommerceWebOrigin,
  getPromptOptimizerOrigin,
  getPublisherWebOrigin,
  getQuickReplicaOrigin,
  getStoryWebOrigin,
  getVoiceWebOrigin,
  getWorkbenchOrigin,
} from "@/lib/app-web-origins";
import { getToolsPublicOrigin } from "@/lib/sso-tools-env";

export type PlatformSsoApp =
  | "tool"
  | "canvas"
  | "story"
  | "prompt-optimizer"
  | "quick-replica"
  | "e-commerce"
  | "director"
  | "common-tools"
  | "publisher"
  | "voice"
  | "workbench";

/** 子应用公网 Origin（SSO callback 重定向目标）。 */
export function getPlatformAppPublicOrigin(app: PlatformSsoApp): string | null {
  switch (app) {
    case "tool":
      return getToolsPublicOrigin();
    case "canvas":
      return getCanvasWebOrigin().replace(/\/$/, "") || null;
    case "story":
      return getStoryWebOrigin().replace(/\/$/, "") || null;
    case "prompt-optimizer":
      return getPromptOptimizerOrigin().replace(/\/$/, "") || null;
    case "quick-replica":
      return getQuickReplicaOrigin().replace(/\/$/, "") || null;
    case "e-commerce":
      return getEcommerceWebOrigin().replace(/\/$/, "") || null;
    case "director":
      return getDirectorWebOrigin().replace(/\/$/, "") || null;
    case "common-tools":
      return getCommonToolsOrigin().replace(/\/$/, "") || null;
    case "publisher":
      return getPublisherWebOrigin().replace(/\/$/, "") || null;
    case "voice":
      return getVoiceWebOrigin().replace(/\/$/, "") || null;
    case "workbench":
      return getWorkbenchOrigin().replace(/\/$/, "") || null;
    default:
      return null;
  }
}

export function parsePlatformSsoApp(raw: string | null | undefined): PlatformSsoApp {
  const v = raw?.trim().toLowerCase();
  if (v === "canvas") return "canvas";
  if (v === "story") return "story";
  if (v === "prompt-optimizer" || v === "prompt_optimizer") {
    return "prompt-optimizer";
  }
  if (v === "quick-replica" || v === "quick_replica") {
    return "quick-replica";
  }
  if (v === "e-commerce" || v === "ecommerce") {
    return "e-commerce";
  }
  if (v === "director" || v === "director-desk") {
    return "director";
  }
  if (v === "common-tools" || v === "common_tools") {
    return "common-tools";
  }
  if (v === "publisher" || v === "social-publisher") {
    return "publisher";
  }
  if (v === "voice" || v === "voice-web" || v === "voice_web") {
    return "voice";
  }
  if (v === "workbench" || v === "xxai" || v === "ai-workbench") {
    return "workbench";
  }
  return "tool";
}
