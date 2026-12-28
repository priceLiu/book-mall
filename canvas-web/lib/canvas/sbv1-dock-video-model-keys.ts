import { STORY_PRO_VIDEO_MINIMAX_MODEL_KEYS } from "@/lib/canvas/story-prompts";
import { SBV1_VOLCENGINE_GATEWAY_MODEL_KEYS } from "@/lib/canvas/sbv1-video-models";

/**
 * 视频合成 dock 可选模型（统一选择器 · 单列列表）。
 * - Volcengine Seedance：SBV1_VOLCENGINE_GATEWAY_MODEL_KEYS
 * - KIE 可灵 i2v / 多镜头 / 动作控制：经 KIE Gateway 成片
 * - 百炼 R2V 多参 / 全能参考：经 runRefVideoEngineNode
 */
export const SBV1_DOCK_EXTRA_VIDEO_MODEL_KEYS = [
  "kling-3.0/video",
  "kling/v3-turbo-image-to-video",
  "wan/2-7-image-to-video",
  "kling-2.6/motion-control",
  "kling-3.0/motion-control",
  /** HappyHorse 1.0 · 文/图/参考生视频（百炼 DashScope） */
  "happyhorse-1.0-t2v",
  "happyhorse-1.0-i2v",
  "happyhorse-1.0-r2v",
  "happyhorse-1.1-t2v",
  "happyhorse-1.1-i2v",
  "happyhorse-1.1-r2v",
  "wan2.7-r2v",
  "wan2.6-t2v",
  "wan2.7-t2v",
  "wan3.0-video",
  "wan3.0-video-prime",
  "bytedance/seedance-2",
  "bytedance/seedance-2-5",
  "kling-4.0",
  "kling-4.0-flash",
  "kling-4.5-preview",
  "happywan/video",
  "happywan/video-prime",
  "muse/video-2-0",
  ...STORY_PRO_VIDEO_MINIMAX_MODEL_KEYS,
] as const;

export const SBV1_DOCK_VIDEO_MODEL_KEYS = [
  ...SBV1_VOLCENGINE_GATEWAY_MODEL_KEYS,
  ...SBV1_DOCK_EXTRA_VIDEO_MODEL_KEYS,
] as const;
