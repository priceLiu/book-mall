/**
 * Gateway ASR 核心逻辑（HTTP route 与 book-mall 进程内电商拆解共用）。
 * 电商拆解走进程内路径，避免 dev 下 mall → localhost HTTP 自调用卡死、日志写不进去。
 */
import type { ResolvedGatewayApiKeyAuth } from "@/lib/gateway/api-key-service";
import {
  QWEN3_ASR_FLASH_FILETRANS_MODEL,
  dashscopeTranscribeInlineAudio,
  dashscopeTranscribePublicFileUrl,
  isDashscopeAsrNoSpeechOutcome,
} from "@/lib/gateway/dashscope-client";
import { getDecryptedCredentialApiKey } from "@/lib/gateway/credential-service";
import { audioDurationSecFromSentences } from "@/lib/finance/infer-asr-audio-duration";
import {
  logMetaToRequestLogFields,
  type GatewayV1LogMeta,
} from "@/lib/gateway/gateway-v1-log-meta";
import { buildGatewayInputSummary } from "@/lib/gateway/log-input-summary";
import {
  createRequestLog,
  finalizeRequestLog,
  mapGatewayPreCreateLogError,
  pickCredentialForKind,
} from "@/lib/gateway/proxy-common";
import { parseGatewayClientSource } from "@/lib/gateway/poll-service";

export class GatewayV1AsrError extends Error {
  readonly status: number;
  readonly logId?: string;
  constructor(status: number, message: string, logId?: string) {
    super(message);
    this.name = "GatewayV1AsrError";
    this.status = status;
    this.logId = logId;
  }
}

export async function runGatewayV1AsrTranscribe(opts: {
  auth: ResolvedGatewayApiKeyAuth;
  fileUrl?: string;
  /** 已去掉 data URI 前缀的音频 Base64。有内容时与公网地址二选一。 */
  audioBase64?: string;
  audioMimeType?: string;
  audioFormat?: string;
  sampleRate?: number;
  model?: string;
  /** 成片 ASR 去重键；写入日志供 findCachedMediaRenderAsrSegments 复用 */
  cacheKey?: string;
  /** 仅说话人分离模型生效。电商 / 画布字幕不要打开。 */
  diarizationEnabled?: boolean;
  /** 仅 Qwen Audio 3.1 在未开说话人分离时保留方言原文。 */
  keepDialect?: boolean;
  /** Qwen3 ASR 语种提示，如 zh / yue。 */
  language?: string;
  /** Qwen Audio 3.1 语种提示。开说话人分离时不生效。 */
  languageHints?: string[];
  maxWaitMs?: number;
  logMeta?: GatewayV1LogMeta;
}): Promise<{
  segments: Array<{
    startMs: number;
    endMs: number;
    text: string;
    speakerId?: number;
  }>;
  logId: string;
  noSpeech: boolean;
}> {
  const fileUrl = opts.fileUrl?.trim() || "";
  const audioBase64 = opts.audioBase64?.trim() || "";
  if (!fileUrl && !audioBase64) {
    throw new GatewayV1AsrError(400, "fileUrl required");
  }

  const credentialId = pickCredentialForKind(opts.auth.credentials, "DASHSCOPE");
  if (!credentialId) {
    throw new GatewayV1AsrError(400, "No DASHSCOPE credential");
  }

  const model = opts.model?.trim() || QWEN3_ASR_FLASH_FILETRANS_MODEL;
  const clientSource = parseGatewayClientSource(opts.logMeta?.clientSource);

  let log;
  try {
    log = await createRequestLog({
      userId: opts.auth.userId,
      apiKeyId: opts.auth.id,
      credentialId,
      model,
      endpoint: "/v1/dashscope/asr/transcribe",
      providerKind: "DASHSCOPE",
      requestKind: "OTHER",
      clientSource,
      inputSummary: buildGatewayInputSummary(model, {
        ...(fileUrl ? { fileUrl } : { audioBytes: Math.floor((audioBase64.length * 3) / 4) }),
        canonicalModelKey: model,
        ...(opts.cacheKey?.trim() ? { cacheKey: opts.cacheKey.trim() } : {}),
      }),
      ...logMetaToRequestLogFields(opts.logMeta ?? {}),
    });
  } catch (e) {
    const mapped = mapGatewayPreCreateLogError(e);
    throw new GatewayV1AsrError(mapped.status, mapped.error);
  }

  const started = Date.now();
  try {
    const cred = await getDecryptedCredentialApiKey(credentialId);
    if (!cred) {
      await finalizeRequestLog(log.id, {
        status: "FAILED",
        durationMs: Date.now() - started,
        failMessage: "Credential unavailable",
        model,
      });
      throw new GatewayV1AsrError(400, "Credential unavailable", log.id);
    }

    const result = audioBase64
      ? await dashscopeTranscribeInlineAudio({
          apiKey: cred.apiKey,
          baseUrl: cred.baseUrl,
          audioBase64,
          mimeType: opts.audioMimeType,
          format: opts.audioFormat,
          sampleRate: opts.sampleRate,
          model,
          diarizationEnabled: opts.diarizationEnabled,
          keepDialect: opts.keepDialect,
          language: opts.language,
          languageHints: opts.languageHints,
        })
      : await dashscopeTranscribePublicFileUrl({
          apiKey: cred.apiKey,
          baseUrl: cred.baseUrl,
          fileUrl,
          model,
          diarizationEnabled: opts.diarizationEnabled,
          keepDialect: opts.keepDialect,
          language: opts.language,
          languageHints: opts.languageHints,
          maxWaitMs: opts.maxWaitMs,
        });

    if (!result.ok) {
      if (isDashscopeAsrNoSpeechOutcome(undefined, result.error, result.error)) {
        await finalizeRequestLog(log.id, {
          status: "SUCCEEDED",
          durationMs: Date.now() - started,
          resultSummary: { segmentCount: 0, noSpeech: true },
          model,
        });
        return { segments: [], logId: log.id, noSpeech: true };
      }
      await finalizeRequestLog(log.id, {
        status: "FAILED",
        durationMs: Date.now() - started,
        failMessage: result.error,
        model,
      });
      throw new GatewayV1AsrError(502, result.error, log.id);
    }

    const segments = result.sentences.map((s) => ({
      startMs: s.beginMs,
      endMs: s.endMs,
      text: s.text,
      ...(typeof s.speakerId === "number" ? { speakerId: s.speakerId } : {}),
    }));
    const speechDurationSec = audioDurationSecFromSentences(result.sentences);
    const audioDurationSec = result.billableAudioDurationSec ?? speechDurationSec;
    await finalizeRequestLog(log.id, {
      status: "SUCCEEDED",
      durationMs: Date.now() - started,
      resultSummary: {
        segmentCount: segments.length,
        audioDurationSec,
        sourceAudioDurationSec: audioDurationSec,
        speechDurationSec,
        ...(opts.cacheKey?.trim() && segments.length > 0
          ? { segments: segments.slice(0, 200) }
          : {}),
      },
      usage: result.usage,
      model,
    });
    return { segments, logId: log.id, noSpeech: segments.length === 0 };
  } catch (e) {
    if (e instanceof GatewayV1AsrError) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    await finalizeRequestLog(log.id, {
      status: "FAILED",
      durationMs: Date.now() - started,
      failMessage: msg,
      model,
    });
    throw new GatewayV1AsrError(502, msg, log.id);
  }
}
