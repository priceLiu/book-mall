/** 跨应用发布交接：XXAI / 电商 → publisher-web（独立仓库通过同文件副本同步） */

export type PublishHandoffAsset = {
  libraryItemId?: string;
  sourceType?: string;
  kind: "image" | "video";
  ossUrl: string;
  title?: string;
};

export type PublishHandoffSource =
  | "workbench"
  | "ecom"
  | "canvas"
  | "publisher-web"
  | "import";

export type PublishHandoff = {
  v: 1;
  title?: string;
  content: string;
  assets: PublishHandoffAsset[];
  tags?: string[];
  source?: PublishHandoffSource;
};

const HANDOFF_VERSION = 1 as const;

function base64UrlEncode(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64url");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  const b64 = btoa(binary);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(padded + pad, "base64"));
  }
  const binary = atob(padded + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function encodePublishHandoff(handoff: PublishHandoff): string {
  const body = JSON.stringify({ ...handoff, v: HANDOFF_VERSION });
  return base64UrlEncode(new TextEncoder().encode(body));
}

export function decodePublishHandoff(raw: string): PublishHandoff | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const json = JSON.parse(new TextDecoder().decode(base64UrlDecode(trimmed))) as PublishHandoff;
    if (json.v !== HANDOFF_VERSION) return null;
    if (typeof json.content !== "string") return null;
    if (!Array.isArray(json.assets)) return null;
    for (const a of json.assets) {
      if (!a || typeof a.ossUrl !== "string" || (a.kind !== "image" && a.kind !== "video")) return null;
    }
    return json;
  } catch {
    return null;
  }
}

export function handoffToSyncPayload(handoff: PublishHandoff): {
  title?: string;
  content: string;
  images?: string[];
  videoUrl?: string;
  tags?: string[];
} {
  const images = handoff.assets.filter((a) => a.kind === "image").map((a) => a.ossUrl);
  const video = handoff.assets.find((a) => a.kind === "video");
  return {
    title: handoff.title,
    content: handoff.content,
    ...(images.length ? { images } : {}),
    ...(video ? { videoUrl: video.ossUrl } : {}),
    ...(handoff.tags?.length ? { tags: handoff.tags } : {}),
  };
}

export function buildPublisherPublishUrl(
  publisherOrigin: string,
  handoff: PublishHandoff,
): string {
  const base = publisherOrigin.replace(/\/$/, "");
  const params = new URLSearchParams();
  params.set("handoff", encodePublishHandoff(handoff));
  return `${base}/publish?${params.toString()}`;
}

/** 主路径：唤起一键发布桌面端 */
export function buildPublisherDesktopHandoffUrl(handoff: PublishHandoff): string {
  const params = new URLSearchParams();
  params.set("handoff", encodePublishHandoff(handoff));
  return `publisher-desktop://publish?${params.toString()}`;
}