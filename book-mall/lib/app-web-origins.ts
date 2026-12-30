function trimOrigin(raw: string | undefined, fallback: string): string {
  const v = raw?.trim().replace(/\/$/, "");
  return v || fallback;
}

export function getToolWebOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_TOOL_WEB_ORIGIN ?? process.env.TOOLS_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://tool.ai-code8.com"
      : "http://localhost:3001",
  );
}

export function getStoryWebOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_STORY_WEB_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://story.ai-code8.com"
      : "http://localhost:3003",
  );
}

export function getCanvasWebOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_CANVAS_WEB_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://canvas.ai-code8.com"
      : "http://localhost:3004",
  );
}

export function getEcommerceWebOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_ECOMMERCE_WEB_ORIGIN ??
      process.env.ECOMMERCE_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://ecom.ai-code8.com"
      : "http://localhost:3007",
  );
}

export function getPromptOptimizerOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_PROMPT_OPTIMIZER_ORIGIN ??
      process.env.PROMPT_OPTIMIZER_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://prompt.ai-code8.com"
      : "http://localhost:3006",
  );
}

export function getQuickReplicaOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_QUICK_REPLICA_ORIGIN ??
      process.env.QUICK_REPLICA_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://cp.ai-code8.com"
      : "http://localhost:3008",
  );
}

export function getDirectorWebOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_DIRECTOR_WEB_ORIGIN ??
      process.env.DIRECTOR_WEB_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://director.ai-code8.com"
      : "http://localhost:3009",
  );
}

export function getCommonToolsOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_COMMON_TOOLS_ORIGIN ??
      process.env.COMMON_TOOLS_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://com.ai-code8.com"
      : "http://localhost:3010",
  );
}

export function getPublisherWebOrigin(): string {
  const origin = trimOrigin(
    process.env.NEXT_PUBLIC_PUBLISHER_WEB_ORIGIN ??
      process.env.PUBLISHER_WEB_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://publish.ai-code8.com"
      : "http://localhost:3011",
  );
  /** 本地常见误配：把 director-web (:3009) 写成 publisher */
  if (
    process.env.NODE_ENV !== "production" &&
    (origin.includes(":3009") || origin.includes("director.ai-code8.com"))
  ) {
    return "http://localhost:3011";
  }
  return origin;
}

export function getVoiceWebOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_VOICE_WEB_ORIGIN ??
      process.env.VOICE_WEB_PUBLIC_ORIGIN,
    process.env.NODE_ENV === "production"
      ? "https://voice.ai-code8.com"
      : "http://localhost:5173",
  );
}

/** XXAI 桌面（loopback）；SSO callback 默认端口，实际可经 redirect_uri 覆盖。 */
export function getWorkbenchOrigin(): string {
  return trimOrigin(
    process.env.NEXT_PUBLIC_WORKBENCH_ORIGIN ?? process.env.WORKBENCH_PUBLIC_ORIGIN,
    "http://127.0.0.1:3119",
  );
}

export function buildAppWebUrl(origin: string, path: string): string {
  const base = origin.replace(/\/$/, "");
  if (!path || path === "/") return `${base}/`;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
