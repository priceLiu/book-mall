export type ImageEditorGenerationRecord = {
  id: string;
  imageUrl: string;
  width: number;
  height: number;
  createdAt: number;
  kind: "merge";
  label: string;
};

import { loadImageEditorImage } from "@/lib/image-editor-load-image";
import type { ImageEditorPosterPage } from "@/lib/image-editor-poster-pages";

const STORAGE_KEY = "ecom-image-editor-generation-records-v1";
const MAX_RECORDS = 24;
/** 单条 data URL 上限（localStorage）；过大时压成 JPEG */
export const IMAGE_EDITOR_GENERATION_RECORD_MAX_BYTES = 2_800_000;

export function readImageEditorGenerationRecords(): ImageEditorGenerationRecord[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ImageEditorGenerationRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row) =>
        row &&
        typeof row.id === "string" &&
        typeof row.imageUrl === "string" &&
        typeof row.width === "number" &&
        typeof row.height === "number",
    );
  } catch {
    return [];
  }
}

function writeRecords(rows: ImageEditorGenerationRecord[]): ImageEditorGenerationRecord[] {
  if (typeof localStorage === "undefined") return rows;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  } catch {
    const trimmed = rows.slice(0, Math.max(4, Math.floor(rows.length / 2)));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return readImageEditorGenerationRecords();
    }
  }
  return rows;
}

export function generationRecordFingerprint(imageUrl: string, width: number, height: number): string {
  const tail = imageUrl.length > 128 ? imageUrl.slice(-128) : imageUrl;
  const head = imageUrl.length > 128 ? imageUrl.slice(0, 128) : "";
  return `${width}x${height}:${imageUrl.length}:${head}:${tail}`;
}

export async function prepareGenerationRecordImageUrl(
  src: string,
  maxBytes = IMAGE_EDITOR_GENERATION_RECORD_MAX_BYTES,
): Promise<string | null> {
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.length <= maxBytes) return trimmed;
  const img = await loadImageEditorImage(trimmed);
  let canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  const tryEncode = (target: HTMLCanvasElement, quality: number) => {
    const jpeg = target.toDataURL("image/jpeg", quality);
    return jpeg.length <= maxBytes ? jpeg : null;
  };
  const longest = Math.max(canvas.width, canvas.height);
  if (longest > 1600) {
    const fit = 1600 / longest;
    const fitted = document.createElement("canvas");
    fitted.width = Math.max(1, Math.round(canvas.width * fit));
    fitted.height = Math.max(1, Math.round(canvas.height * fit));
    const fctx = fitted.getContext("2d");
    if (fctx) {
      fctx.fillStyle = "#ffffff";
      fctx.fillRect(0, 0, fitted.width, fitted.height);
      fctx.drawImage(canvas, 0, 0, fitted.width, fitted.height);
      canvas = fitted;
    }
  }
  for (const quality of [0.86, 0.74, 0.62, 0.5]) {
    const out = tryEncode(canvas, quality);
    if (out) return out;
  }
  let current = canvas;
  for (const scale of [0.8, 0.64, 0.5, 0.38, 0.28]) {
    const w = Math.max(1, Math.round(canvas.width * scale));
    const h = Math.max(1, Math.round(canvas.height * scale));
    const scaled = document.createElement("canvas");
    scaled.width = w;
    scaled.height = h;
    const sctx = scaled.getContext("2d");
    if (!sctx) continue;
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, w, h);
    sctx.drawImage(canvas, 0, 0, w, h);
    current = scaled;
    for (const quality of [0.72, 0.58, 0.46]) {
      const out = tryEncode(scaled, quality);
      if (out) return out;
    }
  }
  return current.toDataURL("image/jpeg", 0.46);
}

export async function commitImageEditorGenerationRecord(entry: {
  imageUrl: string;
  width: number;
  height: number;
  label: string;
}): Promise<ImageEditorGenerationRecord[] | null> {
  const imageUrl = await prepareGenerationRecordImageUrl(entry.imageUrl);
  if (!imageUrl) return null;
  const saved = pushImageEditorGenerationRecord({
    imageUrl,
    width: entry.width,
    height: entry.height,
    kind: "merge",
    label: entry.label,
  });
  return saved[0]?.imageUrl === imageUrl ? saved : null;
}

export function posterPageLooksMergedFlat(page: ImageEditorPosterPage): boolean {
  if (!page.imageUrl || page.imageOmitted) return false;
  if (!page.textOverlayJson) return true;
  try {
    const overlay = JSON.parse(page.textOverlayJson) as { layers?: unknown[] };
    return !Array.isArray(overlay.layers) || overlay.layers.length === 0;
  } catch {
    return false;
  }
}

export function backfillImageEditorGenerationRecords(
  entries: Array<{
    imageUrl: string;
    width: number;
    height: number;
    label?: string;
    createdAt?: number;
  }>,
): ImageEditorGenerationRecord[] {
  const records = readImageEditorGenerationRecords();
  const seen = new Set(records.map((row) => generationRecordFingerprint(row.imageUrl, row.width, row.height)));
  let changed = false;
  const merged: ImageEditorGenerationRecord[] = [...records];
  for (const entry of entries) {
    const url = entry.imageUrl.trim();
    if (!url || url.length > IMAGE_EDITOR_GENERATION_RECORD_MAX_BYTES) continue;
    const fp = generationRecordFingerprint(url, entry.width, entry.height);
    if (seen.has(fp)) continue;
    seen.add(fp);
    merged.unshift({
      id: `gen-${entry.createdAt ?? Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      imageUrl: url,
      width: entry.width,
      height: entry.height,
      createdAt: entry.createdAt ?? Date.now(),
      kind: "merge",
      label: entry.label ?? "合并图层",
    });
    changed = true;
  }
  if (!changed) return records;
  return writeRecords(merged.slice(0, MAX_RECORDS));
}

export function pushImageEditorGenerationRecord(
  entry: Omit<ImageEditorGenerationRecord, "id" | "createdAt">,
): ImageEditorGenerationRecord[] {
  if (!entry.imageUrl.trim() || entry.imageUrl.length > IMAGE_EDITOR_GENERATION_RECORD_MAX_BYTES) {
    return readImageEditorGenerationRecords();
  }
  const row: ImageEditorGenerationRecord = {
    ...entry,
    id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };
  const prev = readImageEditorGenerationRecords();
  const next = [row, ...prev].slice(0, MAX_RECORDS);
  return writeRecords(next);
}

export function removeImageEditorGenerationRecord(id: string): ImageEditorGenerationRecord[] {
  const next = readImageEditorGenerationRecords().filter((row) => row.id !== id);
  return writeRecords(next);
}