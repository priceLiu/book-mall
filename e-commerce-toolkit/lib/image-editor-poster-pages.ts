/** 海报设计 · 多页文档（页面轨） */
export type ImageEditorPosterPage = {
  id: string;
  width: number;
  height: number;
  imageUrl: string | null;
  /** 右栏「画布背景·图片」缩略图（拆层背景 OSS，与 imageUrl 白底合成区分） */
  bgPreviewUrl?: string | null;
  /** 该页文字/分层叠层 */
  textOverlayJson?: string | null;
  textExtrasJson?: string | null;
  selectedTextLayerId?: string | null;
  /** 刷新后会话里略过大图时标记 */
  imageOmitted?: boolean;
  /** 顶栏项目名称（合并记录等同名） */
  projectName?: string | null;
};

export const IMAGE_EDITOR_POSTER_DEFAULT_PAGE = {
  width: 1242,
  height: 1656,
} as const;

export function createImageEditorPosterPage(
  partial?: Partial<Pick<ImageEditorPosterPage, "width" | "height" | "imageUrl">>,
): ImageEditorPosterPage {
  return {
    id: `poster-page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    width: partial?.width ?? IMAGE_EDITOR_POSTER_DEFAULT_PAGE.width,
    height: partial?.height ?? IMAGE_EDITOR_POSTER_DEFAULT_PAGE.height,
    imageUrl: partial?.imageUrl ?? null,
  };
}

export function insertPosterPageAfter(
  pages: ImageEditorPosterPage[],
  afterId: string | null,
  page: ImageEditorPosterPage,
): ImageEditorPosterPage[] {
  if (!afterId) return [...pages, page];
  const idx = pages.findIndex((p) => p.id === afterId);
  if (idx < 0) return [...pages, page];
  const next = [...pages];
  next.splice(idx + 1, 0, page);
  return next;
}