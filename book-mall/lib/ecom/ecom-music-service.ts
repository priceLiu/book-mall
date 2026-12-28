/**
 * 电商工具箱 · KIE Music API 工作区（生成 / 延续 / 翻唱 / 分轨等）
 * 持久化复用 EcomVideoWorkflowProject.module = ecom-music，避免新表。
 */
import { prisma } from "@/lib/prisma";
import { uploadCanvasUserBuffer } from "@/lib/canvas/canvas-oss";
import { persistCanvasKieResultToOss } from "@/lib/canvas/canvas-oss";
import { assertEcomToolkitGatewayAccess } from "@/lib/ecom/ecom-gateway-auth";
import { ecomClientPage } from "@/lib/ecom/ecom-tool-keys";
import {
  firstWriteOrigin,
  parseEcomFirstOrigin,
  type EcomFirstOrigin,
} from "@/lib/ecom/ecom-first-origin";
import {
  ecomGwCreateKieJob,
  ecomGwPollKie,
} from "@/lib/gateway/ecom-tool-gateway-client";
import {
  buildKieMusicCreateArgs,
  isKieMusicApiModel,
  KIE_MUSIC_API_MODELS,
} from "@/lib/gateway/kie-2026-12-models";
import { getUserBillingPersona } from "@/lib/billing/billing-persona";
import { resolveEcomGatewayAuthForUser } from "@/lib/ecom/ecom-gateway-auth";
import { listModelsForApp } from "@/lib/gateway/model-registry";
import { registryRowsToEcomModels } from "@/lib/gateway/ecom-storyboard-chat-models";
import type { Prisma } from "@prisma/client";

export const ECOM_MUSIC_MODULE = "ecom-music";
export const ECOM_MUSIC_TOOL_KEY = "ecom-toolkit__music";

export type EcomMusicWorkspace = {
  prompt: string;
  modelKey: string;
  params: Record<string, unknown>;
  sourceAudioUrl?: string;
  secondAudioUrl?: string;
  lastTaskId?: string;
  resultAudioUrl?: string;
  firstOrigin?: EcomFirstOrigin;
  history: Array<{
    id: string;
    modelKey: string;
    prompt: string;
    ossUrl: string;
    createdAt: string;
  }>;
};

function emptyWorkspace(): EcomMusicWorkspace {
  return {
    prompt: "",
    modelKey: "ai-music-api/generate",
    params: { model: "V6", instrumental: false, custom_mode: false },
    history: [],
  };
}

function asWorkspace(raw: unknown): EcomMusicWorkspace {
  const base = emptyWorkspace();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  return {
    prompt: typeof o.prompt === "string" ? o.prompt : "",
    modelKey:
      typeof o.modelKey === "string" && o.modelKey.trim()
        ? o.modelKey.trim()
        : base.modelKey,
    params:
      o.params && typeof o.params === "object"
        ? (o.params as Record<string, unknown>)
        : base.params,
    sourceAudioUrl:
      typeof o.sourceAudioUrl === "string" ? o.sourceAudioUrl : undefined,
    secondAudioUrl:
      typeof o.secondAudioUrl === "string" ? o.secondAudioUrl : undefined,
    lastTaskId: typeof o.lastTaskId === "string" ? o.lastTaskId : undefined,
    resultAudioUrl:
      typeof o.resultAudioUrl === "string" ? o.resultAudioUrl : undefined,
    firstOrigin: parseEcomFirstOrigin(o.firstOrigin),
    history: Array.isArray(o.history)
      ? (o.history as EcomMusicWorkspace["history"])
      : [],
  };
}

export async function listEcomMusicProjects(userId: string) {
  return prisma.ecomVideoWorkflowProject.findMany({
    where: { userId, module: ECOM_MUSIC_MODULE },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      settings: true,
      updatedAt: true,
      createdAt: true,
    },
  });
}

export async function getEcomMusicProject(userId: string, id: string) {
  const row = await prisma.ecomVideoWorkflowProject.findFirst({
    where: { id, userId, module: ECOM_MUSIC_MODULE },
  });
  if (!row) return null;
  return { ...row, workspace: asWorkspace(row.settings) };
}

export async function createEcomMusicProject(userId: string, title?: string) {
  const workspace = emptyWorkspace();
  return prisma.ecomVideoWorkflowProject.create({
    data: {
      userId,
      title: title?.trim() || "未命名音乐",
      module: ECOM_MUSIC_MODULE,
      templateId: "music-v1",
      status: "draft",
      phase: "edit",
      settings: workspace as unknown as Prisma.InputJsonValue,
    },
  });
}

export async function saveEcomMusicWorkspace(
  userId: string,
  id: string,
  patch: Partial<EcomMusicWorkspace>,
) {
  const existing = await getEcomMusicProject(userId, id);
  if (!existing) throw new Error("项目不存在");
  const next: EcomMusicWorkspace = {
    ...existing.workspace,
    ...patch,
    firstOrigin:
      firstWriteOrigin(existing.workspace.firstOrigin, patch.firstOrigin) ??
      existing.workspace.firstOrigin,
    history: patch.history ?? existing.workspace.history,
  };
  await prisma.ecomVideoWorkflowProject.update({
    where: { id },
    data: {
      settings: next as unknown as Prisma.InputJsonValue,
      status: next.resultAudioUrl ? "ready" : "draft",
    },
  });
  return next;
}

export async function deleteEcomMusicProject(userId: string, id: string) {
  const existing = await getEcomMusicProject(userId, id);
  if (!existing) throw new Error("项目不存在");
  await prisma.ecomVideoWorkflowProject.delete({ where: { id } });
}

