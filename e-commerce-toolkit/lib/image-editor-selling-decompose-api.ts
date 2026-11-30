import { ecomBookFetch } from "@/lib/ecom-book-fetch";
import { ecomMediaFetchUrl } from "@/lib/ecom-media-download";

export type SellingPosterDecomposePack = {
  imgW: number;
  imgH: number;
  /** 与 book-mall `SELLING_DECOMPOSE_PROMPT_REV` 对齐；旧结果要重拆。 */
  promptRev?: number;
  layers: Array<{
    role: "background" | "block" | "mark" | "text";
    kind?: "text" | "image" | "background";
    url: string;
    name: string;
    text: string;
    color?: string;
    punched?: boolean;
    z: number;
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
};

const BASE = "api/sso/tools/ecom/image-editor/selling-decompose";

let indexRev = "";
let indexIds: Set<string> | null = null;
let indexTask: Promise<void> | null = null;
const packs = new Map<string, SellingPosterDecomposePack>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function classifyLayer(name: string, fallback: SellingPosterDecomposePack["layers"][number]["role"]): {
  role: SellingPosterDecomposePack["layers"][number]["role"];
  text: string;
} {
  const trimmed = name.trim();
  if (fallback === "text") return { role: "text", text: trimmed };
  if (fallback === "mark") return { role: "mark", text: trimmed || "✓" };
  if (fallback === "background") return { role: "background", text: "" };
  if (!trimmed) return { role: fallback, text: "" };
  if (/背景/.test(trimmed)) return { role: "background", text: "" };
  if (/标记|图标|色块|环形|圆环|描边|胶囊|圆角|形状|底板|边框|图层|元素|装饰|贴纸|方块|底色/.test(trimmed)) {
    return { role: "block", text: "" };
  }
  if (/圆环|空心圆/.test(trimmed) && !/勾|对号|对勾/.test(trimmed)) return { role: "mark", text: "○" };
  if (/勾|对号|对勾|标记|圆点|星|编号/.test(trimmed) && trimmed.length <= 8) {
    if (/圆点|圆圈/.test(trimmed)) return { role: "mark", text: "●" };
    if (/星/.test(trimmed)) return { role: "mark", text: "★" };
    return { role: "mark", text: "✓" };
  }
  if (trimmed.length <= 48 && /[\u4e00-\u9fffA-Za-z0-9]/.test(trimmed) && !/图层|元素|分离|拆分/.test(trimmed)) {
    return { role: "text", text: trimmed };
  }
  return { role: "block", text: "" };
}

function normalizePack(pack: SellingPosterDecomposePack): SellingPosterDecomposePack {
  const classified = pack.layers.map((layer) => {
    const next = classifyLayer(layer.name ?? "", layer.role);
    return { ...layer, role: next.role, text: next.role === "text" || next.role === "mark" ? next.text : "" };
  });
  const hasNamedBackground = classified.some((layer) => layer.name?.trim() && layer.role === "background");
  return {
    ...pack,
    layers: classified.filter((layer) => {
      if (hasNamedBackground && !layer.name?.trim() && layer.role === "background" && layer.h < 0.3) return false;
      return true;
    }),
  };
}

function asPack(raw: unknown): SellingPosterDecomposePack | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as SellingPosterDecomposePack;
  if (!Array.isArray(row.layers) || row.imgW < 2 || row.imgH < 2) return null;
  const pack = normalizePack(row);
  if (!pack.layers.length) return null;
  return pack;
}

async function warmIndex(): Promise<void> {
  if (indexIds) return;
  if (!indexTask) {
    indexTask = (async () => {
      const res = await fetch(`/api/book-mall/${BASE}`, {
        credentials: "include",
        headers: indexRev ? { "If-None-Match": `"${indexRev}"` } : {},
      });
      if (res.status === 304 && indexIds) return;
      const text = await res.text();
      let data: { rev?: string; ids?: string[]; error?: string } = {};
      if (text.trim()) {
        try {
          data = JSON.parse(text) as { rev?: string; ids?: string[]; error?: string };
        } catch {
          throw new Error(res.ok ? "拆层清单格式不对" : `拆层清单加载失败 (${res.status})`);
        }
      } else if (res.status !== 304) {
        throw new Error(res.ok ? "拆层清单是空的" : `拆层清单加载失败 (${res.status})`);
      }
      if (!res.ok) throw new Error(data.error ?? `拆层清单加载失败 (${res.status})`);
      indexRev = typeof data.rev === "string" ? data.rev : "0";
      indexIds = new Set(Array.isArray(data.ids) ? data.ids : []);
    })().finally(() => {
      indexTask = null;
    });
  }
  await indexTask;
}

async function readPack(posterId: string): Promise<SellingPosterDecomposePack | null> {
  const data = await ecomBookFetch(`${BASE}/${posterId}`);
  if (data.status !== "ready") return null;
  const pack = asPack(data.pack);
  if (!pack || packNeedsFreshSplit(pack)) return null;
  packs.set(posterId, pack);
  indexIds?.add(posterId);
  return pack;
}

async function pollPack(posterId: string): Promise<SellingPosterDecomposePack> {
  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    await sleep(1500);
    const data = await ecomBookFetch(`${BASE}/${posterId}`);
    if (data.status === "ready") {
      const pack = asPack(data.pack);
      if (!pack) throw new Error("拆层结果不完整");
      packs.set(posterId, pack);
      indexIds?.add(posterId);
      return pack;
    }
    if (data.status === "missing") throw new Error("拆分已中断，请再点一次取消组合");
    if (data.status === "failed") {
      throw new Error(typeof data.error === "string" ? data.error : "拆分失败");
    }
  }
  throw new Error("拆分仍在进行，请稍后再点取消组合");
}

