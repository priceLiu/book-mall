import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { readSeedreamImageUrlsFromLogResult } from "@/lib/canvas/canvas-seedream-sync-image-recover";
import { getSeedreamDispatchSubmitTimeoutMs } from "@/lib/generation/traffic-control/constants";

describe("readSeedreamImageUrlsFromLogResult", () => {
  it("reads imageUrls first", () => {
    expect(
      readSeedreamImageUrlsFromLogResult({
        imageUrls: ["https://cdn.example/a.jpeg"],
        data: [{ url: "https://cdn.example/ignored.jpeg" }],
      }),
    ).toEqual(["https://cdn.example/a.jpeg"]);
  });

  it("falls back to data[].url", () => {
    expect(
      readSeedreamImageUrlsFromLogResult({
        data: [{ url: "https://cdn.example/b.jpeg", size: "1600x2848" }],
      }),
    ).toEqual(["https://cdn.example/b.jpeg"]);
  });

  it("returns empty for missing urls", () => {
    expect(readSeedreamImageUrlsFromLogResult({ imageCount: 1 })).toEqual([]);
    expect(readSeedreamImageUrlsFromLogResult(null)).toEqual([]);
  });
});

describe("getSeedreamDispatchSubmitTimeoutMs", () => {
  it("is longer than the default 90s createTask timeout", () => {
    expect(getSeedreamDispatchSubmitTimeoutMs()).toBeGreaterThan(90_000);
  });
});

describe("canvas Seedream Gateway path", () => {
  it("uses in-process Gateway instead of public HTTP self-call", () => {
    const src = readFileSync(
      resolve(__dirname, "../../lib/canvas/canvas-gateway-client.ts"),
      "utf8",
    );
    expect(src).toContain("runGatewayV1VolcengineImageGenerations");
    expect(src).not.toContain("gatewayV1VolcengineImageGenerations");
  });
});
