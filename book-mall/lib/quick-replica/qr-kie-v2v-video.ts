/** QuickReplica · KIE 视频生视频（需参考视频）模型 */
export const QR_WAN_26_V2V_MODEL_KEY = "wan/2-6-video-to-video" as const;

export function isQrKieVideoToVideoModelKey(modelKey: string): boolean {
  return modelKey.trim() === QR_WAN_26_V2V_MODEL_KEY;
}

/** 工作区须上传参考视频的 kind / 模型组合 */
export function qrVideoDraftRequiresReferenceVideo(
  kind: string,
  modelKey: string,
): boolean {
  const k = kind.trim();
  if (k === "frame-to-video" || k === "smart-shot") return true;
  if (k === "text-to-video" && isQrKieVideoToVideoModelKey(modelKey)) return true;
  return isQrKieVideoToVideoModelKey(modelKey);
}