const SELLING_DECOMPOSE_PROMPT_REV = 3;

function packNeedsFreshSplit(pack: SellingPosterDecomposePack): boolean {
  if (pack.promptRev !== SELLING_DECOMPOSE_PROMPT_REV) return true;
  const combined = pack.layers.some((layer) => layer.role === "block" && /勾/.test(layer.name) && /图标|色块|圆角|方/.test(layer.name));
  const needsColor = pack.layers.some((layer) => (layer.role === "text" || layer.role === "mark") && layer.url && !layer.color);
  const stroke = pack.layers.some((layer) => /描边|边框/.test(layer.name) && !layer.punched);
  const ghostText = pack.layers.some(
    (layer) => layer.role === "text" && !layer.url?.trim() && layer.w * layer.h > 0.08,
  );
  return needsColor || stroke || ghostText || (combined && !pack.layers.some((layer) => layer.role === "mark"));
}

function bufferLooksLikePng(buf: ArrayBuffer): boolean {
  const b = new Uint8Array(buf);
  return (
    b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a
  );
}

async function ensurePngBlob(blob: Blob): Promise<Blob> {
  const raw = await blob.arrayBuffer();
  if (bufferLooksLikePng(raw)) return new Blob([raw], { type: "image/png" });
  const bitmap = await createImageBitmap(new Blob([raw], { type: blob.type || "image/jpeg" }));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法处理模板图");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob((next) => (next ? resolve(next) : reject(new Error("无法转换 PNG"))), "image/png");
  });
}

async function uploadPosterForDecompose(posterId: string, blob: Blob): Promise<SellingPosterDecomposePack> {
  const png = await ensurePngBlob(blob);
  const form = new FormData();
  form.set("posterId", posterId);
  form.set("file", png, `${posterId}.png`);
  const started = await ecomBookFetch(`${BASE}/${posterId}`, { method: "POST", body: form });
  if (started.status === "ready") {
    const pack = asPack(started.pack);
    if (!pack) throw new Error("拆层结果不完整");
    packs.set(posterId, pack);
    indexIds?.add(posterId);
    return pack;
  }
  return pollPack(posterId);
}

/** 库里有就直接拿。没有才上传源图并拆一次（卖点贴纸 / 海报模板共用）。 */
async function ensureImageEditorPosterDecompose(
  posterId: string,
  loadSourceBlob: () => Promise<Blob>,
  missingSourceMessage: string,
): Promise<SellingPosterDecomposePack> {
  const cached = packs.get(posterId);
  if (cached && !packNeedsFreshSplit(cached)) return normalizePack(cached);
  await warmIndex();
  if (indexIds?.has(posterId)) {
    const pack = await readPack(posterId);
    if (pack) return pack;
  }
  const probe = await ecomBookFetch(`${BASE}/${posterId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ posterId }),
  });
  if (probe.status === "ready") {
    const pack = asPack(probe.pack);
    if (!pack) throw new Error("拆层结果不完整");
    if (!packNeedsFreshSplit(pack)) {
      packs.set(posterId, pack);
      indexIds?.add(posterId);
      return pack;
    }
  }
  if (probe.status === "pending") return pollPack(posterId);

  let blob: Blob;
  try {
    blob = await loadSourceBlob();
  } catch {
    throw new Error(missingSourceMessage);
  }
  if (!blob.size) throw new Error(missingSourceMessage);
  return uploadPosterForDecompose(posterId, blob);
}

/** 库里有就直接拿。没有才上传这张贴纸并拆一次。 */
export async function ensureSellingPosterDecompose(posterId: string): Promise<SellingPosterDecomposePack> {
  return ensureImageEditorPosterDecompose(
    posterId,
    async () => {
      const image = await fetch(`/image-editor/selling/${posterId}.png`);
      if (!image.ok) throw new Error("not found");
      return image.blob();
    },
    "这张卖点图没有加载成功",
  );
}

/** 海报设计模板 · 与卖点同一拆层库与缓存；首次上传 OSS 模板图。 */
export async function ensurePosterTemplateDecompose(
  posterId: string,
  templateSrc: string,
): Promise<SellingPosterDecomposePack> {
  packs.delete(posterId);
  indexIds?.delete(posterId);
  const url = templateSrc.startsWith("http") ? ecomMediaFetchUrl(templateSrc) : templateSrc;
  return ensureImageEditorPosterDecompose(
    posterId,
    async () => {
      let res: Response;
      try {
        res = await fetch(url);
      } catch {
        res = await fetch(ecomMediaFetchUrl(url), { credentials: "include" });
      }
      if (!res.ok) throw new Error("not found");
      return res.blob();
    },
    "这张模板没有加载成功",
  );
}

/** 对当前画布合并成图重新拆层（强制上传，不读模板/清单缓存）。 */
export async function ensurePosterMergedImageDecompose(
  posterId: string,
  mergedImageSrc: string,
): Promise<SellingPosterDecomposePack> {
  packs.delete(posterId);
  indexIds?.delete(posterId);
  const src = mergedImageSrc.trim();
  let blob: Blob;
  try {
    if (src.startsWith("data:") || src.startsWith("blob:")) {
      const res = await fetch(src);
      if (!res.ok) throw new Error("fetch failed");
      blob = await res.blob();
    } else {
      let res: Response;
      try {
        res = await fetch(src);
      } catch {
        res = await fetch(ecomMediaFetchUrl(src), { credentials: "include" });
      }
      if (!res.ok) throw new Error("not found");
      blob = await res.blob();
    }
  } catch {
    throw new Error("当前成图没有加载成功");
  }
  if (!blob.size) throw new Error("当前成图没有加载成功");
  return uploadPosterForDecompose(posterId, blob);
}
