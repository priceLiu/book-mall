import type { GatewayProviderKind } from "@prisma/client";

import { buildKieToolVideoCreateArgs } from "@/lib/canvas/kie-video-tool-builders";
import { buildKieImageCreateArgs } from "@/lib/canvas/providers/kie";
import {
  GatewayRequiredError,
  assertGatewayApiKeyLinkedForUser,
  resolveGatewayAuthForBookUser,
} from "@/lib/gateway/book-gateway-link";
import {
  gatewayV1ClientMeta,
  gatewayV1CreateTask,
} from "@/lib/gateway/gateway-v1-http-client";
import {
  normalizeKieRecordForToolLab,
  type ToolLabKiePollOutput,
} from "@/lib/gateway/kie-tool-gateway";
import { syncKieGatewayLogFromVendorPoll, repairKieGatewayLogResultSummaryIfMissing } from "@/lib/gateway/kie-gateway-log-sync";
import { finalizeRequestLog, pickCredentialForKind } from "@/lib/gateway/proxy-common";
import { routeGatewayModel } from "@/lib/gateway/model-router";
import { getKindDef } from "@/lib/quick-replica/qr-kinds";
import {
  qrCreateMotionSyncJob,
  qrMaterializeMotionSyncJobTemplate,
  qrPollMotionSyncJob,
  type QrMotionSyncPollResult,
} from "@/lib/quick-replica/qr-motion-sync-service";
import { isHappyHorseR2vModel, resolveMotionSyncReferenceImageUrls, validateHappyHorseMotionSyncDraft } from "@/lib/quick-replica/qr-motion-sync-models";
import {
  isQrKieVideoToVideoModelKey,
  qrVideoDraftRequiresReferenceVideo,
} from "@/lib/quick-replica/qr-kie-v2v-video";
import { qrCreateTextToVideoJob } from "@/lib/quick-replica/qr-text-to-video-service";
import { isAllowedQrTextToVideoModelKey } from "@/lib/quick-replica/qr-text-to-video-models";
import { qrCreateTextToImageJob } from "@/lib/quick-replica/qr-text-to-image-service";
import { qrCreateTextToAudioJob } from "@/lib/quick-replica/qr-text-to-audio-service";
import {
  extractWorldOutputFromLog,
  qrCreateWorldJob,
  qrMaterializeWorldJobTemplate,
  qrPollWorldJob,
  readWorldDraftFromLog,
} from "@/lib/quick-replica/qr-world-service";
import {
  createUserQrTemplate,
  findQrTemplateByLogId,
} from "@/lib/quick-replica/qr-template-service";
import type { QrCategory, QrTemplateJson, QrWorkspaceDraft } from "@/lib/quick-replica/qr-types";
import { extractQrJobOutputUrl } from "@/lib/quick-replica/qr-job-output";
import { readQrDraftFromInputSummary } from "@/lib/quick-replica/qr-log-draft";
import { resolveQrGenerateThumbnailUrl } from "@/lib/quick-replica/qr-video-thumbnail";
import { getQrAudioVoiceDef } from "@/lib/quick-replica/qr-audio-catalog";
import { findMinimaxVoiceById } from "@/lib/quick-replica/minimax-voice-catalog";
import {
  dashscopeExtractTaskOutputUrl,
  dashscopeGetTask,
  isDashscopeTaskFailed,
  isDashscopeTaskSuccess,
} from "@/lib/gateway/dashscope-client";
import { getDecryptedCredentialApiKey } from "@/lib/gateway/credential-service";
import { extractKieResultUrl } from "@/lib/story/kie-client";
import { prisma } from "@/lib/prisma";

function isQrTextToImageCharacterKind(kind: string): boolean {
  return kind === "create-character" || kind === "character-image";
}

function isQrTextToAudioKind(draft: QrWorkspaceDraft): boolean {
  return (
    draft.category === "audio" &&
    (draft.kind === "create-voiceover" ||
      draft.kind === "create-music" ||
      draft.kind === "create-sfx" ||
      draft.kind === "voice-clone" ||
      draft.kind === "voice-changer")
  );
}

