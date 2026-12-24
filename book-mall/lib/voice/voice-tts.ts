import { prisma } from "@/lib/prisma";
import { resolveGatewayAuthForBookUser } from "@/lib/gateway/book-gateway-link";
import { runGatewayV1AudioCaption } from "@/lib/gateway/gateway-v1-caption-service";
import { pickCredentialForKind } from "@/lib/gateway/proxy-common";
import { routeGatewayModel } from "@/lib/gateway/model-router";
import { forwardQwenTtsSpeech } from "@/lib/gateway/qwen-tts-proxy";
import {
  deleteVoiceAudioByUrl,
  getVoiceRecord,
  saveVoiceRecord,
  uploadVoiceAudioBuffer,
  type VoiceRecordPayload,
} from "@/lib/voice/voice-oss";
import { parseCaptionerResult } from "@/lib/voice/voice-speaker-gender";
import {
  genderFromLabeledText,
  majorityGender,
  normalizeSpeakerGender,
  parseTranslationTurns,
  qwenVoiceForLangAndGender,
  translationAudioVoiceKey,
  type VoiceSpeakerGender,
} from "@/lib/voice/voice-tts-voice";

const PREFERRED_TTS_MODELS = ["qwen3-tts", "qwen3-tts-flash"];
const TTS_CHUNK_CHARS = 580;

const LANG_TO_QWEN: Record<string, string> = {
  zh: "Chinese",
  "zh-TW": "Chinese",
  yue: "Chinese",
  sichuan: "Chinese",
  shanghai: "Chinese",
  minnan: "Chinese",
  beijing: "Chinese",
  en: "English",
  ja: "Japanese",
  ko: "Korean",
  fr: "French",
  de: "German",
  es: "Spanish",
  pt: "Portuguese",
  it: "Italian",
  ru: "Russian",
};

export class VoiceTtsError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "VoiceTtsError";
    this.status = status;
  }
}

export function qwenLanguageTypeForVoiceLang(lang: string): string {
  return LANG_TO_QWEN[lang.trim()] || "Auto";
}

export function splitVoiceTtsChunks(text: string, maxChars = TTS_CHUNK_CHARS): string[] {
  const source = text.replace(/\s+/g, " ").trim();
  if (!source) return [];
  const parts = source.split(/(?<=[。！？!?；;\n])/);
  const chunks: string[] = [];
  let current = "";
  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };
  for (const part of parts) {
    const piece = part.trim();
    if (!piece) continue;
    if (piece.length > maxChars) {
      pushCurrent();
      for (let index = 0; index < piece.length; index += maxChars) {
        chunks.push(piece.slice(index, index + maxChars));
      }
      continue;
    }
    const next = current ? `${current}${piece}` : piece;
    if (next.length > maxChars) {
      pushCurrent();
      current = piece;
    } else {
      current = next;
    }
  }
  pushCurrent();
  return chunks;
}

async function pickTtsModelKey(): Promise<string> {
  const rows = await prisma.gatewayModelRoute.findMany({
    where: {
      active: true,
      catalog: { active: true, gatewayPublished: true },
    },
    select: { modelKey: true, catalog: { select: { requestKind: true } } },
  });
  const published = new Set(rows.map((row) => row.modelKey));
  const preferred = PREFERRED_TTS_MODELS.find((key) => published.has(key));
  if (preferred) return preferred;
  const qwen = rows.find(
    (row) =>
      row.catalog.requestKind === "TTS" &&
      (row.modelKey.startsWith("qwen3-tts") || row.modelKey.startsWith("qwen-tts")),
  );
  if (qwen?.modelKey) return qwen.modelKey;
  throw new VoiceTtsError(503, "Gateway 尚未登记可用的朗读模型");
}

type WavParts = { fmt: Buffer; data: Buffer };

