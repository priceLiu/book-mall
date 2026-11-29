/**
 * 模板列表缩略图外框 · 对齐设计室瀑布流单元格（120×160 ≈ 3:4）。
 * 竖版视频封面实图 1242×1656（3:4）；侧栏列表格固定 3:4，与导出一致。
 */
export function imageEditorPosterTemplateListCellStyle(width: number, height: number): { aspectRatio: string } {
  if (width > height && width > 0 && height > 0) {
    return { aspectRatio: `${width} / ${height}` };
  }
  return { aspectRatio: "3 / 4" };
}

/** 页面轨道缩略图 · 按画布真实宽高比自适应 */
export function imageEditorPosterPageThumbStyle(
  width: number,
  height: number,
): { aspectRatio: string; width: string; maxHeight: string } {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  return { aspectRatio: `${w} / ${h}`, width: "100%", maxHeight: "min(36vh, 148px)" };
}