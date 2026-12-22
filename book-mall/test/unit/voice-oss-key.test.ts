import { describe, expect, it } from "vitest";

import {
  buildVoiceAudioOssKey,
  buildVoiceRecordOssKey,
  sanitizeVoiceId,
  voiceRecordsPrefix,
} from "@/lib/voice/voice-oss";

describe("voice OSS keys", () => {
  it("keeps audio and records under the voice prefix", () => {
    expect(sanitizeVoiceId("user_1")).toBe("user_1");
    expect(
      buildVoiceAudioOssKey({
        userId: "user_1",
        ext: "wav",
        objectId: "clip01",
      }),
    ).toBe("voice/user_1/audio/clip01.wav");
    expect(buildVoiceRecordOssKey("user_1", "rec_abc")).toBe(
      "voice/user_1/records/rec_abc.json",
    );
    expect(voiceRecordsPrefix("user_1")).toBe("voice/user_1/records/");
  });

  it("rejects path traversal in ids", () => {
    expect(sanitizeVoiceId("../canvas")).toBeNull();
    expect(() =>
      buildVoiceAudioOssKey({ userId: "../x", ext: "wav", objectId: "a" }),
    ).toThrow(/用户 ID/);
  });
});
