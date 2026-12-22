export type VoiceTrackSegment = {
  startMs: number;
  endMs: number;
  speakerKey: string;
};

export type AsrTimedSegment = {
  startMs: number;
  endMs: number;
  speakerId?: number;
};

export type SpeakerAlignResult = {
  suitable: boolean;
  speakerIds: Array<number | undefined>;
  reason: string;
};

const CLEAR_SHARE = 0.6;
const COVERAGE_MIN = 0.7;
const CONFLICT_SHARE = 0.25;

function overlapMs(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));
}

function segmentDuration(segment: { startMs: number; endMs: number }): number {
  return Math.max(0, segment.endMs - segment.startMs);
}

function voteTrack(
  segment: AsrTimedSegment,
  tracks: VoiceTrackSegment[],
): { key: string; share: number } | null {
  const votes = new Map<string, number>();
  let total = 0;
  for (const track of tracks) {
    const overlap = overlapMs(segment.startMs, segment.endMs, track.startMs, track.endMs);
    if (overlap <= 0) continue;
    votes.set(track.speakerKey, (votes.get(track.speakerKey) ?? 0) + overlap);
    total += overlap;
  }
  if (total <= 0) return null;
  let winner = "";
  let best = 0;
  for (const [key, value] of votes) {
    if (value > best) {
      winner = key;
      best = value;
    }
  }
  if (!winner || best / total < CLEAR_SHARE) return null;
  return { key: winner, share: best / total };
}

function hasSpeakerConflict(
  asr: AsrTimedSegment[],
  assigned: Array<string | null>,
): boolean {
  const bySpeaker = new Map<number, Map<string, number>>();
  asr.forEach((segment, index) => {
    if (typeof segment.speakerId !== "number") return;
    const key = assigned[index];
    if (!key) return;
    const votes = bySpeaker.get(segment.speakerId) ?? new Map<string, number>();
    votes.set(key, (votes.get(key) ?? 0) + segmentDuration(segment));
    bySpeaker.set(segment.speakerId, votes);
  });
  for (const votes of bySpeaker.values()) {
    const total = [...votes.values()].reduce((sum, value) => sum + value, 0);
    if (total <= 0) continue;
    const ranked = [...votes.values()].sort((a, b) => b - a);
    if (ranked.length >= 2 && ranked[0] / total >= CONFLICT_SHARE && ranked[1] / total >= CONFLICT_SHARE) {
      return true;
    }
  }
  return false;
}

function remapSpeakerIds(
  asr: AsrTimedSegment[],
  assigned: Array<string | null>,
): Array<number | undefined> {
  const order: string[] = [];
  return asr.map((segment, index) => {
    if (typeof segment.speakerId !== "number") return undefined;
    const key = assigned[index] ?? `asr:${segment.speakerId}`;
    if (!order.includes(key)) order.push(key);
    return order.indexOf(key);
  });
}

/** 用另一路声音分段核对识别结果。对得上时，同一个人改用同一编号。 */
export function alignSpeakerIds(
  asr: AsrTimedSegment[],
  tracks: VoiceTrackSegment[],
): SpeakerAlignResult {
  const original = asr.map((segment) =>
    typeof segment.speakerId === "number" ? segment.speakerId : undefined,
  );
  if (tracks.length === 0) {
    return { suitable: false, speakerIds: original, reason: "no-tracks" };
  }

  const assigned = asr.map((segment) => {
    if (typeof segment.speakerId !== "number") return null;
    return voteTrack(segment, tracks)?.key ?? null;
  });

  let spoken = 0;
  let covered = 0;
  asr.forEach((segment, index) => {
    if (typeof segment.speakerId !== "number") return;
    const duration = segmentDuration(segment);
    spoken += duration;
    if (assigned[index]) covered += duration;
  });
  if (spoken <= 0 || covered / spoken < COVERAGE_MIN) {
    return { suitable: false, speakerIds: original, reason: "low-coverage" };
  }
  if (hasSpeakerConflict(asr, assigned)) {
    return { suitable: false, speakerIds: original, reason: "conflict" };
  }
  return {
    suitable: true,
    speakerIds: remapSpeakerIds(asr, assigned),
    reason: "aligned",
  };
}