export async function uploadEcomMusicAudio(opts: {
  userId: string;
  projectId: string;
  buf: Buffer;
  contentType: string;
  firstOrigin?: string;
}) {
  const ct = opts.contentType.split(";")[0]?.trim().toLowerCase() || "audio/mpeg";
  if (!ct.startsWith("audio/") && ct !== "application/octet-stream") {
    throw new Error("仅支持音频文件");
  }
  if (opts.buf.byteLength > 40 * 1024 * 1024) {
    throw new Error("音频过大（最大 40MB）");
  }
  const ext = ct.includes("wav") ? "wav" : ct.includes("ogg") ? "ogg" : "mp3";
  const ossUrl = await uploadCanvasUserBuffer({
    userId: opts.userId,
    buf: opts.buf,
    contentType: ct.startsWith("audio/") ? ct : "audio/mpeg",
    ext,
  });
  const origin = parseEcomFirstOrigin(opts.firstOrigin) ?? "user-upload";
  const existing = await getEcomMusicProject(opts.userId, opts.projectId);
  const mashup = existing?.workspace.modelKey.endsWith("/mashup") === true;
  const workspace = await saveEcomMusicWorkspace(opts.userId, opts.projectId, {
    ...(mashup && existing?.workspace.sourceAudioUrl
      ? { secondAudioUrl: ossUrl }
      : { sourceAudioUrl: ossUrl }),
    firstOrigin: origin,
  });
  return { ossUrl, workspace };
}

export async function loadEcomMusicModels(userId: string) {
  const persona = await getUserBillingPersona(userId);
  const boundKinds =
    persona === "PLATFORM_CREDIT"
      ? []
      : ((await resolveEcomGatewayAuthForUser(userId))?.credentials.map(
          (c) => c.providerKind,
        ) ?? []);
  const rows = await listModelsForApp({
    appTag: "ecom",
    sceneKey: "ecom-music",
    role: "LLM",
    persona: persona === "PLATFORM_CREDIT" ? "PLATFORM_CREDIT" : "BYOK",
    boundKinds,
  });
  const allowed = new Set<string>(KIE_MUSIC_API_MODELS);
  return {
    musicModels: registryRowsToEcomModels(rows).filter((m) =>
      allowed.has(m.modelKey),
    ),
    platformOffering: persona === "PLATFORM_CREDIT",
  };
}

export async function generateEcomMusic(opts: {
  userId: string;
  projectId: string;
  modelKey: string;
  prompt: string;
  params?: Record<string, unknown>;
}) {
  await assertEcomToolkitGatewayAccess(opts.userId);
  const project = await getEcomMusicProject(opts.userId, opts.projectId);
  if (!project) throw new Error("项目不存在");
  const modelKey = opts.modelKey.trim();
  if (!isKieMusicApiModel(modelKey) && modelKey !== "suno/generate") {
    throw new Error("请选择音乐模型");
  }
  const prompt = opts.prompt.trim();
  const needsPrompt =
    modelKey.endsWith("/generate") ||
    modelKey.includes("extend") ||
    modelKey.endsWith("/replace-section");
  if (needsPrompt && !prompt) throw new Error("请填写提示词");

  const params = {
    ...(project.workspace.params ?? {}),
    ...(opts.params ?? {}),
  };
  if (project.workspace.sourceAudioUrl) {
    if (!params.upload_url) params.upload_url = project.workspace.sourceAudioUrl;
    if (!params.audio_url) params.audio_url = project.workspace.sourceAudioUrl;
  }
  if (project.workspace.secondAudioUrl) {
    params.secondAudioUrl = project.workspace.secondAudioUrl;
    params.upload_url_list = [
      project.workspace.sourceAudioUrl,
      project.workspace.secondAudioUrl,
    ].filter((u): u is string => Boolean(u));
  }
  if (project.workspace.lastTaskId && !params.task_id) {
    params.task_id = project.workspace.lastTaskId;
  }

  const built = buildKieMusicCreateArgs({
    modelKey,
    prompt,
    params,
  });
  const clientPage = ecomClientPage(
    opts.userId,
    opts.projectId,
    ECOM_MUSIC_TOOL_KEY,
  );
  const created = await ecomGwCreateKieJob(opts.userId, {
    model: built.model,
    gatewayModelKey: modelKey,
    input: built.input,
    clientPage,
  });

  let outputUrl = "";
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const polled = await ecomGwPollKie(opts.userId, {
      taskId: created.taskId,
      gatewayLogId: created.logId,
    });
    if (polled.status === "SUCCEEDED" && polled.outputUrl) {
      outputUrl = polled.outputUrl;
      break;
    }
    if (polled.status === "FAILED") {
      throw new Error(polled.failMessage ?? "音乐生成失败");
    }
  }
  if (!outputUrl) throw new Error("音乐生成超时，请稍后重试");

  let ossUrl = outputUrl;
  try {
    ossUrl = await persistCanvasKieResultToOss({
      ephemeralUrl: outputUrl,
      kind: "node-audio",
      userId: opts.userId,
    });
  } catch (e) {
    console.error("[ecom-music] OSS persist failed, using vendor URL", e);
  }

  const historyItem = {
    id: created.taskId,
    modelKey,
    prompt,
    ossUrl,
    createdAt: new Date().toISOString(),
  };
  const workspace = await saveEcomMusicWorkspace(opts.userId, opts.projectId, {
    prompt,
    modelKey,
    params,
    resultAudioUrl: ossUrl,
    lastTaskId: created.taskId,
    history: [historyItem, ...project.workspace.history].slice(0, 40),
  });
  return { ossUrl, taskId: created.taskId, logId: created.logId, workspace };
}
