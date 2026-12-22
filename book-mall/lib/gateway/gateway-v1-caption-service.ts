/**
 * Gateway 音频打标。voice 用它读取说话人性别，调用仍走用户关联的 Gateway 凭证。
 */
import type { ResolvedGatewayApiKeyAuth } from "@/lib/gateway/api-key-service";
import {
  QWEN_AUDIO_31_CAPTIONER_MODEL,
  dashscopeCaptionPublicFileUrl,
} from "@/lib/gateway/dashscope-client";
import { getDecryptedCredentialApiKey } from "@/lib/gateway/credential-service";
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
import { GatewayV1AsrError } from "@/lib/gateway/gateway-v1-asr-service";

export async function runGatewayV1AudioCaption(opts: {
  auth: ResolvedGatewayApiKeyAuth;
  fileUrl: string;
  logMeta?: GatewayV1LogMeta;
}): Promise<{ result: unknown; logId: string }> {
  const fileUrl = opts.fileUrl.trim();
  if (!fileUrl) throw new GatewayV1AsrError(400, "fileUrl required");

  const credentialId = pickCredentialForKind(opts.auth.credentials, "DASHSCOPE");
  if (!credentialId) throw new GatewayV1AsrError(400, "No DASHSCOPE credential");

  const model = QWEN_AUDIO_31_CAPTIONER_MODEL;
  const clientSource = parseGatewayClientSource(opts.logMeta?.clientSource);
  let log;
  try {
    log = await createRequestLog({
      userId: opts.auth.userId,
      apiKeyId: opts.auth.id,
      credentialId,
      model,
      endpoint: "/v1/dashscope/audio/caption",
      providerKind: "DASHSCOPE",
      requestKind: "OTHER",
      clientSource,
      inputSummary: buildGatewayInputSummary(model, {
        fileUrl,
        canonicalModelKey: model,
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
    const result = await dashscopeCaptionPublicFileUrl({
      apiKey: cred.apiKey,
      baseUrl: cred.baseUrl,
      fileUrl,
    });
    if (!result.ok) {
      await finalizeRequestLog(log.id, {
        status: "FAILED",
        durationMs: Date.now() - started,
        failMessage: result.error,
        model,
      });
      throw new GatewayV1AsrError(502, result.error, log.id);
    }
    await finalizeRequestLog(log.id, {
      status: "SUCCEEDED",
      durationMs: Date.now() - started,
      resultSummary: { captioned: true },
      usage: result.usage,
      model,
    });
    return { result: result.result, logId: log.id };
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
