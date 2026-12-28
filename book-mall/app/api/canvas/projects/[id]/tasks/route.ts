import { type NextRequest, NextResponse } from "next/server";
import {
  canvasErrorToResponse,
  corsOptionsResponse,
  jsonHeaders,
  requireSessionUser,
} from "@/lib/canvas/api-helpers";
import {
  listProjectTasks,
  scheduleOpportunisticCanvasPoll,
} from "@/lib/canvas/canvas-task-service";
import { touchCanvasActiveProject } from "@/lib/canvas/canvas-active-project";
import { recoverProjectInflightKieImageTasksForRead } from "@/lib/canvas/canvas-kie-image-recover";
import { recoverProjectInflightTextTasksForRead } from "@/lib/canvas/canvas-text-llm-recover";
import { isPrismaConnectionUnavailable } from "@/lib/db-unavailable";

type Ctx = { params: Promise<{ id: string }> };

/**
 * 读道（用户显示）与轮询道（厂商→DB 对账）彻底分离：
 * 本接口只负责「快速读出当前任务状态」，绝不在请求内同步轮询厂商 / 写库，
 * 避免一条慢路径（DB 连接池耗尽 / 厂商 recordInfo 慢）拖死整个画布显示。
 *
 * - 读超时：超过 READ_TIMEOUT_MS 立即返回 stale，让前端保留上一帧，不白屏。
 * - DB 不可用：返回 { tasks: null, stale: true } + 200，前端保留上次快照。
 * - 后台疏导：有进行中任务时 fire-and-forget 触发一次轮询（节流），不 await。
 *   正式环境由 cron / poll-loop 推进；此处仅为 nopoll 模式兜底。
 */
const READ_TIMEOUT_MS = (() => {
  const raw = Number(process.env.CANVAS_TASKS_READ_TIMEOUT_MS ?? "");
  return Number.isFinite(raw) && raw >= 1000 ? raw : 6000;
})();

/** 与 canvas-kie-gateway-claim 一致的「进行中」状态集合 */
const CANVAS_INFLIGHT_STATUS = new Set<string>([
  "PENDING",
  "SUBMITTED",
  "QUEUED",
  "DISPATCHING",
]);

class CanvasTasksReadTimeout extends Error {
  constructor() {
    super("canvas tasks read timeout");
    this.name = "CanvasTasksReadTimeout";
  }
}

export async function OPTIONS(request: NextRequest) {
  return corsOptionsResponse(request);
}