const CLIENT_SOURCE = "QUICK_REPLICA" as const;

export type QrGeneratePollResult = QrMotionSyncPollResult;

async function requireGatewayAuth(userId: string) {
  await assertGatewayApiKeyLinkedForUser(userId);
  const auth = await resolveGatewayAuthForBookUser(userId);
  if (!auth) {
    throw new GatewayRequiredError("请先在 Book 个人中心关联 Gateway API Key");
  }
  if (auth.credentials.length === 0) {
    throw new GatewayRequiredError("Gateway API Key 未绑定厂商凭证");
  }
  return auth;
}

function clientPageForKind(kind: string): string {
  return `quick-replica/${kind}`;
}

function mediaTypeForCategory(category: QrCategory): "image" | "video" | "audio" {
  if (category === "audio") return "audio";
  if (category === "image") return "image";
  return "video";
}

function buildGenericCreateBody(draft: QrWorkspaceDraft): {
  model: string;
  input: Record<string, unknown>;
} {
  const modelKey = draft.modelKey.trim();
  routeGatewayModel(modelKey);

  const imageUrls = [
    draft.targetImageUrl,
    ...draft.sceneImageUrls,
  ].filter((u) => u.trim());

  if (draft.kind === "motion-sync" || draft.toolKey === "motion-sync") {
    const refs = isHappyHorseR2vModel(draft.modelKey)
      ? resolveMotionSyncReferenceImageUrls({
          sceneImageUrls: draft.sceneImageUrls,
          targetImageUrl: draft.targetImageUrl,
        })
      : draft.targetImageUrl
        ? [draft.targetImageUrl]
        : undefined;
    return buildKieToolVideoCreateArgs({
      model: modelKey,
      prompt: draft.prompt,
      imageUrls: refs,
      videoUrls: draft.referenceVideoUrl ? [draft.referenceVideoUrl] : undefined,
      mode: draft.mode,
      characterOrientation: draft.characterOrientation,
      resolution: draft.resolution,
      aspectRatio: draft.aspectRatio,
      duration: draft.duration,
    });
  }

  const kindDef = getKindDef(draft.kind);
  const isVideo =
    draft.category === "video" ||
    draft.category === "character" ||
    draft.category === "world" ||
    kindDef?.toolKey?.includes("video") ||
    draft.kind.includes("video");

  if (isVideo && draft.category !== "image") {
    if (imageUrls.length > 0 || draft.referenceVideoUrl) {
      return buildKieToolVideoCreateArgs({
        model: modelKey,
        prompt: draft.prompt,
        imageUrls: imageUrls.length ? imageUrls : undefined,
        videoUrls: draft.referenceVideoUrl ? [draft.referenceVideoUrl] : undefined,
        videoUrl: draft.referenceVideoUrl || undefined,
        mode: draft.mode,
      });
    }
    return buildKieToolVideoCreateArgs({
      model: modelKey,
      prompt: draft.prompt,
      mode: draft.mode,
    });
  }

  return buildKieImageCreateArgs({
    modelKey,
    prompt: draft.prompt,
    imageUrls: imageUrls.length ? imageUrls : undefined,
    params: draft.mode ? { mode: draft.mode } : {},
  });
}

async function persistLogSnapshot(logId: string, draft: QrWorkspaceDraft) {
  const existingLog = await prisma.gatewayRequestLog.findUnique({
    where: { id: logId },
    select: { inputSummary: true },
  });
  const prevSummary =
    existingLog?.inputSummary && typeof existingLog.inputSummary === "object"
      ? (existingLog.inputSummary as Record<string, unknown>)
      : {};
  await prisma.gatewayRequestLog.update({
    where: { id: logId },
    data: {
      inputSummary: {
        ...prevSummary,
        qrGenerate: {
          category: draft.category,
          kind: draft.kind,
          toolKey: draft.toolKey ?? null,
          draft,
        },
      },
    },
  });
}

