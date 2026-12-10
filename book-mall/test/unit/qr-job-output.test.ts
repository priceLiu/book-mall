import { describe, expect, it } from "vitest";

import { extractQrJobOutputUrl } from "@/lib/quick-replica/qr-job-output";

describe("extractQrJobOutputUrl", () => {
  it("reads video_url from flat summary", () => {
    expect(
      extractQrJobOutputUrl({ video_url: "https://cdn.example.com/out.mp4" }),
    ).toEqual({ url: "https://cdn.example.com/out.mp4", mediaType: "video" });
  });

  it("reads url from KIE resultJson", () => {
    expect(
      extractQrJobOutputUrl({
        state: "success",
        resultJson: JSON.stringify({
          resultUrls: ["https://cdn.example.com/motion.mp4"],
        }),
      }),
    ).toEqual({ url: "https://cdn.example.com/motion.mp4", mediaType: "video" });
  });

  it("reads resultUrls array at root", () => {
    expect(
      extractQrJobOutputUrl({
        state: "success",
        resultUrls: ["https://kie.ai/drive/video/sample.mp4"],
      }),
    ).toEqual({
      url: "https://kie.ai/drive/video/sample.mp4",
      mediaType: "video",
    });
  });

  it("reads Dashscope sync imageUrls", () => {
    expect(
      extractQrJobOutputUrl({
        sync: true,
        imageUrls: ["https://cdn.example.com/qwen.png"],
        imageCount: 1,
        output: {
          task_status: "SUCCEEDED",
          choices: [
            {
              message: { content: [{ image: "https://cdn.example.com/qwen.png" }] },
            },
          ],
        },
      }),
    ).toEqual({ url: "https://cdn.example.com/qwen.png", mediaType: "image" });
  });

  it("reads demo_audio from voice clone summary", () => {
    expect(
      extractQrJobOutputUrl({
        demo_audio: "https://cdn.example.com/demo.mp3",
        voice_id: "QrClone_abc",
      }),
    ).toEqual({ url: "https://cdn.example.com/demo.mp3", mediaType: "audio" });
  });

  it("treats extensionless OSS url as video (not image)", () => {
    expect(
      extractQrJobOutputUrl({
        url: "https://tool-mall.oss-cn-guangzhou.aliyuncs.com/canvas/user/u1/out-abc123",
      }),
    ).toEqual({
      url: "https://tool-mall.oss-cn-guangzhou.aliyuncs.com/canvas/user/u1/out-abc123",
      mediaType: "video",
    });
  });
});