export async function GET(request: NextRequest, ctx: Ctx) {
  const guard = await requireSessionUser(request);
  if (!guard.ok) return guard.response;
  const { id: projectId } = await ctx.params;
  touchCanvasActiveProject(projectId);
  const url = new URL(request.url);
  const nodeIdsParam = url.searchParams.get("nodeIds");
  const nodeIds = nodeIdsParam
    ? nodeIdsParam.split(",").map((s) => s.trim()).filter(Boolean)
    : undefined;
  /** 向导历史 preview 恢复：须查 6h 外终态任务，仅允许带 nodeIds 的 scoped 读 */
  const recovery =
    url.searchParams.get("recovery") === "1" &&
    Boolean(nodeIds && nodeIds.length > 0);

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    let tasks = await Promise.race([
      listProjectTasks({
        userId: guard.user.id,
        projectId,
        nodeIds,
        lightweight: !recovery,
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new CanvasTasksReadTimeout()),
          READ_TIMEOUT_MS,
        );
      }),
    ]);

    const textSubmittedIds = tasks
      .filter((t) => t.kind === "TEXT" && t.status === "SUBMITTED")
      .map((t) => t.id);
    if (textSubmittedIds.length > 0) {
      const recovered = await recoverProjectInflightTextTasksForRead(
        textSubmittedIds,
        Math.min(20, textSubmittedIds.length),
      );
      if (recovered > 0) {
        tasks = await listProjectTasks({
          userId: guard.user.id,
          projectId,
          nodeIds,
          lightweight: !recovery,
        });
      }
    }

    const imageSubmittedIds = tasks
      .filter((t) => t.kind === "IMAGE" && t.status === "SUBMITTED")
      .map((t) => t.id);
    if (imageSubmittedIds.length > 0) {
      const recoverLimit = Math.min(50, imageSubmittedIds.length);
      const recovered = await recoverProjectInflightKieImageTasksForRead(
        imageSubmittedIds,
        recoverLimit,
      );
      if (recovered > 0) {
        tasks = await listProjectTasks({
          userId: guard.user.id,
          projectId,
          nodeIds,
          lightweight: !recovery,
        });
      }
    }

    const seedreamDispatchFailedIds = tasks
      .filter(
        (t) =>
          t.kind === "IMAGE" &&
          t.status === "FAILED" &&
          t.failCode === "IMAGE_DISPATCH_FAILED",
      )
      .map((t) => t.id);
    if (seedreamDispatchFailedIds.length > 0) {
      const { recoverProjectFailedSeedreamSyncImagesForRead } = await import(
        "@/lib/canvas/canvas-seedream-sync-image-recover"
      );
      const recovered = await recoverProjectFailedSeedreamSyncImagesForRead(
        seedreamDispatchFailedIds,
        Math.min(10, seedreamDispatchFailedIds.length),
      );
      if (recovered > 0) {
        tasks = await listProjectTasks({
          userId: guard.user.id,
          projectId,
          nodeIds,
          lightweight: !recovery,
        });
      }
    }

    const pseudoTimeoutIds = tasks.filter(
      (t) =>
        t.status === "FAILED" && t.failCode === "SUBMIT_DISPATCH_TIMEOUT",
    );
    if (pseudoTimeoutIds.length > 0) {
      const { recoverProjectSubmitDispatchTimeoutTasksForRead } = await import(
        "@/lib/generation/traffic-control/canvas-orphan-gateway-log"
      );
      const recovered = await recoverProjectSubmitDispatchTimeoutTasksForRead(
        pseudoTimeoutIds,
        Math.min(10, pseudoTimeoutIds.length),
      );
      if (recovered > 0) {
        tasks = await listProjectTasks({
          userId: guard.user.id,
          projectId,
          nodeIds,
          lightweight: !recovery,
        });
      }
    }

    // 有进行中任务：后台 DISPATCHING 超时自愈（30s）+ 轮询推进，不阻塞读响应
    const hasInflight = tasks.some((t) => CANVAS_INFLIGHT_STATUS.has(t.status));
    const needsPreSubmitRecover = tasks.some(
      (t) => t.status === "DISPATCHING" || t.status === "QUEUED",
    );
    if (needsPreSubmitRecover) {
      const { scheduleRecoverStaleDispatching } = await import(
        "@/lib/generation/traffic-control/recover-stale-dispatching"
      );
      scheduleRecoverStaleDispatching(projectId, "canvas-tasks-read");
    }
    if (tasks.some((t) => t.status === "QUEUED")) {
      const { scheduleCanvasDispatchFollowUp } = await import(
        "@/lib/generation/traffic-control/fire-canvas-dispatch"
      );
      scheduleCanvasDispatchFollowUp(projectId, 300, "canvas-tasks-read-queued");
    }
    if (hasInflight) scheduleOpportunisticCanvasPoll(projectId);

    const inflightIds = tasks
      .filter((t) => CANVAS_INFLIGHT_STATUS.has(t.status))
      .map((t) => t.id);
    if (inflightIds.length > 0) {
      const { failInflightCanvasTasksFromFailedGatewayLogs } = await import(
        "@/lib/generation/traffic-control/canvas-orphan-gateway-log"
      );
      const failed = await failInflightCanvasTasksFromFailedGatewayLogs(
        inflightIds,
      );
      if (failed > 0) {
        tasks = await listProjectTasks({
          userId: guard.user.id,
          projectId,
          nodeIds,
          lightweight: !recovery,
        });
      }
    }

    return NextResponse.json({ tasks }, { headers: jsonHeaders(request) });
  } catch (err) {
    // 读超时 / DB 不可用：返回 stale，让前端保留上一帧，绝不让画布白屏或 503 卡死。
    // 注意：此时库多半已塞车（连接池耗尽），绝不再起后台轮询火上浇油——
    // 等下一次正常读取再触发疏导。
    if (
      err instanceof CanvasTasksReadTimeout ||
      isPrismaConnectionUnavailable(err)
    ) {
      return NextResponse.json(
        { tasks: null, stale: true },
        { status: 200, headers: jsonHeaders(request) },
      );
    }
    return canvasErrorToResponse(request, err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
