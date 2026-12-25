import { describe, expect, it } from "vitest";

import {
  genderFromLabeledText,
  parseTranslationTurns,
  qwenVoiceForLangAndGender,
  translationAudioVoiceKey,
} from "@/lib/voice/voice-tts-voice";

describe("qwenVoiceForLangAndGender", () => {
  it("uses Cantonese voices and matches original gender", () => {
    expect(qwenVoiceForLangAndGender("yue", "male")).toBe("Rocky");
    expect(qwenVoiceForLangAndGender("yue", "female")).toBe("Kiki");
  });

  it("uses Mandarin and English voices by gender", () => {
    expect(qwenVoiceForLangAndGender("zh", "male")).toBe("Ethan");
    expect(qwenVoiceForLangAndGender("zh", "female")).toBe("Cherry");
    expect(qwenVoiceForLangAndGender("en", "male")).toBe("Aiden");
    expect(qwenVoiceForLangAndGender("en", "female")).toBe("Jennifer");
  });

  it("uses dialect voices and falls back when a gender is missing", () => {
    expect(qwenVoiceForLangAndGender("sichuan", "male")).toBe("Eric");
    expect(qwenVoiceForLangAndGender("sichuan", "female")).toBe("Sunny");
    expect(qwenVoiceForLangAndGender("shanghai", "male")).toBe("Jada");
    expect(qwenVoiceForLangAndGender("shanghai", "female")).toBe("Jada");
    expect(qwenVoiceForLangAndGender("minnan", "male")).toBe("Roy");
    expect(qwenVoiceForLangAndGender("minnan", "female")).toBe("Roy");
    expect(qwenVoiceForLangAndGender("beijing", "male")).toBe("Dylan");
    expect(qwenVoiceForLangAndGender("beijing", "female")).toBe("Dylan");
    expect(qwenVoiceForLangAndGender("shanghai", null)).toBe("Jada");
    expect(qwenVoiceForLangAndGender("beijing", null)).toBe("Dylan");
  });
});

describe("parseTranslationTurns", () => {
  it("keeps speaker turns and strips labels from spoken text", () => {
    expect(parseTranslationTurns("男1\n今日煮咗咩嘢?\n\n女1\n冬瓜同肥牛。")).toEqual([
      { label: "男1", text: "今日煮咗咩嘢?", gender: "male" },
      { label: "女1", text: "冬瓜同肥牛。", gender: "female" },
    ]);
    expect(parseTranslationTurns("男 1\nHello?")).toEqual([
      { label: "男 1", text: "Hello?", gender: "male" },
    ]);
    expect(parseTranslationTurns("Male 1\nHello?\n\nFemale 1\nHi.")).toEqual([
      { label: "Male 1", text: "Hello?", gender: "male" },
      { label: "Female 1", text: "Hi.", gender: "female" },
    ]);
  });

  it("reads a single gender from labeled transcript text", () => {
    expect(genderFromLabeledText("男1\n今日煮咗咩嘢?")).toBe("male");
    expect(genderFromLabeledText("女1\n你好。")).toBe("female");
    expect(genderFromLabeledText("男1\n你好。\n\n女1\n你好。")).toBeNull();
  });
});

describe("translationAudioVoiceKey", () => {
  it("records the language and voices used for saved speech", () => {
    expect(translationAudioVoiceKey("yue", ["Rocky", "Rocky"])).toBe("yue:Rocky");
    expect(translationAudioVoiceKey("yue", ["Rocky", "Kiki"])).toBe("yue:Rocky+Kiki");
  });
});
