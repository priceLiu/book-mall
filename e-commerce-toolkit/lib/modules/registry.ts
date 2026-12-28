export type EcomModuleKind = "image" | "video" | "brand";

export type EcomModuleDef = {
  id: string;
  title: string;
  tagline: string;
  href: string;
  kind: EcomModuleKind;
  toolKey: string;
  action: string;
  tile: "light" | "dark" | "parchment";
};

export const VIDEO_PRESETS = [
  { slug: "motion", title: "视频动作", action: "motion" },
  { slug: "outfit", title: "穿搭动作迁移", action: "outfit" },
  { slug: "dance-swap", title: "卡点跳舞换装", action: "dance-swap" },
  { slug: "camera", title: "视频运镜", action: "camera" },
  { slug: "digital-human", title: "数字人", action: "digital-human" },
  { slug: "mirror-selfie", title: "户外对镜自拍", action: "mirror-selfie" },
] as const;

export function ecomToolKey(module: string, action: string): string {
  return `ecom-toolkit__${module}__${action}`;
}

export const ECOM_MODULES: EcomModuleDef[] = [
  {
    id: "product-creation",
    title: "电商产品主图创作",
    tagline: "卖点策略 + 主图文案与配图",
    href: "/ecom/product-creation",
    kind: "image",
    toolKey: "ecom-toolkit__main-image",
    action: "generate",
    tile: "light",
  },
  {
    id: "product-image-set",
    title: "AI 商品套图",
    tagline: "白底/卖点/场景套图 + 可选上架文案",
    href: "/ecom/product-image-set",
    kind: "image",
    toolKey: "ecom-toolkit__product-image-set",
    action: "generate",
    tile: "light",
  },
  {
    id: "main-image-hit-replica",
    title: "爆款图复刻",
    tagline: "上传爆款参考 · 换产品 · 一键同款结构出图",
    href: "/ecom/main-image-hit-replica",
    kind: "image",
    toolKey: "ecom-toolkit__main-image-hit-replica",
    action: "replicate",
    tile: "light",
  },
  {
    id: "ai-detail-page",
    title: "产品详情页模块出图",
    tagline: "无参考图 · 16 模块 · 9 品类 · 自动子维度",
    href: "/ecom/ai-detail-page",
    kind: "image",
    toolKey: "ecom-toolkit__ai-detail-page",
    action: "generate",
    tile: "light",
  },
  {
    id: "detail-page-creation",
    title: "详情长图分屏创作",
    tagline: "架构 + 分屏文案 · 助手 Step · 可接主图策略",
    href: "/ecom/detail-page-creation",
    kind: "image",
    toolKey: "ecom-toolkit__detail-page",
    action: "panel",
    tile: "dark",
  },
  {
    id: "detail-page-suite",
    title: "服装详情套图（模板）",
    tagline: "无参考图 · 七维 + 平台模板 · 12 模块最多 49 张",
    href: "/ecom/detail-page-suite",
    kind: "image",
    toolKey: "ecom-toolkit__detail-page-suite",
    action: "generate",
    tile: "light",
  },
  {
    id: "detail-page-suite-replica",
    title: "产品详情页套图复刻",
    tagline: "上传参考长图 · 拆入固定 12 模块 · 自家卖点出图",
    href: "/ecom/detail-page-suite-replica",
    kind: "image",
    toolKey: "ecom-toolkit__detail-page-suite-replica",
    action: "generate",
    tile: "light",
  },
  {
    id: "detail-page-suite-hit",
    title: "学竞品结构 · 原创详情",
    tagline: "竞品只学结构/氛围 · 卡位可调 · 文案原创、只用自家图",
    href: "/ecom/detail-page-suite-hit",
    kind: "image",
    toolKey: "ecom-toolkit__detail-page-suite-hit",
    action: "generate",
    tile: "light",
  },
  {
    id: "hand-craft",
    title: "手办盲盒 SOP",
    tagline: "线稿转潮玩盲盒 IP 全案",
    href: "/ecom/hand-craft",
    kind: "image",
    toolKey: "ecom-toolkit__hand-craft",
    action: "generate",
    tile: "parchment",
  },
  {
    id: "ecom-music",
    title: "电商音乐",
    tagline: "生成 / 延续 / 翻唱 / 分轨 · KIE Music API",
    href: "/ecom/music",
    kind: "video",
    toolKey: "ecom-toolkit__music",
    action: "generate",
    tile: "dark",
  },
  {
    id: "image-layer",
    title: "图片处理",
    tagline: "背景与主体 · 擦除重绘 · AI 拆层",
    href: "/ecom/image-layer",
    kind: "image",
    toolKey: "ecom-toolkit__image-layer",
    action: "layer",
    tile: "light",
  },
  {
    id: "image-editor",
    title: "图片编辑",
    tagline: "裁剪尺寸 · 抠图 · 调色 · AI 消除（电商工作台）",
    href: "/ecom/image-editor",
    kind: "image",
    toolKey: "ecom-toolkit__image-editor",
    action: "edit",
    tile: "light",
  },
  {
    id: "media-decompose",
    title: "拆图拆视频",
    tagline: "图片/视频反推拆解 · 分镜与生图提示词",
    href: "/ecom/media-decompose",
    kind: "image",
    toolKey: "ecom-toolkit__media-decompose",
    action: "decompose",
    tile: "light",
  },
  {
    id: "film-pull",
    title: "专业拉片",
    tagline: "工业化逐镜拉片 · 换角 · 合成成片",
    href: "/ecom/film-pull",
    kind: "video",
    toolKey: "ecom-toolkit__film-pull",
    action: "analyze",
    tile: "dark",
  },
  {
    id: "seed-video",
    title: "服装种草视频",
    tagline: "素材策划 + 30s 种草短视频成片",
    href: "/ecom/seed-video",
    kind: "video",
    toolKey: "ecom-toolkit__seed-video",
    action: "generate",
    tile: "dark",
  },
  {
    id: "model-shot",
    title: "服装模特图",
    tagline: "多姿势模特图编排 + 上身展示",
    href: "/ecom/model-shot",
    kind: "image",
    toolKey: "ecom-toolkit__model-shot",
    action: "tryon",
    tile: "dark",
  },
  {
    id: "model-tryon",
    title: "模特试衣",
    tagline: "上下装 AI 试衣 · 保存成片",
    href: "/ecom/model-tryon",
    kind: "image",
    toolKey: "ecom-toolkit__model-tryon",
    action: "tryon",
    tile: "light",
  },
  {
    id: "storyboard-micro-drama",
    title: "电商口播故事版",
    tagline: "口播带货故事版与整片视频",
    href: "/ecom/storyboard/micro-drama",
    kind: "video",
    toolKey: "ecom-toolkit__storyboard",
    action: "video",
    tile: "parchment",
  },
  ...VIDEO_PRESETS.map((p, i) => ({
    id: `video-${p.slug}`,
    title: p.title,
    tagline: "短视频带货模板",
    href: p.slug === "outfit" ? "/ecom/outfit-video" : `/ecom/video/${p.slug}`,
    kind: "video" as const,
    toolKey: "ecom-toolkit__video",
    action: p.action,
    tile: (i % 2 === 0 ? "dark" : "light") as "light" | "dark",
  })),
  {
    id: "ip",
    title: "IP 母版",
    tagline: "角色与吉祥物资产",
    href: "/brand/ip",
    kind: "image",
    toolKey: "ecom-toolkit__ip",
    action: "character",
    tile: "parchment",
  },
  {
    id: "poster",
    title: "海报设计",
    tagline: "电商设计室 · 海报画布与模板",
    href: "/ecom/poster-design",
    kind: "image",
    toolKey: "ecom-toolkit__poster",
    action: "generate",
    tile: "light",
  },
  {
    id: "vi",
    title: "品牌VI表情包SOP",
    tagline: "套件化品牌素材",
    href: "/brand/vi",
    kind: "image",
    toolKey: "ecom-toolkit__vi",
    action: "emoji-pack",
    tile: "dark",
  },
  {
    id: "promo",
    title: "宣传片制作",
    tagline: "多镜脚本与分镜包",
    href: "/brand/promo",
    kind: "video",
    toolKey: "ecom-toolkit__promo",
    action: "script",
    tile: "parchment",
  },
  {
    id: "ad",
    title: "广告短片",
    tagline: "15–60 秒广告分镜",
    href: "/brand/ad",
    kind: "video",
    toolKey: "ecom-toolkit__ad",
    action: "script",
    tile: "light",
  },
];

