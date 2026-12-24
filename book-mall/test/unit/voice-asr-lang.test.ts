import { describe, expect, it } from "vitest";

import { voiceAsrHintsForSourceLang } from "@/lib/voice/voice-asr-lang";
import { qwenLanguageTypeForVoiceLang } from "@/lib/voice/voice-tts";

describe("voiceAsrHintsForSourceLang", () => {
  it("keeps dialect wording for Chinese dialect sources", () => {
    expect(voiceAsrHintsForSourceLang("sichuan")).toEqual({
      keepDialect: true,
      qwen3Language: "zh",
      languageHints: ["zh"],
    });
    expect(voiceAsrHintsForSourceLang("yue")).toEqual({
      keepDialect: true,
      qwen3Language: "yue",
    });
    expect(voiceAsrHintsForSourceLang("auto")).toEqual({ keepDialect: false });
  });
});

describe("qwenLanguageTypeForVoiceLang", () => {
  it("reads Chinese dialects with the Chinese language type", () => {
    expect(qwenLanguageTypeForVoiceLang("sichuan")).toBe("Chinese");
    expect(qwenLanguageTypeForVoiceLang("shanghai")).toBe("Chinese");
    expect(qwenLanguageTypeForVoiceLang("minnan")).toBe("Chinese");
    expect(qwenLanguageTypeForVoiceLang("beijing")).toBe("Chinese");
    expect(qwenLanguageTypeForVoiceLang("yue")).toBe("Chinese");
  });
});
