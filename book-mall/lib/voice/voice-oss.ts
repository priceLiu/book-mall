/**
 * 语音转写 OSS：与 canvas / ecom 共用 Book 已配置的阿里云桶，
 * 但对象键固定在 `voice/` 前缀下，不与图片、视频混放。
 */
import {
  createOssClientFrom,
  ossGetBuffer,
  ossPublicUrlForKey,
  ossUploadBuffer,
  readOssEnv,
} from "@/lib/oss-client";

export type VoiceSegment = {
  startMs: number;
  endMs: number;
  text: string;
  speakerId?: number;
  gender?: string;
};

export type VoiceRecordPayload = {
  id: string;
  user_id: string;
  model_id: string;
  recognize_mode: string;
  source_lang: string;
  target_lang: string;
  title: string | null;
  file_url: string | null;
  format: string | null;
  duration: number | null;
  size_bytes: number | null;
  status: string;
  transcript_text: string | null;
  translation_text: string | null;
  translation_audio_url: string | null;
  translation_audio_lang: string | null;
  translation_audio_voice: string | null;
  segments: VoiceSegment[] | null;
  error_code: string | null;
  error_msg: string | null;
  created_at: string;
  updated_at: string;
};

const SAFE_ID = /^[a-zA-Z0-9_-]{1,80}$/;
const MAX_RECORD_BYTES = 2 * 1024 * 1024;
const LIST_PAGE_SIZE = 1000;
const MAX_LIST_OBJECTS = 500;

type OssListClient = {
  list: (query: {
    prefix: string;
    marker?: string;
    "max-keys"?: number;
  }) => Promise<{
    objects?: Array<{ name?: string }>;
    nextMarker?: string;
    isTruncated?: boolean;
  }>;
};

export function sanitizeVoiceId(raw: string): string | null {
  const value = raw.trim();
  return SAFE_ID.test(value) ? value : null;
}

export function buildVoiceAudioOssKey(args: {
  userId: string;
  ext: string;
  objectId?: string;
}): string {
  const userId = sanitizeVoiceId(args.userId);
  if (!userId) throw new Error("无效的用户 ID");
  const ext = args.ext.replace(/^\./, "").toLowerCase() || "wav";
  const objectId = sanitizeVoiceId(args.objectId || crypto.randomUUID()) || crypto.randomUUID();
  return `voice/${userId}/audio/${objectId}.${ext}`;
}

export function buildVoiceRecordOssKey(userId: string, recordId: string): string {
  const safeUser = sanitizeVoiceId(userId);
  const safeRecord = sanitizeVoiceId(recordId);
  if (!safeUser || !safeRecord) throw new Error("无效的记录 ID");
  return `voice/${safeUser}/records/${safeRecord}.json`;
}

export function voiceRecordsPrefix(userId: string): string {
  const safeUser = sanitizeVoiceId(userId);
  if (!safeUser) throw new Error("无效的用户 ID");
  return `voice/${safeUser}/records/`;
}

function isOssNotFoundError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /NoSuchKey|404|not exist|Not Found|does not exist/i.test(msg);
}

async function withVoiceOssRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const sleeps = [0, 400, 1200, 2400];
  let lastError: unknown = null;
  for (let attempt = 0; attempt < sleeps.length; attempt++) {
    if (sleeps[attempt] > 0) {
      await new Promise((r) => setTimeout(r, sleeps[attempt]));
    }
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const msg = e instanceof Error ? e.message : String(e);
      const retryable =
        /signature|ResponseError|timeout|ECONNRESET|ETIMEDOUT|socket disconnected|secure TLS|network/i.test(
          msg,
        );
      if (!retryable || attempt === sleeps.length - 1) throw e;
      console.warn(`${label} retry ${attempt + 1}/${sleeps.length - 1}: ${msg.slice(0, 80)}`);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError ?? label));
}

