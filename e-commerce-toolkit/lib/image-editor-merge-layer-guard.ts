export const IMAGE_EDITOR_MERGE_LAYER_ALERT_TITLE = "先合并图层";

/** 与扩图 / 重绘 / 抠图 / 分层等入口共用文案结构 */
export function imageEditorMergeLayerAlertMessage(feature: string): string {
  return `先合并图层，才能${feature}。`;
}

/** 海报画布仍有可编辑叠层时，不可直接进入图片编辑工作区 */
export function posterBlocksSwitchToImageEdit(hasImage: boolean, overlayLayerCount: number): boolean {
  return hasImage && overlayLayerCount > 0;
}