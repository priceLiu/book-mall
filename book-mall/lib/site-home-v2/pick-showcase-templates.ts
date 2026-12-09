import type { QrTemplateJson } from "@/lib/quick-replica/qr-types";
import type { QuickReplicaGallerySnapshotPayload } from "@/lib/static-snapshots/quick-replica-gallery-payload";

const SHOWCASE_COUNT = 12;

function dedupeById(templates: QrTemplateJson[]): QrTemplateJson[] {
  const seen = new Set<string>();
  const out: QrTemplateJson[] = [];
  for (const t of templates) {
    if (!t.thumbnailUrl?.trim() || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

function shuffleTemplates<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

/** 首页广场精选 · 每次请求随机抽 12 条（含 video / image / character） */
export function pickHomeV2QuickReplicaShowcase(
  payload: QuickReplicaGallerySnapshotPayload,
  limit = SHOWCASE_COUNT,
): QrTemplateJson[] {
  const pool = dedupeById([
    ...(payload.templatesByCategory.video ?? []),
    ...(payload.templatesByCategory.image ?? []),
    ...(payload.templatesByCategory.character ?? []),
  ]);
  return shuffleTemplates(pool).slice(0, limit);
}
