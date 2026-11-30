import { ecomMediaFetchUrl } from "@/lib/ecom-media-download";
import { submitImageProcessingEdit } from "@/lib/ecom-image-processing-api";
import { flattenImageEditorTextLayers } from "@/lib/image-editor-flatten-text";
import {
  cropImageUrlNormalizedBbox,
  knockOutPosterPieceBackdropDataUrl,
  posterOverlayLayerIsBackground,
  posterOverlayLayerNormalizedBbox,
} from "@/lib/image-editor-poster-layer-bbox";
import type { ImageEditorTextDocument } from "@/lib/image-editor-text";
import { createImageLayerProject, editImageLayer, uploadImageLayerSource } from "@/lib/ecom-image-layer-api";

export const IMAGE_EDITOR_POSTER_LAYER_MODEL = "doubao-seedream-5-5";

async function ensureRemoteImageUrl(url: string, projectId: string): Promise<string> {
  if (/^https?:\/\//i.test(url)) return url;
  const res = await fetch(ecomMediaFetchUrl(url), { credentials: "include" });
  if (!res.ok) throw new Error("读取当前图片失败");
  const blob = await res.blob();
  const file = new File([blob], "poster-layer.png", {
    type: blob.type || "image/png",
  });
  const uploaded = await uploadImageLayerSource(file, {
    projectId,
    firstOrigin: "ecom",
  });
  return uploaded.ossUrl;
}

async function retouchPosterPieceSrc(
  posterSrc: string,
  prompt: string,
  projectId: string,
): Promise<string> {
  const remote = await ensureRemoteImageUrl(posterSrc, projectId);
  const res = await submitImageProcessingEdit({
    mode: "retouch",
    model: IMAGE_EDITOR_POSTER_LAYER_MODEL,
    prompt,
    sourceImageDataUrl: remote,
    parameters: { background: "transparent", posterLayerPiece: true },
  });
  const url = res.imageUrls[0]?.trim();
  if (!url) throw new Error("改层未返回图片");
  const stripped = await knockOutPosterPieceBackdropDataUrl(url);
  return ensureRemoteImageUrl(stripped, projectId);
}

function patchPosterLayerSrc(
  doc: ImageEditorTextDocument,
  layerId: string,
  posterSrc: string,
): ImageEditorTextDocument {
  const extras = doc.extras[layerId] ?? {};
  return {
    ...doc,
    extras: {
      ...doc.extras,
      [layerId]: {
        ...extras,
        posterSrc,
        sellingDecomposed: true,
      },
    },
  };
}

export type PosterLayerEditJob = {
  layerId: string;
  prompt: string;
  bbox: [number, number, number, number];
  zIndex: number;
};

export function buildPosterLayerEditJobs(
  doc: ImageEditorTextDocument,
  prompts: Record<string, string>,
  exportW: number,
  exportH: number,
): PosterLayerEditJob[] {
  const jobs: PosterLayerEditJob[] = [];
  doc.overlay.layers.forEach((layer, zIndex) => {
    const prompt = prompts[layer.id]?.trim() ?? "";
    if (!prompt) return;
    const extras = doc.extras[layer.id];
    if (posterOverlayLayerIsBackground(layer, extras, exportW, exportH)) return;
    jobs.push({
      layerId: layer.id,
      prompt,
      bbox: posterOverlayLayerNormalizedBbox(layer, extras, exportW, exportH),
      zIndex,
    });
  });
  return jobs.sort((a, b) => a.zIndex - b.zIndex);
}

export async function runPosterLayerEdits(opts: {
  doc: ImageEditorTextDocument;
  imageUrl: string;
  displayUrl: string | null;
  exportW: number;
  exportH: number;
  jobs: PosterLayerEditJob[];
  projectId?: string | null;
}): Promise<{ doc: ImageEditorTextDocument; projectId: string; resultUrl: string }> {
  if (!opts.jobs.length) throw new Error("没有可提交的图层");
  let projectId = opts.projectId?.trim() ?? "";
  if (!projectId) {
    const project = await createImageLayerProject({ title: "海报设计 · 图层" });
    projectId = project.id;
  }

  let next = opts.doc;
  let lastResultUrl = "";

  const pieceJobs = opts.jobs.filter((job) => {
    const src = next.extras[job.layerId]?.posterSrc?.trim();
    return Boolean(src);
  });
  const bboxJobs = opts.jobs.filter((job) => !next.extras[job.layerId]?.posterSrc?.trim());

  for (const job of pieceJobs) {
    const src = next.extras[job.layerId]!.posterSrc!.trim();
    const edited = await retouchPosterPieceSrc(src, job.prompt, projectId);
    lastResultUrl = edited;
    next = patchPosterLayerSrc(next, job.layerId, edited);
  }

  if (bboxJobs.length > 0) {
    const base = opts.displayUrl ?? opts.imageUrl;
    const layerIds = next.overlay.layers.map((l) => l.id);
    const compositeDataUrl = await flattenImageEditorTextLayers(base, opts.exportW, opts.exportH, layerIds);
    const remote = await ensureRemoteImageUrl(compositeDataUrl, projectId);
    const result = await editImageLayer({
      compositeImageUrl: remote,
      edits: bboxJobs.map((job) => ({ bbox: job.bbox, prompt: job.prompt })),
      projectId,
      modelKey: IMAGE_EDITOR_POSTER_LAYER_MODEL,
    });
    lastResultUrl = result.imageUrl;
    for (const job of bboxJobs) {
      const patchUrl = await cropImageUrlNormalizedBbox(
        result.imageUrl,
        job.bbox,
        opts.exportW,
        opts.exportH,
      );
      next = patchPosterLayerSrc(next, job.layerId, patchUrl);
    }
  }

  if (!lastResultUrl) throw new Error("改层未产生结果");
  return { doc: next, projectId, resultUrl: lastResultUrl };
}