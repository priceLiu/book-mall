import { describe, expect, it } from "vitest";

import { filterVideoModelsForMode } from "../../lib/seed-video-workflow";

const KEYS = [
  "wan2.7-r2v",
  "wan3.0-video",
  "bytedance/seedance-2-5",
  "kling-4.0",
  "happywan/video",
  "muse/video-2-0",
];

describe("filterVideoModelsForMode", () => {
  it("keeps 2026 KIE video models in direct and fine modes", () => {
    expect(filterVideoModelsForMode(KEYS, true)).toEqual(
      expect.arrayContaining([
        "bytedance/seedance-2-5",
        "kling-4.0",
        "happywan/video",
        "muse/video-2-0",
      ]),
    );
    expect(filterVideoModelsForMode(KEYS, false)).toEqual(
      expect.arrayContaining([
        "bytedance/seedance-2-5",
        "kling-4.0",
        "happywan/video",
        "muse/video-2-0",
      ]),
    );
  });
});
