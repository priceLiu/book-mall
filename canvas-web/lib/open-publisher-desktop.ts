/** 画布 → 一键发布桌面端。字段与 shared/publisher-client PublishHandoff 一致。 */

export type CanvasPublishHandoff = {
  v: 1;
  title?: string;
  content: string;
  assets: Array<{ kind: "image" | "video"; ossUrl: string; title?: string }>;
  source: "canvas";
};

function encodeHandoff(handoff: CanvasPublishHandoff): string {
  const json = JSON.stringify(handoff);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function openCanvasPublishDesktop(input: {
  title?: string;
  content: string;
  ossUrl: string;
  kind: "image" | "video";
}): void {
  const handoff: CanvasPublishHandoff = {
    v: 1,
    title: input.title,
    content: input.content,
    assets: [{ kind: input.kind, ossUrl: input.ossUrl, title: input.title }],
    source: "canvas",
  };
  window.location.href = `publisher-desktop://publish?handoff=${encodeHandoff(handoff)}`;
}