export async function qrCreateGenerateJob(
  userId: string,
  draft: QrWorkspaceDraft,
): Promise<{ logId: string; taskId: string; providerKind: GatewayProviderKind | string }> {
  if (draft.kind === "motion-sync" || draft.toolKey === "motion-sync") {
    if (isHappyHorseR2vModel(draft.modelKey)) {
      const validationError = validateHappyHorseMotionSyncDraft({
        prompt: draft.prompt,
        sceneImageUrls: draft.sceneImageUrls,
        targetImageUrl: draft.targetImageUrl,
      });
      if (validationError) throw new Error(validationError);
    } else if (!draft.targetImageUrl.trim() || !draft.referenceVideoUrl.trim()) {
      throw new Error("运动同步需要目标图与参考视频");
    }
    const job = await qrCreateMotionSyncJob(userId, {
      targetImageUrl: draft.targetImageUrl,
      referenceVideoUrl: draft.referenceVideoUrl,
      referenceImageUrls: draft.sceneImageUrls,
      prompt: draft.prompt,
      modelKey: draft.modelKey,
      mode: draft.mode,
      characterOrientation: draft.characterOrientation,
      resolution: draft.resolution,
      aspectRatio: draft.aspectRatio,
      duration: draft.duration,
    });
    return job;
  }

  if (draft.kind === "text-to-video") {
    const modelKey = draft.modelKey.trim();
    if (
      isAllowedQrTextToVideoModelKey(modelKey) &&
      !isQrKieVideoToVideoModelKey(modelKey)
    ) {
      return qrCreateTextToVideoJob(userId, draft);
    }
    if (isQrKieVideoToVideoModelKey(modelKey) && !draft.referenceVideoUrl?.trim()) {
      throw new Error("该模型为视频生视频，请先上传参考视频（建议使用「帧到视频」）");
    }
  }

  if (qrVideoDraftRequiresReferenceVideo(draft.kind, draft.modelKey)) {
    if (!draft.referenceVideoUrl?.trim()) {
      throw new Error("请先上传参考视频");
    }
  }

  if (draft.kind === "create-image" || isQrTextToImageCharacterKind(draft.kind)) {
    return qrCreateTextToImageJob(userId, draft);
  }

  if (isQrTextToAudioKind(draft)) {
    return qrCreateTextToAudioJob(userId, draft);
  }

  if (draft.category === "world" && draft.kind === "create-world") {
    return qrCreateWorldJob(userId, draft);
  }

  const auth = await requireGatewayAuth(userId);
  const { model, input } = buildGenericCreateBody(draft);
  const providerKind: GatewayProviderKind =
    draft.category === "image" ? "KIE" : "KIE";
  pickCredentialForKind(auth.credentials, providerKind);

  const created = await gatewayV1CreateTask({
    apiKeyId: auth.id,
    body: { model, input },
    meta: gatewayV1ClientMeta(CLIENT_SOURCE, {
      clientPage: clientPageForKind(draft.kind),
      bookUserId: userId,
    }),
  });

  await persistLogSnapshot(created.logId, draft);
  return {
    logId: created.logId,
    taskId: created.taskId,
    providerKind: created.providerKind,
  };
}

function readGenerateDraftFromLog(log: {
  inputSummary: unknown;
  model: string;
}): QrWorkspaceDraft | null {
  return readQrDraftFromInputSummary(log.inputSummary, log.model);
}

function extractOutputUrl(log: {
  resultSummary: unknown;
  requestKind: string;
  providerKind?: string | null;
}): { url: string; mediaType: "image" | "video" | "audio" } | null {
  if (log.providerKind === "WORLDLABS") {
    const worldOut = extractWorldOutputFromLog(log.resultSummary);
    if (worldOut.outputUrl) {
      return { url: worldOut.outputUrl, mediaType: "image" };
    }
  }
  const extracted = extractQrJobOutputUrl(log.resultSummary);
  if (extracted) return extracted;
  if (log.requestKind === "IMAGE" || log.requestKind === "TRYON") {
    return null;
  }
  return null;
}

