import { describe, expect, it } from "vitest";

import {
  buildVolcengineImageGenerationsBody,
  buildVolcengineImageLogResultSummary,
  extractVolcengineImageGenerationImages,
  resolveSeedreamSequentialImageGeneration,
} from "@/lib/gateway/volcengine-image-generations-proxy";
import { resolveVolcengineModelKey } from "@/lib/gateway/volcengine-chat-models";

describe("extractVolcengineImageGenerationImages", () => {
  it("reads OpenAI-style data[].url", () => {
    expect(
      extractVolcengineImageGenerationImages({
        data: [{ url: "https://cdn.example/out.png", size: "2048x2048" }],
      }),
    ).toEqual([{ url: "https://cdn.example/out.png" }]);
  });

  it("reads results[].url (DashScope-shaped payload)", () => {
    expect(
      extractVolcengineImageGenerationImages({
        results: [{ url: "https://cdn.example/from-results.png" }],
      }),
    ).toEqual([{ url: "https://cdn.example/from-results.png" }]);
  });

  it("reads nested output.results", () => {
    expect(
      extractVolcengineImageGenerationImages({
        output: {
          task_status: "SUCCEEDED",
          results: [{ url: "https://cdn.example/nested.png" }],
        },
      }),
    ).toEqual([{ url: "https://cdn.example/nested.png" }]);
  });

  it("skips empty data rows that only have size", () => {
    expect(
      extractVolcengineImageGenerationImages({
        data: [{ size: "2048x2048" }],
      }),
    ).toEqual([]);
  });

  it("reads b64_json when url is absent", () => {
    expect(
      extractVolcengineImageGenerationImages({
        data: [{ b64_json: "iVBORw0KGgo=" }],
      }),
    ).toEqual([{ b64: "iVBORw0KGgo=" }]);
  });
});

describe("resolveSeedreamSequentialImageGeneration", () => {
  it("omits sequential mode for Seedream 5.0 Pro (layer split)", () => {
    expect(resolveSeedreamSequentialImageGeneration("doubao-seedream-5-0-pro")).toBeNull();
    expect(
      resolveSeedreamSequentialImageGeneration("doubao-seedream-5-0-pro-260628", 4),
    ).toBeNull();
  });

  it("omits sequential mode after Lite remap to Seedream 5.0 Pro", () => {
    expect(resolveSeedreamSequentialImageGeneration("doubao-seedream-5-0-lite")).toBeNull();
    expect(
      resolveSeedreamSequentialImageGeneration("doubao-seedream-5-0-lite", 3),
    ).toBeNull();
  });
});

describe("resolveVolcengineModelKey · retired Seedream", () => {
  it("maps Lite and 4.5 keys to official Seedream 5.0 Pro replacement", () => {
    expect(resolveVolcengineModelKey("doubao-seedream-5-0-lite")).toBe(
      "doubao-seedream-5-0-pro-260628",
    );
    expect(resolveVolcengineModelKey("doubao-seedream-5-0-260128")).toBe(
      "doubao-seedream-5-0-pro-260628",
    );
    expect(resolveVolcengineModelKey("doubao-seedream-4-5")).toBe(
      "doubao-seedream-5-0-pro-260628",
    );
    expect(resolveVolcengineModelKey("doubao-seedream-4-5-251128")).toBe(
      "doubao-seedream-5-0-pro-260628",
    );
  });
});

describe("buildVolcengineImageGenerationsBody", () => {
  it("does not send sequential_image_generation for Pro layer decompose", () => {
    const body = buildVolcengineImageGenerationsBody({
      model: "doubao-seedream-5-0-pro",
      prompt: "将图片进行精确图层分离",
      image: "https://cdn.example/in.jpg",
      parameters: { size: "auto", output_format: "jpeg", layer_decomposition: true },
    });
    expect(body.model).toBe("doubao-seedream-5-0-pro-260628");
    expect(body).not.toHaveProperty("sequential_image_generation");
    expect(body.output_format).toBe("jpeg");
    expect(body.layer_decomposition).toBe(true);
  });

  it("sends Seedream 5.5 transparent background for cutout", () => {
    const body = buildVolcengineImageGenerationsBody({
      model: "doubao-seedream-5-5",
      prompt: "提取参考图里的人物和宠物。输出透明背景。",
      image: "https://cdn.example/in.jpg",
      parameters: { output_format: "png", background: "transparent" },
    });
    expect(body.output_format).toBe("png");
    expect(body.background).toBe("transparent");
    expect(body).not.toHaveProperty("sequential_image_generation");
  });
});

describe("buildVolcengineImageLogResultSummary", () => {
  it("keeps vendor data urls instead of only imageCount", () => {
    const raw = {
      model: "doubao-seedream-5-0-260128",
      data: [{ url: "https://cdn.example/out.png", size: "2048x2048" }],
      usage: { generated_images: 1 },
    };
    const images = extractVolcengineImageGenerationImages(raw);
    expect(buildVolcengineImageLogResultSummary(raw, images)).toEqual({
      model: "doubao-seedream-5-0-260128",
      data: [{ url: "https://cdn.example/out.png", size: "2048x2048" }],
      usage: { generated_images: 1 },
      imageCount: 1,
      imageUrls: ["https://cdn.example/out.png"],
    });
  });
});
