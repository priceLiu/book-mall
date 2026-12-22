export type SpeakerGender = "male" | "female";

export type CaptionSpeaker = {
  speakerIndex: string;
  gender: SpeakerGender | null;
};

export type CaptionSpeechSegment = {
  startMs: number;
  endMs: number;
  speakerIndex: string;
};

export type CaptionAnnotation = {
  speakers: CaptionSpeaker[];
  segments: CaptionSpeechSegment[];
};

export function genderFromDescription(raw: string): SpeakerGender | null {
  const text = raw.trim();
  if (!text) return null;
  const female = /女|female|woman/i.test(text);
  const male = /男|\bmale\b|\bman\b/i.test(text);
  if (female && !male) return "female";
  if (male && !female) return "male";
  return null;
}

function captionTimeToMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, value);
  if (typeof value !== "string") return null;
  const matched = value.trim().match(/^(-)?(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (!matched) return null;
  const sign = matched[1] ? -1 : 1;
  const hours = matched[2] ? Number(matched[2]) : 0;
  const minutes = Number(matched[3]);
  const seconds = Number(matched[4]);
  if (![hours, minutes, seconds].every((part) => Number.isFinite(part))) return null;
  return Math.round(sign * ((hours * 60 + minutes) * 60 + seconds) * 1000);
}

function speakerIndexOf(raw: unknown): string {
  if (typeof raw === "string" && raw.trim()) return raw.trim().toUpperCase();
  if (typeof raw === "number" && Number.isFinite(raw)) return `SPK_${raw}`;
  return "";
}

function annotationFromTranscriptText(text: unknown): Record<string, unknown> | null {
  if (text && typeof text === "object" && !Array.isArray(text)) {
    return text as Record<string, unknown>;
  }
  if (typeof text !== "string" || !text.trim()) return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function genderFromSpeakerRow(row: Record<string, unknown>): SpeakerGender | null {
  const fields = [row.gender, row.role, row.description]
    .filter((value): value is string => typeof value === "string")
    .join(" ");
  return genderFromDescription(fields);
}

/** 解析 qwen-audio-3.1-captioner 结果里的说话人性别和发言时段。 */
export function parseCaptionerResult(raw: unknown): CaptionAnnotation {
  const root = raw as Record<string, unknown> | null;
  const transcripts = root?.transcripts;
  const first =
    Array.isArray(transcripts) && transcripts[0] && typeof transcripts[0] === "object"
      ? (transcripts[0] as Record<string, unknown>)
      : null;
  const annotation = annotationFromTranscriptText(first?.text) ?? (root as Record<string, unknown> | null);
  const speakers: CaptionSpeaker[] = [];
  const globals = annotation?.speech_globals as Record<string, unknown> | undefined;
  const listed = globals?.speakers;
  if (Array.isArray(listed)) {
    for (const item of listed) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const speakerIndex = speakerIndexOf(row.speaker_index);
      if (!speakerIndex) continue;
      speakers.push({ speakerIndex, gender: genderFromSpeakerRow(row) });
    }
  }

  const segments: CaptionSpeechSegment[] = [];
  const speech = annotation?.speech_segments;
  if (Array.isArray(speech)) {
    for (const item of speech) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const startMs = captionTimeToMs(row.start);
      const endMs = captionTimeToMs(row.end);
      const para = row.para && typeof row.para === "object" ? (row.para as Record<string, unknown>) : null;
      const indexes = Array.isArray(para?.speaker_index) ? para.speaker_index : [];
      const speakerIndex = speakerIndexOf(indexes[0]);
      if (startMs == null || endMs == null || !speakerIndex) continue;
      segments.push({ startMs, endMs, speakerIndex });
      if (!speakers.some((speaker) => speaker.speakerIndex === speakerIndex)) {
        const role = Array.isArray(para?.speaker)
          ? para.speaker.filter((value): value is string => typeof value === "string").join(" ")
          : "";
        speakers.push({
          speakerIndex,
          gender: genderFromDescription(`${role} ${typeof row.text === "string" ? row.text : ""}`),
        });
      }
    }
  }
  return { speakers, segments };
}

function overlapMs(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));
}

function speakerNumber(speakerIndex: string): number | null {
  const matched = speakerIndex.match(/(\d+)\s*$/);
  if (!matched) return null;
  const value = Number(matched[1]);
  return Number.isFinite(value) ? value : null;
}

/** 把打标模型的性别对到转写结果的 speakerId。对不上的说话人保持未知。 */
export function assignSpeakerGenders(
  asrSegments: Array<{ startMs: number; endMs: number; speakerId?: number }>,
  caption: CaptionAnnotation,
): Map<number, SpeakerGender> {
  const genderByIndex = new Map(
    caption.speakers
      .filter((speaker) => speaker.gender)
      .map((speaker) => [speaker.speakerIndex, speaker.gender as SpeakerGender]),
  );
  const votes = new Map<number, { male: number; female: number }>();
  const order: number[] = [];
  for (const segment of asrSegments) {
    if (typeof segment.speakerId !== "number") continue;
    if (!order.includes(segment.speakerId)) order.push(segment.speakerId);
    const vote = votes.get(segment.speakerId) ?? { male: 0, female: 0 };
    for (const speech of caption.segments) {
      const gender = genderByIndex.get(speech.speakerIndex);
      if (!gender) continue;
      const overlap = overlapMs(segment.startMs, segment.endMs, speech.startMs, speech.endMs);
      if (overlap <= 0) continue;
      vote[gender] += overlap;
    }
    votes.set(segment.speakerId, vote);
  }

  const assigned = new Map<number, SpeakerGender>();
  for (const speakerId of order) {
    const vote = votes.get(speakerId);
    if (vote && (vote.male > 0 || vote.female > 0) && vote.male !== vote.female) {
      assigned.set(speakerId, vote.male > vote.female ? "male" : "female");
      continue;
    }
    const byIndex = genderByIndex.get(`SPK_${speakerId}`);
    if (byIndex) assigned.set(speakerId, byIndex);
  }

  if (assigned.size === 0 && order.length > 0 && order.length === caption.speakers.length) {
    const captionOrder = [...caption.speakers].sort((a, b) => {
      return (speakerNumber(a.speakerIndex) ?? 0) - (speakerNumber(b.speakerIndex) ?? 0);
    });
    order.forEach((speakerId, index) => {
      const gender = captionOrder[index]?.gender;
      if (gender) assigned.set(speakerId, gender);
    });
  }
  return assigned;
}
