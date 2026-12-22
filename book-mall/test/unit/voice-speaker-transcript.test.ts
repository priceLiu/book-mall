import { describe, expect, it } from "vitest";

import {
  asrSubtaskFailureMessage,
  parseAsrSentencesFromFlashOutput,
  parseAsrSentencesFromTranscriptionJson,
  transcriptionUrlFromAsrTask,
} from "@/lib/gateway/dashscope-client";
import { parseUsageFromUnknown } from "@/lib/gateway/gateway-token-metrics";
import {
  assignSpeakerGenders,
  parseCaptionerResult,
} from "@/lib/voice/voice-speaker-gender";
import { alignSpeakerIds } from "@/lib/voice/voice-speaker-align";
import { formatSpeakerTranscript } from "@/lib/voice/voice-speaker-transcript";

describe("formatSpeakerTranscript", () => {
  it("joins plain sentences when no speaker id is present", () => {
    expect(
      formatSpeakerTranscript([{ text: "你好" }, { text: "世界" }]),
    ).toBe("你好世界");
  });

  it("labels speakers by first appearance and merges consecutive turns", () => {
    expect(
      formatSpeakerTranscript([
        { text: "你好。", speakerId: 1 },
        { text: "还在吗？", speakerId: 1 },
        { text: "在的。", speakerId: 0 },
        { text: "那就开始。", speakerId: 1 },
      ]),
    ).toBe("说话人 1\n你好。还在吗？\n\n说话人 2\n在的。\n\n说话人 1\n那就开始。");
  });

  it("numbers each gendered speaker and reuses the same label when they speak again", () => {
    expect(
      formatSpeakerTranscript(
        [
          { text: "你好。", speakerId: 0 },
          { text: "在的。", speakerId: 1 },
          { text: "那就开始。", speakerId: 0 },
        ],
        new Map([
          [0, "male"],
          [1, "female"],
        ]),
      ),
    ).toBe("男1\n你好。\n\n女1\n在的。\n\n男1\n那就开始。");
  });

  it("numbers speakers when the same gender appears more than once", () => {
    expect(
      formatSpeakerTranscript(
        [
          { text: "我先说。", speakerId: 0 },
          { text: "我补充。", speakerId: 2 },
          { text: "好。", speakerId: 1 },
          { text: "我再说一句。", speakerId: 0 },
        ],
        new Map([
          [0, "male"],
          [2, "male"],
          [1, "female"],
        ]),
      ),
    ).toBe("男1\n我先说。\n\n男2\n我补充。\n\n女1\n好。\n\n男1\n我再说一句。");
  });
});

describe("ASR diarization payload", () => {
  it("reads speaker_id from sentence results", () => {
    const sentences = parseAsrSentencesFromTranscriptionJson({
      transcripts: [
        {
          sentences: [
            {
              begin_time: 0,
              end_time: 800,
              text: "你好",
              speaker_id: 0,
            },
            {
              begin_time: 900,
              end_time: 1600,
              text: "您好",
              speaker_id: 1,
            },
          ],
        },
      ],
    });
    expect(sentences).toEqual([
      { beginMs: 0, endMs: 800, text: "你好", speakerId: 0 },
      { beginMs: 900, endMs: 1600, text: "您好", speakerId: 1 },
    ]);
  });

  it("reads transcription_url from a captioner task", () => {
    expect(
      transcriptionUrlFromAsrTask({
        output: {
          task_status: "SUCCEEDED",
          transcription_url: "https://example.com/caption.json",
        },
      }),
    ).toBe("https://example.com/caption.json");
  });

  it("reads transcription_url from qwen-audio results", () => {
    expect(
      transcriptionUrlFromAsrTask({
        output: {
          results: [
            {
              subtask_status: "SUCCEEDED",
              transcription_url: "https://example.com/result.json",
            },
          ],
        },
      }),
    ).toBe("https://example.com/result.json");
  });

  it("surfaces a failed subtask", () => {
    expect(
      asrSubtaskFailureMessage({
        output: {
          results: [{ subtask_status: "FAILED", message: "FILE_403_FORBIDDEN" }],
        },
      }),
    ).toBe("FILE_403_FORBIDDEN");
  });

  it("reads speaker ids from the short-audio response", () => {
    expect(
      parseAsrSentencesFromFlashOutput({
        output: {
          text: "你好。在的。",
          sentences: [
            { begin_time: 0, end_time: 800, text: "你好。", speaker_id: 0 },
            { begin_time: 900, end_time: 1600, text: "在的。", speaker_id: 1 },
          ],
        },
      }),
    ).toEqual([
      { beginMs: 0, endMs: 800, text: "你好。", speakerId: 0 },
      { beginMs: 900, endMs: 1600, text: "在的。", speakerId: 1 },
    ]);
  });

  it("reads token usage from the filetrans task result", () => {
    expect(
      parseUsageFromUnknown({
        output: { task_status: "SUCCEEDED" },
        usage: { input_tokens: 47, output_tokens: 12, total_tokens: 59 },
      }),
    ).toEqual({ promptTokens: 47, completionTokens: 12, totalTokens: 59 });
  });
});

