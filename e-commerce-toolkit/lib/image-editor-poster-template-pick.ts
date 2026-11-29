/** 海报模板面板 → 替换弹层 → 落画布 */
export type ImageEditorPosterTemplatePick = {
  id: string;
  label: string;
  width: number;
  height: number;
  /** catalog 相对路径 `/image-editor/poster-templates/...` */
  thumbSrc?: string;
  /** 美图 trackId · 拆层入库主键（经 `posterTemplateDecomposePosterId` 规范化） */
  trackId?: string;
};