async function putVoiceObject(args: {
  key: string;
  buf: Buffer;
  contentType: string;
}): Promise<string> {
  const cfgRaw = readOssEnv();
  if ("error" in cfgRaw) throw new Error(cfgRaw.error);
  await withVoiceOssRetry("voice-oss-put", async () => {
    const client = await createOssClientFrom(cfgRaw, { timeoutMs: 120_000 });
    await ossUploadBuffer(client, {
      key: args.key,
      buf: args.buf,
      contentType: args.contentType,
      useMultipart: false,
      timeoutMs: 120_000,
    });
  });
  return ossPublicUrlForKey(cfgRaw, args.key);
}

async function getVoiceObject(key: string): Promise<Buffer | null> {
  const cfgRaw = readOssEnv();
  if ("error" in cfgRaw) throw new Error(cfgRaw.error);
  try {
    return await withVoiceOssRetry("voice-oss-get", async () => {
      const client = await createOssClientFrom(cfgRaw, { timeoutMs: 60_000 });
      return await ossGetBuffer(client, { key, timeoutMs: 60_000 });
    });
  } catch (e) {
    if (isOssNotFoundError(e)) return null;
    throw e;
  }
}

export async function uploadVoiceAudioBuffer(args: {
  userId: string;
  buf: Buffer;
  contentType: string;
  ext: string;
}): Promise<{ fileUrl: string; objectKey: string }> {
  const objectKey = buildVoiceAudioOssKey({
    userId: args.userId,
    ext: args.ext,
  });
  const fileUrl = await putVoiceObject({
    key: objectKey,
    buf: args.buf,
    contentType: args.contentType,
  });
  return { fileUrl, objectKey };
}

export function voiceAudioKeyFromUrl(userId: string, fileUrl: string): string | null {
  const safeUser = sanitizeVoiceId(userId);
  if (!safeUser) return null;
  try {
    const key = decodeURIComponent(new URL(fileUrl).pathname.replace(/^\/+/, ""));
    const prefix = `voice/${safeUser}/audio/`;
    if (!key.startsWith(prefix) || key.includes("..") || key.includes("\\")) return null;
    return key;
  } catch {
    return null;
  }
}

export async function getVoiceAudioByUrl(
  userId: string,
  fileUrl: string,
): Promise<{ buf: Buffer; contentType: string } | null> {
  const key = voiceAudioKeyFromUrl(userId, fileUrl);
  if (!key) return null;
  const buf = await getVoiceObject(key);
  if (!buf) return null;
  const lower = key.toLowerCase();
  const contentType = lower.endsWith(".wav")
    ? "audio/wav"
    : lower.endsWith(".ogg")
      ? "audio/ogg"
      : "audio/mpeg";
  return { buf, contentType };
}

export async function getVoiceTranslationAudioObject(
  userId: string,
  recordId: string,
): Promise<{ buf: Buffer; contentType: string } | null> {
  const record = await getVoiceRecord(userId, recordId);
  const fileUrl = record?.translation_audio_url?.trim() || "";
  if (!record || !fileUrl) return null;
  return getVoiceAudioByUrl(userId, fileUrl);
}

export async function deleteVoiceAudioByUrl(userId: string, fileUrl: string): Promise<void> {
  const key = voiceAudioKeyFromUrl(userId, fileUrl);
  if (!key) return;
  const cfgRaw = readOssEnv();
  if ("error" in cfgRaw) throw new Error(cfgRaw.error);
  const client = await createOssClientFrom(cfgRaw, { timeoutMs: 60_000 });
  try {
    await client.delete(key);
  } catch (e) {
    const status = e && typeof e === "object" && "status" in e ? Number((e as { status: number }).status) : 0;
    if (status !== 404) throw e;
  }
}

export async function getVoiceAudioObject(
  userId: string,
  recordId: string,
): Promise<{ buf: Buffer; contentType: string } | null> {
  const record = await getVoiceRecord(userId, recordId);
  const fileUrl = record?.file_url?.trim() || "";
  if (!record || !fileUrl) return null;
  const key = voiceAudioKeyFromUrl(userId, fileUrl);
  if (!key) return null;
  const buf = await getVoiceObject(key);
  if (!buf) return null;
  const format = (record.format || "").trim().toLowerCase();
  const fallback = format.includes("/")
    ? format
    : format === "mp3"
      ? "audio/mpeg"
      : format === "webm"
        ? "audio/webm"
        : format === "ogg"
          ? "audio/ogg"
          : format === "m4a"
            ? "audio/mp4"
            : "audio/wav";
  return { buf, contentType: sniffVoiceAudioContentType(buf, fallback) };
}