describe("alignSpeakerIds", () => {
  it("merges two ASR ids when the captioner hears the same person", () => {
    const aligned = alignSpeakerIds(
      [
        { startMs: 0, endMs: 1000, speakerId: 0 },
        { startMs: 1200, endMs: 2000, speakerId: 1 },
        { startMs: 2200, endMs: 3000, speakerId: 2 },
      ],
      [
        { startMs: 0, endMs: 1000, speakerKey: "SPK_0" },
        { startMs: 1200, endMs: 2000, speakerKey: "SPK_1" },
        { startMs: 2200, endMs: 3000, speakerKey: "SPK_0" },
      ],
    );
    expect(aligned.suitable).toBe(true);
    expect(aligned.speakerIds).toEqual([0, 1, 0]);
  });

  it("rejects the captioner result when one ASR speaker maps to two people", () => {
    const aligned = alignSpeakerIds(
      [
        { startMs: 0, endMs: 1000, speakerId: 0 },
        { startMs: 1200, endMs: 2200, speakerId: 0 },
      ],
      [
        { startMs: 0, endMs: 1000, speakerKey: "SPK_0" },
        { startMs: 1200, endMs: 2200, speakerKey: "SPK_1" },
      ],
    );
    expect(aligned.suitable).toBe(false);
    expect(aligned.reason).toBe("conflict");
    expect(aligned.speakerIds).toEqual([0, 0]);
  });

  it("rejects a track list that barely overlaps the transcript", () => {
    const aligned = alignSpeakerIds(
      [{ startMs: 0, endMs: 2000, speakerId: 0 }],
      [{ startMs: 5000, endMs: 6000, speakerKey: "SPK_0" }],
    );
    expect(aligned.suitable).toBe(false);
    expect(aligned.reason).toBe("low-coverage");
  });
});

describe("captioner gender", () => {
  it("reads gender from the speaker role when the gender field is absent", () => {
    const caption = parseCaptionerResult({
      transcripts: [
        {
          text: JSON.stringify({
            speech_segments: [
              {
                start: "00:00.00",
                end: "00:06.08",
                text: "[说话人:职场女职员]请把报告发我。",
                para: { speaker: ["职场女职员"], speaker_index: ["SPK_0"] },
              },
            ],
            speech_globals: {
              speakers: [{ speaker_index: "SPK_0", role: "职场女职员" }],
            },
          }),
        },
      ],
    });
    expect(caption.speakers).toEqual([{ speakerIndex: "SPK_0", gender: "female" }]);
    expect(
      assignSpeakerGenders(
        [{ startMs: 0, endMs: 6000, speakerId: 0 }],
        caption,
      ).get(0),
    ).toBe("female");
  });

  it("matches two speakers by overlapping speech time", () => {
    const caption = parseCaptionerResult({
      transcripts: [
        {
          text: JSON.stringify({
            speech_segments: [
              {
                start: "00:00.00",
                end: "00:01.00",
                para: { speaker_index: ["SPK_0"] },
              },
              {
                start: "00:01.00",
                end: "00:02.00",
                para: { speaker_index: ["SPK_1"] },
              },
            ],
            speech_globals: {
              speakers: [
                { speaker_index: "SPK_0", gender: "男" },
                { speaker_index: "SPK_1", gender: "女" },
              ],
            },
          }),
        },
      ],
    });
    const genders = assignSpeakerGenders(
      [
        { startMs: 0, endMs: 900, speakerId: 3 },
        { startMs: 1100, endMs: 1900, speakerId: 8 },
      ],
      caption,
    );
    expect(genders.get(3)).toBe("male");
    expect(genders.get(8)).toBe("female");
  });

  it("does not treat female as male", () => {
    expect(parseCaptionerResult({
      transcripts: [
        {
          text: JSON.stringify({
            speech_globals: {
              speakers: [{ speaker_index: "SPK_0", gender: "female" }],
            },
          }),
        },
      ],
    }).speakers).toEqual([{ speakerIndex: "SPK_0", gender: "female" }]);
  });
});