export function findModuleByHref(href: string): EcomModuleDef | undefined {
  return ECOM_MODULES.find((m) => m.href === href);
}

const SUITE_HIT_MENU_TITLE = "学竞品结构 · 原创详情";
const LEGACY_SUITE_HIT_TITLES = new Set(["爆款详情页套图", "学竞品结构·原创详情"]);

/** 工作区顶栏 / 项目列表与左侧菜单对齐；旧项目名「爆款详情页套图」视为同一页。 */
export function resolveSuiteHitWorkspaceTitle(projectTitle: string | null | undefined): string {
  const raw = projectTitle?.trim() ?? "";
  if (!raw || LEGACY_SUITE_HIT_TITLES.has(raw)) return SUITE_HIT_MENU_TITLE;
  return raw;
}

export const SUITE_APLUS_MENU_TITLE = "产品详情页模块出图";
const LEGACY_SUITE_APLUS_TITLES = new Set([
  "AI 详情页",
  "A+ 详情模块出图",
  "A+详情模块出图",
]);

/** 工作区顶栏 / 项目列表与左侧菜单对齐；旧默认项目名视为同一页。 */
export function resolveSuiteAplusWorkspaceTitle(
  projectTitle: string | null | undefined,
): string {
  const raw = projectTitle?.trim() ?? "";
  if (!raw || LEGACY_SUITE_APLUS_TITLES.has(raw)) return SUITE_APLUS_MENU_TITLE;
  return raw;
}

export const SUITE_REPLICA_MENU_TITLE = "产品详情页套图复刻";
const LEGACY_SUITE_REPLICA_TITLES = new Set([
  "详情页套图复刻",
  "参考详情 → 标准套图",
  "参考详情→标准套图",
]);

/** 工作区顶栏 / 项目列表与左侧菜单对齐；旧默认项目名视为同一页。 */
export function resolveSuiteReplicaWorkspaceTitle(
  projectTitle: string | null | undefined,
): string {
  const raw = projectTitle?.trim() ?? "";
  if (!raw || LEGACY_SUITE_REPLICA_TITLES.has(raw)) return SUITE_REPLICA_MENU_TITLE;
  return raw;
}