function buildTemplateModelParamsFromDraft(draft: QrWorkspaceDraft): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (draft.mode) params.mode = draft.mode;
  if (draft.aspectRatio) params.aspect_ratio = draft.aspectRatio;
  if (draft.resolution) params.resolution = draft.resolution;
  if (draft.outputFormat) params.output_format = draft.outputFormat;
  if (draft.voiceId) {
    params.voice_id = draft.voiceId;
    const fromManifest = findMinimaxVoiceById(draft.voiceId);
    if (fromManifest) {
      params.voice_label = fromManifest.label;
      params.voice_subtitle = fromManifest.language;
    } else {
      const inline = getQrAudioVoiceDef(draft.voiceId);
      if (inline.voiceId === draft.voiceId.trim()) {
        params.voice_label = inline.label;
        params.voice_subtitle = inline.subtitle;
      }
    }
  }
  if (draft.audioStyleTag) params.style_tag = draft.audioStyleTag;
  if (draft.voiceSpeed != null) params.speed = draft.voiceSpeed;
  if (draft.voiceVolume != null) params.vol = draft.voiceVolume;
  if (draft.voicePitch != null) params.pitch = draft.voicePitch;
  if (draft.voiceTone != null) params.tone = draft.voiceTone;
  if (draft.voiceIntensity != null) params.intensity = draft.voiceIntensity;
  if (draft.voiceTimbre != null) params.timbre = draft.voiceTimbre;
  if (draft.voiceStability != null) params.stability = draft.voiceStability;
  if (draft.voiceSimilarityBoost != null) params.similarity_boost = draft.voiceSimilarityBoost;
  if (draft.voiceStyleExaggeration != null) params.style_exaggeration = draft.voiceStyleExaggeration;
  if (draft.cloneVoiceId) params.clone_voice_id = draft.cloneVoiceId;
  if (draft.languageBoost) params.language_boost = draft.languageBoost;
  if (draft.textValidation) params.text_validation = draft.textValidation;
  if (draft.accuracy != null) params.accuracy = draft.accuracy;
  if (draft.needNoiseReduction != null) params.need_noise_reduction = draft.needNoiseReduction;
  if (draft.needVolumeNormalization != null) {
    params.need_volume_normalization = draft.needVolumeNormalization;
  }
  if (draft.aigcWatermark != null) params.aigc_watermark = draft.aigcWatermark;
  if (draft.voiceEmotions) params.voice_emotions = draft.voiceEmotions;
  return params;
}

