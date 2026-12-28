import { describe, expect, it } from "vitest";

import { SBV1_DOCK_VIDEO_MODEL_KEYS } from "@/lib/canvas/sbv1-dock-video-model-keys";

describe("SBV1_DOCK_VIDEO_MODEL_KEYS", () => {
  it("includes today's KIE video models", () => {
    expect(SBV1_DOCK_VIDEO_MODEL_KEYS).toEqual(
      expect.arrayContaining([
        "bytedance/seedance-2",
        "bytedance/seedance-2-5",
        "kling-4.0",
        "kling-4.0-flash",
        "kling-4.5-preview",
        "happywan/video",
        "happywan/video-prime",
        "muse/video-2-0",
      ]),
    );
  });
});