function parseWav(buf: Buffer): WavParts | null {
  if (buf.length < 44) return null;
  if (buf.subarray(0, 4).toString("ascii") !== "RIFF" || buf.subarray(8, 12).toString("ascii") !== "WAVE") {
    return null;
  }
  let offset = 12;
  let fmt: Buffer | null = null;
  let data: Buffer | null = null;
  while (offset + 8 <= buf.length) {
    const id = buf.subarray(offset, offset + 4).toString("ascii");
    const size = buf.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = Math.min(buf.length, start + size);
    if (id === "fmt ") fmt = buf.subarray(start, end);
    if (id === "data") data = buf.subarray(start, end);
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) return null;
  return { fmt, data };
}

function concatWavBuffers(buffers: Buffer[]): Buffer | null {
  const parts = buffers.map(parseWav);
  if (parts.some((part) => !part)) return null;
  const wavs = parts as WavParts[];
  const fmt = wavs[0].fmt;
  if (wavs.some((part) => !part.fmt.equals(fmt))) return null;
  const data = Buffer.concat(wavs.map((part) => part.data));
  const header = Buffer.alloc(12 + 8 + fmt.length + 8);
  header.write("RIFF", 0);
  header.writeUInt32LE(header.length + data.length - 8, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(fmt.length, 16);
  fmt.copy(header, 20);
  const dataOffset = 20 + fmt.length;
  header.write("data", dataOffset);
  header.writeUInt32LE(data.length, dataOffset + 4);
  return Buffer.concat([header, data]);
}

function mergeTtsBuffers(
  parts: Array<{ buffer: Buffer; contentType: string; ext: string }>,
): { buffer: Buffer; contentType: string; ext: string } {
  if (parts.length === 1) return parts[0];
  const wav = concatWavBuffers(parts.map((part) => part.buffer));
  if (wav) return { buffer: wav, contentType: "audio/wav", ext: "wav" };
  return {
    buffer: Buffer.concat(parts.map((part) => part.buffer)),
    contentType: parts[0].contentType,
    ext: parts[0].ext,
  };
}

async function synthesizeVoiceTtsBuffer(opts: {
  userId: string;
  text: string;
  lang: string;
  voice: string;
}): Promise<{ buffer: Buffer; contentType: string; ext: string; modelKey: string }> {
  const text = opts.text.trim();
  if (!text) throw new VoiceTtsError(400, "朗读文本为空");

  const gwAuth = await resolveGatewayAuthForBookUser(opts.userId);
  if (!gwAuth) throw new VoiceTtsError(403, "未关联 Gateway Key");

  const modelKey = await pickTtsModelKey();
  const route = routeGatewayModel(modelKey === "qwen3-tts-flash" ? "qwen3-tts" : modelKey);
  const credentialId = pickCredentialForKind(gwAuth.credentials, route.providerKind);
  if (!credentialId) {
    throw new VoiceTtsError(400, "Gateway Key 未绑定朗读凭证");
  }

  const result = await forwardQwenTtsSpeech({
    credentialId,
    providerKind: route.providerKind,
    body: {
      model: modelKey,
      input: text.slice(0, TTS_CHUNK_CHARS),
      voice: opts.voice,
      language_type: qwenLanguageTypeForVoiceLang(opts.lang),
    },
  });
  if (result.status !== 200) {
    throw new VoiceTtsError(502, result.buffer.toString("utf8") || "朗读失败");
  }
  return {
    buffer: result.buffer,
    contentType: result.contentType,
    ext: result.ext,
    modelKey,
  };
}

function genderFromRecordSegments(record: VoiceRecordPayload | null): VoiceSpeakerGender | null {
  if (!record?.segments?.length) return null;
  return majorityGender(record.segments.map((segment) => normalizeSpeakerGender(segment.gender)));
}

async function detectGenderFromOriginalAudio(
  userId: string,
  fileUrl: string,
): Promise<VoiceSpeakerGender | null> {
  const gwAuth = await resolveGatewayAuthForBookUser(userId);
  if (!gwAuth) return null;
  try {
    const caption = await runGatewayV1AudioCaption({
      auth: gwAuth,
      fileUrl,
      logMeta: { clientPage: "voice/tts", clientSource: "TOOL" },
    });
    const annotation = parseCaptionerResult(caption.result);
    return majorityGender(annotation.speakers.map((speaker) => speaker.gender));
  } catch {
    return null;
  }
}

async function resolveOriginalGender(opts: {
  userId: string;
  text: string;
  record: VoiceRecordPayload | null;
}): Promise<VoiceSpeakerGender | null> {
  const fromTurns =
    genderFromLabeledText(opts.text) ||
    genderFromLabeledText(opts.record?.transcript_text || "") ||
    genderFromLabeledText(opts.record?.translation_text || "");
  if (fromTurns) return fromTurns;
  const fromSegments = genderFromRecordSegments(opts.record);
  if (fromSegments) return fromSegments;
  const fileUrl = opts.record?.file_url?.trim() || "";
  if (!fileUrl) return null;
  return detectGenderFromOriginalAudio(opts.userId, fileUrl);
}

export async function synthesizeAndSaveTranslationAudio(opts: {
  userId: string;
  text: string;
  lang: string;
  recordId?: string;
}): Promise<{ fileUrl: string; contentType: string; modelKey: string; voiceKey: string }> {
  const recordId = (opts.recordId || "").trim();
  const record = recordId ? await getVoiceRecord(opts.userId, recordId) : null;
  if (recordId && !record) throw new VoiceTtsError(404, "录音不存在");

  const fallbackGender = await resolveOriginalGender({
    userId: opts.userId,
    text: opts.text,
    record,
  });
  const turns = parseTranslationTurns(opts.text).map((turn) => ({
    ...turn,
    gender: turn.gender ?? fallbackGender,
  }));
  const planned = turns.flatMap((turn) => {
    const voice = qwenVoiceForLangAndGender(opts.lang, turn.gender);
    return splitVoiceTtsChunks(turn.text).map((chunk) => ({ chunk, voice }));
  });
  if (planned.length === 0) throw new VoiceTtsError(400, "朗读文本为空");

  const voiceKey = translationAudioVoiceKey(
    opts.lang,
    planned.map((item) => item.voice),
  );
  if (
    record?.translation_audio_url?.trim() &&
    record.translation_audio_lang === opts.lang &&
    record.translation_audio_voice === voiceKey
  ) {
    return {
      fileUrl: record.translation_audio_url,
      contentType: "audio/wav",
      modelKey: "qwen3-tts",
      voiceKey,
    };
  }

  const parts: Array<{ buffer: Buffer; contentType: string; ext: string }> = [];
  let modelKey = "qwen3-tts";
  for (const item of planned) {
    const part = await synthesizeVoiceTtsBuffer({
      userId: opts.userId,
      text: item.chunk,
      lang: opts.lang,
      voice: item.voice,
    });
    modelKey = part.modelKey;
    parts.push(part);
  }

  const merged = mergeTtsBuffers(parts);
  const uploaded = await uploadVoiceAudioBuffer({
    userId: opts.userId,
    buf: merged.buffer,
    contentType: merged.contentType,
    ext: merged.ext,
  });

  if (record) {
    const previousUrl = record.translation_audio_url?.trim() || "";
    await saveVoiceRecord(opts.userId, {
      ...record,
      translation_audio_url: uploaded.fileUrl,
      translation_audio_lang: opts.lang,
      translation_audio_voice: voiceKey,
    });
    if (previousUrl && previousUrl !== uploaded.fileUrl) {
      await deleteVoiceAudioByUrl(opts.userId, previousUrl);
    }
  }

  return { fileUrl: uploaded.fileUrl, contentType: merged.contentType, modelKey, voiceKey };
}
