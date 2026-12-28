/**
 * Canvas · Seedream 同步出图回收。
 * 公网自调用被云托管约 60s 掐成 504 时，Gateway 日志仍可能随后 SUCCEEDED；
 * 凭 storyTaskId 找回结果并写回任务/节点，避免假性失败。
 */
import type { Prisma } from "@prisma/client";

import { scheduleCanvasKieImageOssBackfill } from "@/lib/canvas/canvas-oss-backfill";
import { patchCanvasProjectNodeMediaFromTask } from "@/lib/canvas/canvas-media-patch";
import { isVolcengineSeedreamImageModelKey } from "@/lib/gateway/volcengine-chat-models";
import { prisma } from "@/lib/prisma";

export function readSeedreamImageUrlsFromLogResult(
  resultSummary: unknown,
): string[] {
  if (!resultSummary || typeof resultSummary !== "object" || Array.isArray(resultSummary)) {
    return [];
  }
  const summary = resultSummary as Record<string, unknown>;
  const fromList = Array.isArray(summary.imageUrls)
    ? summary.imageUrls.filter(
        (u): u is string => typeof u === "string" && /^https?:\/\//i.test(u.trim()),
      )
    : [];
  if (fromList.length > 0) return fromList.map((u) => u.trim());

  const data = summary.data;
  if (!Array.isArray(data)) return [];
  const urls: string[] = [];
  for (const row of data) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    const url = (row as { url?: unknown }).url;
    if (typeof url === "string" && /^https?:\/\//i.test(url.trim())) {
      urls.push(url.trim());
    }
  }
  return urls;
}

function taskPayload(inputPayload: unknown): Record<string, unknown> {
  if (!inputPayload || typeof inputPayload !== "object" || Array.isArray(inputPayload)) {
    return {};
  }
  return inputPayload as Record<string, unknown>;
}

function isSeedreamCanvasImageTask(task: {
  kind: string;
  model: string;
  inputPayload: unknown;
}): boolean {
  if (task.kind !== "IMAGE") return false;
  if (isVolcengineSeedreamImageModelKey(task.model)) return true;
  const payload = taskPayload(task.inputPayload);
  const modelKey = typeof payload.modelKey === "string" ? payload.modelKey : "";
  return Boolean(modelKey && isVolcengineSeedreamImageModelKey(modelKey));
}

/** 从 Gateway 日志回收同步 Seedream 出图并写回节点。 */
export async function recoverCanvasSeedreamSyncImageFromGateway(
  taskId: string,
): Promise<"succeeded" | "failed" | "running" | "noop"> {
  const task = await prisma.canvasGenerationTask.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      kind: true,
      status: true,
      model: true,
      projectId: true,
      nodeId: true,
      inputPayload: true,
    },
  });
  if (!task) return "noop";
  if (task.status === "SUCCEEDED" || task.status === "CANCELLED") return "noop";
  if (!isSeedreamCanvasImageTask(task)) return "noop";

  const payload = taskPayload(task.inputPayload);
  const gatewayLogId =
    typeof payload.gatewayLogId === "string" ? payload.gatewayLogId.trim() : "";

  const log = gatewayLogId
    ? await prisma.gatewayRequestLog.findUnique({
        where: { id: gatewayLogId },
        select: {
          id: true,
          status: true,
          failCode: true,
          failMessage: true,
          resultSummary: true,
        },
      })
    : await prisma.gatewayRequestLog.findFirst({
        where: { storyTaskId: taskId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          failCode: true,
          failMessage: true,
          resultSummary: true,
        },
      });
  if (!log) return "noop";
  if (log.status === "RUNNING" || log.status === "PENDING") return "running";
  if (log.status === "FAILED") {
    const failMessage = (log.failMessage ?? "火山方舟 Seedream 生成失败").slice(0, 500);
    await prisma.canvasGenerationTask.updateMany({
      where: { id: taskId, status: { notIn: ["SUCCEEDED", "CANCELLED"] } },
      data: {
        status: "FAILED",
        failCode: log.failCode ?? "IMAGE_DISPATCH_FAILED",
        failMessage,
        completedAt: new Date(),
        inputPayload: {
          ...payload,
          gatewayLogId: log.id,
          providerKind: "VOLCENGINE",
          syncGatewaySubmit: true,
        } as Prisma.InputJsonValue,
      },
    });
    return "failed";
  }
  if (log.status !== "SUCCEEDED") return "noop";

  const imageUrls = readSeedreamImageUrlsFromLogResult(log.resultSummary);
  const sourceUrl = imageUrls[0]?.trim() ?? "";
  if (!sourceUrl) return "noop";

  const updated = await prisma.canvasGenerationTask.updateMany({
    where: { id: taskId, status: { notIn: ["SUCCEEDED", "CANCELLED"] } },
    data: {
      status: "SUCCEEDED",
      ephemeralUrl: sourceUrl,
      failCode: null,
      failMessage: null,
      submittedAt: new Date(),
      completedAt: new Date(),
      inputPayload: {
        ...payload,
        gatewayLogId: log.id,
        providerKind: "VOLCENGINE",
        syncGatewaySubmit: true,
      } as Prisma.InputJsonValue,
      resultPayload: {
        imageCount: imageUrls.length,
        imageUrls,
      } as Prisma.InputJsonValue,
    },
  });
  if (updated.count === 0) {
    const after = await prisma.canvasGenerationTask.findUnique({
      where: { id: taskId },
      select: { status: true },
    });
    return after?.status === "SUCCEEDED" ? "succeeded" : "noop";
  }

  scheduleCanvasKieImageOssBackfill(taskId, sourceUrl, task.projectId, "node-image");
  const fresh = await prisma.canvasGenerationTask.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      projectId: true,
      nodeId: true,
      ossUrl: true,
      ephemeralUrl: true,
      completedAt: true,
      resultPayload: true,
    },
  });
  if (fresh) {
    await patchCanvasProjectNodeMediaFromTask(fresh).catch(() => undefined);
  }
  return "succeeded";
}

export async function recoverProjectFailedSeedreamSyncImagesForRead(
  taskIds: string[],
  limit = 10,
): Promise<number> {
  let recovered = 0;
  for (const taskId of taskIds.slice(0, limit)) {
    if ((await recoverCanvasSeedreamSyncImageFromGateway(taskId)) === "succeeded") {
      recovered += 1;
    }
  }
  return recovered;
}
