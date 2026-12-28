import { ECOM_MODULES, type EcomModuleDef } from "@/lib/modules/registry";

/** 与 `ecom-sidebar-nav.ts` 侧栏「电商 / 营销」分组一致 */
const MARKETING_ECOM_VIDEO_IDS = new Set([
  "storyboard-micro-drama",
  "video-digital-human",
]);

const ECOM_HOME_ECOM_MODULE_IDS: readonly string[] = [
  "product-creation",
  "product-image-set",
  "main-image-hit-replica",
  "ai-detail-page",
  "detail-page-creation",
  "detail-page-suite",
  "detail-page-suite-replica",
  "detail-page-suite-hit",
  "media-decompose",
  "film-pull",
  "image-layer",
  "image-editor",
  "model-shot",
  "model-tryon",
  "ecom-music",
];

const ECOM_HOME_MARKETING_MODULE_IDS: readonly string[] = [
  "storyboard-micro-drama",
  "seed-video",
  "video-digital-human",
  "promo",
  "ad",
  "poster",
  "ip",
  "hand-craft",
  "vi",
];

export type EcomHomeLauncherCategory = {
  id: "ecom" | "marketing";
  label: string;
  modules: EcomModuleDef[];
};

function collectEcomCategoryModules(byId: Map<string, EcomModuleDef>): EcomModuleDef[] {
  const seen = new Set<string>();
  const out: EcomModuleDef[] = [];
  const push = (id: string) => {
    if (seen.has(id)) return;
    const m = byId.get(id);
    if (!m) return;
    seen.add(id);
    out.push(m);
  };

  for (const id of ECOM_HOME_ECOM_MODULE_IDS) push(id);
  for (const m of ECOM_MODULES) {
    if (
      m.kind === "video" &&
      m.href.startsWith("/ecom/") &&
      m.id !== "seed-video" &&
      m.id !== "film-pull" &&
      !MARKETING_ECOM_VIDEO_IDS.has(m.id)
    ) {
      push(m.id);
    }
  }
  return out;
}

export function buildEcomHomeLauncherCategories(): EcomHomeLauncherCategory[] {
  const byId = new Map(ECOM_MODULES.map((m) => [m.id, m]));
  const pick = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((m): m is EcomModuleDef => Boolean(m));

  return [
    { id: "ecom", label: "电商", modules: collectEcomCategoryModules(byId) },
    { id: "marketing", label: "营销", modules: pick(ECOM_HOME_MARKETING_MODULE_IDS) },
  ];
}