async function createUserTemplateFromLog(args: {
  userId: string;
  logId: string;
  draft: QrWorkspaceDraft;
  outputUrl: string;
  mediaType: "image" | "video" | "audio";
}): Promise<QrTemplateJson> {
  const existing = await findQrTemplateByLogId(args.logId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const title =
    args.draft.title?.trim() ||
    `${getKindDef(args.draft.kind)?.label ?? args.draft.kind} · ${new Date().toLocaleString("zh-CN")}`;

  const thumbnailUrl = await resolveQrGenerateThumbnailUrl({
    userId: args.userId,
    mediaType: args.mediaType,
    outputUrl: args.outputUrl,
    draft: args.draft,
  });

  return createUserQrTemplate({
    userId: args.userId,
    category: args.draft.category,
    kind: args.draft.kind,
    toolKey: args.draft.toolKey,
    title,
    thumbnailUrl,
    sortOrder: 0,
    gatewayRequestLogId: args.logId,
    reference: {
      slots: {
        ...(args.draft.targetImageUrl
          ? { targetImage: { url: args.draft.targetImageUrl } }
          : {}),
        ...(args.draft.referenceVideoUrl
          ? { referenceVideo: { url: args.draft.referenceVideoUrl } }
          : {}),
        ...(args.draft.referenceAudioUrl
          ? { referenceAudio: { url: args.draft.referenceAudioUrl } }
          : {}),
        ...(args.draft.sceneImageUrls.length
          ? {
              sceneImages: args.draft.sceneImageUrls.map((url) => ({ url })),
            }
          : {}),
      },
      prompt: { text: args.draft.prompt, locale: "zh" },
      model: {
        role:
          args.mediaType === "image"
            ? "IMAGE"
            : args.mediaType === "audio"
              ? "AUDIO"
              : "VIDEO",
        modelKey: args.draft.modelKey,
        params: buildTemplateModelParamsFromDraft(args.draft),
      },
    },
    output: {
      mediaType: args.mediaType,
      url: args.outputUrl,
      gatewayRequestLogId: args.logId,
      createdAt: now,
    },
  });
}

/** 用户点击「保存为我的」后再写入作品库 */
export async function qrMaterializeGenerateJobTemplate(
  userId: string,
  logId: string,
): Promise<QrTemplateJson | null> {
  const existing = await findQrTemplateByLogId(logId);
  if (existing) return existing;

  const motion = await qrMaterializeMotionSyncJobTemplate(userId, logId);
  if (motion) return motion;

  const world = await qrMaterializeWorldJobTemplate(userId, logId);
  if (world) return world;

  const log = await prisma.gatewayRequestLog.findFirst({
    where: { id: logId, actorBookUserId: userId },
  });
  if (!log || log.status !== "SUCCEEDED") return null;

  const draft = readGenerateDraftFromLog(log);
  const out = extractOutputUrl(log);
  if (!draft || !out?.url) return null;

  return createUserTemplateFromLog({
    userId,
    logId,
    draft,
    outputUrl: out.url,
    mediaType: out.mediaType,
  });
}

export async function qrPollGenerateJob(
  userId: string,
  logId: string,
): Promise<QrGeneratePollResult> {
  const log = await prisma.gatewayRequestLog.findFirst({
    where: { id: logId, actorBookUserId: userId },
  });
  if (!log) return { status: "FAILED", error: "任务不存在" };

  const draft = readGenerateDraftFromLog(log);
  const isMotionSync =
    draft?.kind === "motion-sync" ||
    draft?.toolKey === "motion-sync" ||
    Boolean(
      log.inputSummary &&
        typeof log.inputSummary === "object" &&
        (log.inputSummary as Record<string, unknown>).qrMotionSync,
    );
  if (isMotionSync) {
    return qrPollMotionSyncJob(userId, logId);
  }

  const worldDraft = readWorldDraftFromLog(log) ?? draft;
  const isWorldJob =
    worldDraft?.category === "world" &&
    worldDraft.kind === "create-world" &&
    log.providerKind === "WORLDLABS";
  if (isWorldJob) {
    return qrPollWorldJob(userId, logId);
  }

  const existingTemplate = await findQrTemplateByLogId(logId);
  if (existingTemplate) {
    return {
      status: "SUCCEEDED",
      outputUrl: existingTemplate.output?.url,
      template: existingTemplate,
    };
  }

  if (log.status === "SUCCEEDED") {
    let currentLog = log;
    let out = extractOutputUrl(currentLog);
    if (!out?.url && currentLog.providerKind === "KIE") {
      const repaired = await repairKieGatewayLogResultSummaryIfMissing(logId);
      if (repaired) {
        const refreshed = await prisma.gatewayRequestLog.findFirst({
          where: { id: logId, actorBookUserId: userId },
        });
        if (refreshed) {
          currentLog = refreshed;
          out = extractOutputUrl(refreshed);
        }
      }
    }
    if (out?.url) {
      return { status: "SUCCEEDED", outputUrl: out.url };
    }
    return { status: "FAILED", error: "任务已完成，但未解析到输出地址" };
  }

  if (log.status === "FAILED") {
    return { status: "FAILED", error: log.failMessage ?? "生成失败" };
  }

  if (!log.externalTaskId) {
    return { status: "PENDING" };
  }

  if (log.providerKind === "DASHSCOPE") {
    if (log.externalTaskId === log.id) {
      return { status: "RUNNING" };
    }
    if (!log.credentialId) {
      return { status: "RUNNING" };
    }
    const cred = await getDecryptedCredentialApiKey(log.credentialId);
    if (!cred) {
      return { status: "FAILED", error: "凭证不可用" };
    }
    const polled = await dashscopeGetTask({
      apiKey: cred.apiKey,
      taskId: log.externalTaskId,
      baseUrl: cred.baseUrl,
    });
    if (!polled.ok) {
      return { status: "RUNNING" };
    }
    const output = polled.output as Record<string, unknown>;
    const taskStatus =
      typeof output.task_status === "string" ? output.task_status : undefined;
    if (isDashscopeTaskSuccess(taskStatus)) {
      const media = dashscopeExtractTaskOutputUrl(output);
      if (!media) {
        return { status: "FAILED", error: "任务已完成，但未解析到输出地址" };
      }
      const resultSummary =
        media.mediaType === "video"
          ? { output, video_url: media.url }
          : { output, image_url: media.url, imageUrls: [media.url] };
      await finalizeRequestLog(logId, {
        status: "SUCCEEDED",
        durationMs: log.submittedAt ? Date.now() - log.submittedAt.getTime() : 0,
        resultSummary,
        model: log.model,
      });
      return { status: "SUCCEEDED", outputUrl: media.url };
    }
    if (isDashscopeTaskFailed(taskStatus)) {
      const failMessage =
        (typeof output.message === "string" && output.message) ||
        (typeof output.code === "string" && output.code) ||
        "生成失败";
      await finalizeRequestLog(logId, {
        status: "FAILED",
        durationMs: log.submittedAt ? Date.now() - log.submittedAt.getTime() : 0,
        failMessage,
        model: log.model,
      });
      return { status: "FAILED", error: failMessage };
    }
    return { status: "RUNNING" };
  }

  if (log.providerKind === "KIE" && log.credentialId) {
    const synced = await syncKieGatewayLogFromVendorPoll(logId);
    const normalized: ToolLabKiePollOutput = normalizeKieRecordForToolLab(
      synced.record,
    );

    if (normalized.task_status === "SUCCEEDED") {
      let outputUrl =
        normalized.video_url ?? extractKieResultUrl(synced.record) ?? undefined;
      if (!outputUrl) {
        outputUrl = extractQrJobOutputUrl(log.resultSummary)?.url;
      }
      if (!outputUrl && synced.status === "SUCCEEDED") {
        const repaired = await repairKieGatewayLogResultSummaryIfMissing(logId);
        if (repaired) {
          const refreshed = await prisma.gatewayRequestLog.findFirst({
            where: { id: logId, actorBookUserId: userId },
            select: { resultSummary: true },
          });
          outputUrl = extractQrJobOutputUrl(refreshed?.resultSummary)?.url;
        }
      }
      if (outputUrl) {
        return { status: "SUCCEEDED", outputUrl };
      }
      if (synced.status === "SUCCEEDED") {
        return { status: "FAILED", error: "任务已完成，但未解析到输出地址" };
      }
      return { status: "RUNNING" };
    }

    if (normalized.task_status === "FAILED") {
      return { status: "FAILED", error: normalized.message ?? "生成失败" };
    }

    return {
      status:
        normalized.task_status === "PENDING"
          ? "PENDING"
          : normalized.task_status === "RUNNING"
            ? "RUNNING"
            : "RUNNING",
    };
  }

  return { status: "RUNNING" };
}

export function resolveGenerateHandlerKind(kind: string): string {
  if (kind === "motion-sync" || kind === "lip-sync") return "motion-sync";
  return kind;
}
