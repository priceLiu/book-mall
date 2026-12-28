import { describe, expect, it } from "vitest";

import {
  buildKie2026ImageCreateArgs,
  buildKie2026VideoCreateArgs,
  buildKieMusicCreateArgs,
  kie2026ModelDisplayName,
  resolveKieMusicUpstreamModel,
} from "@/lib/gateway/kie-2026-12-models";
import { resolveKieCodexUpstreamModel } from "@/lib/gateway/kie-codex-chat";
import { buildCanvasVideoKieInput } from "@/lib/canvas/canvas-video-kie";

describe("kie 2026-12 body builders", () => {
  it("seedance uses reference images unless first/last frames are explicit", () => {
    const refs = buildKie2026VideoCreateArgs({
      modelKey: "bytedance/seedance-2",
      prompt: "run",
      imageUrls: ["https://cdn.example/a.png", "https://cdn.example/b.png"],
    });
    expect(refs?.input.reference_image_urls).toEqual([
      "https://cdn.example/a.png",
      "https://cdn.example/b.png",
    ]);
    expect(refs?.input.first_frame_url).toBeUndefined();

    const frames = buildKie2026VideoCreateArgs({
      modelKey: "bytedance/seedance-2-5",
      prompt: "run",
      imageUrls: ["https://cdn.example/a.png"],
      params: {
        first_frame_url: "https://cdn.example/a.png",
        last_frame_url: "https://cdn.example/z.png",
      },
    });
    expect(frames?.model).toBe("bytedance/seedance-2-5");
    expect(frames?.input.first_frame_url).toBe("https://cdn.example/a.png");
    expect(frames?.input.last_frame_url).toBe("https://cdn.example/z.png");
    expect(frames?.input.reference_image_urls).toBeUndefined();
  });

  it("gpt image 2.6 switches to image-to-image when refs exist", () => {
    const t2i = buildKie2026ImageCreateArgs({
      modelKey: "gpt-image-2-6-flare",
      prompt: "cat",
    });
    expect(t2i?.model).toBe("gpt-image-2-6/flare-text-to-image");

    const i2i = buildKie2026ImageCreateArgs({
      modelKey: "gpt-image-2-6-economy",
      prompt: "cat",
      imageUrls: ["https://cdn.example/a.png"],
    });
    expect(i2i?.model).toBe("gpt-image-2-6/economy-image-to-image");
    expect(i2i?.input.input_urls).toEqual(["https://cdn.example/a.png"]);
  });

  it("maps legacy suno key to music api generate", () => {
    expect(resolveKieMusicUpstreamModel("suno/generate")).toBe(
      "ai-music-api/generate",
    );
    const built = buildKieMusicCreateArgs({
      modelKey: "suno/generate",
      prompt: "city pop",
    });
    expect(built.model).toBe("ai-music-api/generate");
    expect(built.input.model).toBe("V6");
    expect(built.input.custom_mode).toBe(false);
  });

  it("builds capability-specific music bodies", () => {
    const cover = buildKieMusicCreateArgs({
      modelKey: "ai-music-api/upload-and-cover-audio",
      prompt: "jazz cover",
      params: { upload_url: "https://cdn.example/a.mp3" },
    });
    expect(cover.input.upload_url).toBe("https://cdn.example/a.mp3");
    expect(cover.input.custom_mode).toBeUndefined();

    const stems = buildKieMusicCreateArgs({
      modelKey: "ai-music-api/separate-vocals",
      params: { audio_url: "https://cdn.example/a.mp3" },
    });
    expect(stems.input.audio_url).toBe("https://cdn.example/a.mp3");
    expect(stems.input.type).toBe("separate_vocal");
    expect(stems.input.prompt).toBeUndefined();
  });

  it("uses human display names so Nano Banana 2/3 sort together", () => {
    expect(kie2026ModelDisplayName("nano-banana-2")).toBe("Nano Banana 2");
    expect(kie2026ModelDisplayName("nano-banana-3")).toBe("Nano Banana 3");
    expect(kie2026ModelDisplayName("kling-4.0-flash")).toBe("Kling 4.0 Flash");
    expect(kie2026ModelDisplayName("bytedance/seedance-2")).toBe("Seedance 2.0");
    const names = [
      kie2026ModelDisplayName("nano-banana-3"),
      "Nano Banana 2",
    ].sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true, sensitivity: "base" }));
    expect(names).toEqual(["Nano Banana 2", "Nano Banana 3"]);
  });

  it("does not map astra to gpt-6-1-sol", () => {
    expect(resolveKieCodexUpstreamModel("gpt-6-3-astra")).toBe("gpt-6-3-astra");
    expect(resolveKieCodexUpstreamModel("gpt-6.3-astra")).toBe("gpt-6-3-astra");
    expect(resolveKieCodexUpstreamModel("gpt-5-5")).toBe("gpt-6-1-sol");
  });

  it("canvas seedance storyboard refs stay in reference mode", () => {
    const { model, input } = buildCanvasVideoKieInput({
      modelKey: "bytedance/seedance-2",
      prompt: "walk",
      imageUrl: "https://cdn.example/sheet.png",
      referenceImageUrls: ["https://cdn.example/role.png"],
    });
    expect(model).toBe("bytedance/seedance-2");
    expect(input.reference_image_urls).toEqual([
      "https://cdn.example/sheet.png",
      "https://cdn.example/role.png",
    ]);
    expect(input.first_frame_url).toBeUndefined();
  });

  it("canvas single image uses first frame for seedance i2v", () => {
    const { input } = buildCanvasVideoKieInput({
      modelKey: "bytedance/seedance-2-5",
      prompt: "walk",
      imageUrl: "https://cdn.example/first.png",
    });
    expect(input.first_frame_url).toBe("https://cdn.example/first.png");
    expect(input.reference_image_urls).toBeUndefined();
  });
});
