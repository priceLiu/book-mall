/** 推荐模板占位（后续可接模板库 API） */
export type ImageEditorPosterTemplateSample = {
  id: string;
  label: string;
  /** 预览用纵横比 class */
  aspect: "3/4" | "9/16" | "1/1";
  /** 默认开板尺寸 */
  width: number;
  height: number;
  /** 可选缩略图 */
  thumbSrc?: string;
  gradient?: string;
};

export const IMAGE_EDITOR_POSTER_TEMPLATE_SAMPLES: ImageEditorPosterTemplateSample[] = [
  {
    id: "rec-promo",
    label: "大促狂欢",
    aspect: "3/4",
    width: 1242,
    height: 1656,
    gradient: "linear-gradient(145deg,#ff6b4a 0%,#ff2d55 55%,#7c3aed 100%)",
  },
  {
    id: "rec-summer",
    label: "夏日活动",
    aspect: "3/4",
    width: 1242,
    height: 1656,
    gradient: "linear-gradient(160deg,#3b82f6 0%,#06b6d4 50%,#fbbf24 100%)",
  },
  {
    id: "rec-work",
    label: "职场复盘",
    aspect: "3/4",
    width: 1242,
    height: 1656,
    gradient: "linear-gradient(180deg,#1e3a5f 0%,#2563eb 100%)",
  },
  {
    id: "rec-travel",
    label: "旅行攻略",
    aspect: "3/4",
    width: 1242,
    height: 1656,
    gradient: "linear-gradient(135deg,#0ea5e9 0%,#22c55e 100%)",
  },
  {
    id: "rec-art",
    label: "艺术展览",
    aspect: "3/4",
    width: 1242,
    height: 1656,
    gradient: "linear-gradient(145deg,#ecfdf5 0%,#d1fae5 55%,#86efac 100%)",
  },
  {
    id: "rec-wedding",
    label: "婚礼请柬",
    aspect: "9/16",
    width: 1242,
    height: 2208,
    gradient: "linear-gradient(160deg,#fdf2f8 0%,#fbcfe8 45%,#f472b6 100%)",
  },
];

export const IMAGE_EDITOR_POSTER_RECENT_KEY = "ecom-image-editor-poster-recent";

export type ImageEditorPosterRecentEntry = {
  id: string;
  label: string;
  width: number;
  height: number;
  thumbSrc?: string;
  trackId?: string;
  at: number;
};

export function readPosterRecent(): ImageEditorPosterRecentEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(IMAGE_EDITOR_POSTER_RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ImageEditorPosterRecentEntry[]) : [];
  } catch {
    return [];
  }
}

export function rememberPosterRecent(entry: Omit<ImageEditorPosterRecentEntry, "at">) {
  const next: ImageEditorPosterRecentEntry = { ...entry, at: Date.now() };
  const list = [next, ...readPosterRecent().filter((item) => item.id !== entry.id)].slice(0, 12);
  try {
    window.localStorage.setItem(IMAGE_EDITOR_POSTER_RECENT_KEY, JSON.stringify(list));
  } catch {
    /* 本机偏好 */
  }
  return list;
}