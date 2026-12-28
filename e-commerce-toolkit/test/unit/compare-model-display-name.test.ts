import { describe, expect, it } from "vitest";

import { compareModelDisplayName } from "../../lib/compare-model-display-name";
import { POSTER_MODEL_OPTIONS } from "../../lib/image-processing-presets";

describe("compareModelDisplayName", () => {
  it("orders Nano Banana 2 before Nano Banana 3", () => {
    const names = ["Nano Banana 3", "Nano Banana 2", "GPT Image 2.6 Flare"];
    expect([...names].sort(compareModelDisplayName)).toEqual([
      "GPT Image 2.6 Flare",
      "Nano Banana 2",
      "Nano Banana 3",
    ]);
  });

  it("treats hyphenated keys as the same family as spaced names", () => {
    const names = ["Nano Banana 3", "nano-banana-2"];
    expect([...names].sort(compareModelDisplayName)).toEqual([
      "nano-banana-2",
      "Nano Banana 3",
    ]);
  });
});

describe("POSTER_MODEL_OPTIONS", () => {
  it("is sorted by label", () => {
    const labels = POSTER_MODEL_OPTIONS.map((o) => o.label);
    expect(labels).toEqual([...labels].sort(compareModelDisplayName));
  });
});
