import { describe, expect, it } from "vitest";

import {
  asrUsesSyncFlash,
  parseAsrSentencesFromFlashOutput,
} from "@/lib/gateway/dashscope-client";
import { GATEWAY_CANONICAL_REGISTRY } from "@/lib/platform-model/canonical-registry";
import {
  isVoiceAsrFiletransModel,
  isVoiceOmniChatModel,
  voiceInlineVendorModel,
  voiceVendorModelKey,
} from "@/lib/voice/voice-gateway-models";

describe("voice gateway model mapping", () => {
  it("maps PRD ids onto published Gateway keys", () => {
    expect(voiceVendorModelKey("funasr")).toBe("fun-asr");
    expect(voiceVendorModelKey("sensevoice")).toBe("fun-asr");
    expect(voiceVendorModelKey("aliyun-nls-asr")).toBe("paraformer-v2");
    expect(voiceVendorModelKey("qwen-audio")).toBe("qwen3-omni-flash");
  });

  it("keeps flash and filetrans as separate selectable models", () => {
    const flash = GATEWAY_CANONICAL_REGISTRY.find(
      (item) => item.canonicalModelKey === "qwen-audio-3.1-asr-flash",
    );
    const filetrans = GATEWAY_CANONICAL_REGISTRY.find(
      (item) => item.canonicalModelKey === "qwen-audio-3.1-asr-flash-filetrans",
    );
    expect(flash?.displayName).toBe("Qwen Audio 3.1 ASR · 说话人分离");
    expect(filetrans?.displayName).toBe("Qwen Audio 3.1 ASR · 长音频");
    expect(flash?.displayName).not.toBe(filetrans?.displayName);
  });

  it("opens transcribe for Gateway ASR and Omni models", () => {
    expect(isVoiceAsrFiletransModel("funasr")).toBe(true);
    expect(isVoiceAsrFiletransModel("qwen3-asr-flash")).toBe(true);
    expect(isVoiceAsrFiletransModel("aliyun-nls-asr")).toBe(true);
    expect(isVoiceOmniChatModel("qwen3-omni-flash")).toBe(true);
    expect(isVoiceOmniChatModel("qwen-audio")).toBe(true);
    expect(isVoiceAsrFiletransModel("whisper")).toBe(false);
    expect(voiceInlineVendorModel("qwen3-asr-flash")).toBe("qwen3-asr-flash");
    expect(asrUsesSyncFlash("qwen3-asr-flash")).toBe(true);
  });

  it("reads Qwen3 ASR Flash chat-style output", () => {
    expect(
      parseAsrSentencesFromFlashOutput({
        output: {
          choices: [{ message: { content: "你好，这是测试。" } }],
        },
      }),
    ).toEqual([{ beginMs: 0, endMs: 3000, text: "你好，这是测试。" }]);
  });
});
