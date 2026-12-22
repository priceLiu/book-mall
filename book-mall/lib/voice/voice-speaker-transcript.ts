import type { SpeakerGender } from "@/lib/voice/voice-speaker-gender";

export type SpeakerTranscriptSegment = {
  text: string;
  speakerId?: number;
  gender?: SpeakerGender;
};

function speakerLabel(
  speakerId: number,
  order: number[],
  genders: Map<number, SpeakerGender>,
): string {
  const gender = genders.get(speakerId);
  if (gender) {
    const same = order.filter((id) => genders.get(id) === gender);
    const noun = gender === "male" ? "男" : "女";
    if (same.length <= 1) return noun;
    return `${noun}${same.indexOf(speakerId) + 1}`;
  }
  const unknown = order.filter((id) => !genders.get(id));
  return `说话人 ${unknown.indexOf(speakerId) + 1}`;
}

/** 有性别时标成男、女；同一性别有多人时标成男1、女2。没有性别时仍用说话人 1、说话人 2。 */
export function formatSpeakerTranscript(
  segments: SpeakerTranscriptSegment[],
  genders?: ReadonlyMap<number, SpeakerGender>,
): string {
  const usable = segments
    .map((segment) => ({
      text: segment.text.trim(),
      speakerId: segment.speakerId,
      gender: segment.gender,
    }))
    .filter((segment) => segment.text);
  if (usable.length === 0) return "";
  if (!usable.some((segment) => typeof segment.speakerId === "number")) {
    return usable.map((segment) => segment.text).join("");
  }

  const order: number[] = [];
  const genderMap = new Map<number, SpeakerGender>();
  if (genders) {
    for (const [speakerId, gender] of genders) genderMap.set(speakerId, gender);
  }
  const blocks: Array<{ speakerId: number; texts: string[] }> = [];
  for (const segment of usable) {
    const speakerId =
      typeof segment.speakerId === "number" ? segment.speakerId : -1;
    if (!order.includes(speakerId)) order.push(speakerId);
    if (segment.gender) genderMap.set(speakerId, segment.gender);
    const last = blocks[blocks.length - 1];
    if (last && last.speakerId === speakerId) last.texts.push(segment.text);
    else blocks.push({ speakerId, texts: [segment.text] });
  }
  return blocks
    .map((block) => `${speakerLabel(block.speakerId, order, genderMap)}\n${block.texts.join("")}`)
    .join("\n\n");
}