function sniffVoiceAudioContentType(buf: Buffer, fallback: string): string {
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WAVE") {
    return "audio/wav";
  }
  if (buf.length >= 3 && buf.subarray(0, 3).toString("ascii") === "ID3") {
    return "audio/mpeg";
  }
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) {
    return "audio/mpeg";
  }
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return "audio/webm";
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "OggS") {
    return "audio/ogg";
  }
  if (buf.length >= 8 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    return "audio/mp4";
  }
  return fallback;
}

function asNullableString(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

function asNullableNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function asTitle(value: unknown): string | null {
  const text = asNullableString(value);
  if (!text) return null;
  return text.slice(0, 200);
}

function asSegments(value: unknown): VoiceSegment[] | null {
  const raw = typeof value === "string" ? safeJson(value) : value;
  if (!Array.isArray(raw)) return null;
  const segments: VoiceSegment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const text = String(rec.text ?? "").trim();
    if (!text) continue;
    const startMs = Math.max(0, Math.round(Number(rec.startMs ?? rec.start_ms ?? 0) || 0));
    const endRaw = Number(rec.endMs ?? rec.end_ms ?? startMs);
    const endMs = Math.max(startMs, Math.round(Number.isFinite(endRaw) ? endRaw : startMs));
    const segment: VoiceSegment = { startMs, endMs, text };
    const speakerId = Number(rec.speakerId ?? rec.speaker_id);
    if (Number.isFinite(speakerId)) segment.speakerId = speakerId;
    const gender = String(rec.gender ?? "").trim();
    if (gender) segment.gender = gender.slice(0, 16);
    segments.push(segment);
  }
  return segments;
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

export function normalizeVoiceRecord(
  userId: string,
  raw: Record<string, unknown>,
  opts?: { touchUpdatedAt?: boolean },
): VoiceRecordPayload {
  const id = sanitizeVoiceId(String(raw.id ?? ""));
  const modelId = String(raw.model_id ?? raw.modelId ?? "").trim();
  if (!id) throw new Error("缺少记录 ID");
  if (!modelId) throw new Error("缺少模型");
  const now = new Date().toISOString();
  const createdAt = String(raw.created_at ?? raw.createdAt ?? now);
  const storedUpdatedAt = String(raw.updated_at ?? raw.updatedAt ?? createdAt);
  return {
    id,
    user_id: userId,
    model_id: modelId,
    recognize_mode:
      String(raw.recognize_mode ?? raw.recognizeMode ?? "multi").trim() === "single"
        ? "single"
        : "multi",
    source_lang: String(raw.source_lang ?? raw.sourceLang ?? "auto").trim() || "auto",
    target_lang: String(raw.target_lang ?? raw.targetLang ?? "original").trim() || "original",
    title: asTitle(raw.title ?? raw.file_name ?? raw.fileName),
    file_url: asNullableString(raw.file_url ?? raw.fileUrl),
    format: asNullableString(raw.format),
    duration: asNullableNumber(raw.duration),
    size_bytes: asNullableNumber(raw.size_bytes ?? raw.sizeBytes),
    status: String(raw.status ?? "uploaded").trim() || "uploaded",
    transcript_text: asNullableString(raw.transcript_text ?? raw.transcriptText),
    translation_text: asNullableString(raw.translation_text ?? raw.translationText),
    translation_audio_url: asNullableString(raw.translation_audio_url ?? raw.translationAudioUrl),
    translation_audio_lang: asNullableString(raw.translation_audio_lang ?? raw.translationAudioLang),
    translation_audio_voice: asNullableString(raw.translation_audio_voice ?? raw.translationAudioVoice),
    segments: asSegments(raw.segments ?? raw.segments_json),
    error_code: asNullableString(raw.error_code ?? raw.errorCode),
    error_msg: asNullableString(raw.error_msg ?? raw.errorMsg),
    created_at: createdAt,
    updated_at: opts?.touchUpdatedAt === false ? storedUpdatedAt : now,
  };
}

export async function saveVoiceRecord(
  userId: string,
  raw: Record<string, unknown>,
): Promise<VoiceRecordPayload> {
  const record = normalizeVoiceRecord(userId, raw);
  const existing = await getVoiceRecord(userId, record.id);
  if (existing?.created_at) record.created_at = existing.created_at;
  const buf = Buffer.from(JSON.stringify(record), "utf8");
  if (buf.byteLength > MAX_RECORD_BYTES) {
    throw new Error("记录内容过大");
  }
  await putVoiceObject({
    key: buildVoiceRecordOssKey(userId, record.id),
    buf,
    contentType: "application/json",
  });
  return record;
}

export async function deleteVoiceRecord(userId: string, recordId: string): Promise<boolean> {
  const record = await getVoiceRecord(userId, recordId);
  if (!record) return false;
  const cfgRaw = readOssEnv();
  if ("error" in cfgRaw) throw new Error(cfgRaw.error);
  const client = await createOssClientFrom(cfgRaw, { timeoutMs: 60_000 });
  await client.delete(buildVoiceRecordOssKey(userId, recordId));
  const audioKey = record.file_url ? voiceAudioKeyFromUrl(userId, record.file_url) : null;
  if (audioKey) {
    try {
      await client.delete(audioKey);
    } catch (e) {
      const status = e && typeof e === "object" && "status" in e ? Number((e as { status: number }).status) : 0;
      if (status !== 404) throw e;
    }
  }
  const translationAudioKey = record.translation_audio_url
    ? voiceAudioKeyFromUrl(userId, record.translation_audio_url)
    : null;
  if (translationAudioKey) {
    try {
      await client.delete(translationAudioKey);
    } catch (e) {
      const status = e && typeof e === "object" && "status" in e ? Number((e as { status: number }).status) : 0;
      if (status !== 404) throw e;
    }
  }
  return true;
}

export async function getVoiceRecord(
  userId: string,
  recordId: string,
): Promise<VoiceRecordPayload | null> {
  const key = buildVoiceRecordOssKey(userId, recordId);
  const buf = await getVoiceObject(key);
  if (!buf) return null;
  try {
    const parsed = JSON.parse(buf.toString("utf8")) as Record<string, unknown>;
    return normalizeVoiceRecord(userId, parsed, { touchUpdatedAt: false });
  } catch {
    return null;
  }
}

async function listVoiceRecordKeys(userId: string): Promise<string[]> {
  const cfgRaw = readOssEnv();
  if ("error" in cfgRaw) throw new Error(cfgRaw.error);
  const prefix = voiceRecordsPrefix(userId);
  const keys: string[] = [];
  let marker: string | undefined;
  do {
    const page = await withVoiceOssRetry("voice-oss-list", async () => {
      const client = (await createOssClientFrom(cfgRaw, {
        timeoutMs: 60_000,
      })) as unknown as OssListClient;
      const query: { prefix: string; marker?: string; "max-keys": number } = {
        prefix,
        "max-keys": LIST_PAGE_SIZE,
      };
      if (marker) query.marker = marker;
      return client.list(query);
    });
    for (const item of page.objects ?? []) {
      const name = String(item.name ?? "");
      if (name.startsWith(prefix) && name.endsWith(".json")) keys.push(name);
      if (keys.length >= MAX_LIST_OBJECTS) return keys;
    }
    marker = page.isTruncated ? page.nextMarker : undefined;
  } while (marker);
  return keys;
}

export async function listVoiceRecords(
  userId: string,
  page: number,
  size: number,
): Promise<VoiceRecordPayload[]> {
  const keys = await listVoiceRecordKeys(userId);
  const records: VoiceRecordPayload[] = [];
  for (const key of keys) {
    const buf = await getVoiceObject(key);
    if (!buf) continue;
    try {
      const parsed = JSON.parse(buf.toString("utf8")) as Record<string, unknown>;
      records.push(normalizeVoiceRecord(userId, parsed, { touchUpdatedAt: false }));
    } catch {
      continue;
    }
  }
  records.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  const offset = Math.max(page - 1, 0) * size;
  return records.slice(offset, offset + size);
}
