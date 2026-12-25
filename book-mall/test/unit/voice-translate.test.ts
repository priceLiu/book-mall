import { describe, expect, it } from "vitest";

import {
  restoreSpeakerLabels,
  translateChatParams,
} from "@/lib/voice/voice-translate";

describe("translateChatParams", () => {
  it("turns thinking off for Qwen flash translation", () => {
    expect(translateChatParams("qwen3.5-flash")).toEqual({
      enable_thinking: false,
    });
    expect(translateChatParams("qwen3.6-flash")).toEqual({
      enable_thinking: false,
    });
  });

  it("turns thinking off for DeepSeek V4 fallback", () => {
    expect(translateChatParams("deepseek-v4-flash")).toEqual({
      enable_thinking: false,
      thinking_mode: "disabled",
    });
  });
});

describe("restoreSpeakerLabels", () => {
  it("puts original Chinese speaker labels back after translation", () => {
    expect(
      restoreSpeakerLabels(
        "男1\n今天开会。\n\n女1\n我有空。",
        "Male 1\nLet's meet today.\n\nFemale 1\nI'm free.",
      ),
    ).toBe("男1\nLet's meet today.\n\n女1\nI'm free.");
  });
});
