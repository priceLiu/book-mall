import { prisma } from "@/lib/prisma";
import { fetchPlatformVendorBalances } from "@/lib/gateway/platform-vendor-balance";
import { DEFAULT_OPS_PROJECTS } from "@/lib/ops/ops-defaults";
import { classifyOpsFailure, fingerprintOf } from "@/lib/ops/ops-classify";
import { notifyOpsWecom } from "@/lib/ops/ops-notify";

const OPEN_STATUSES = ["OPEN", "DIAGNOSING", "FIXING", "TESTING", "FIX_READY", "DEPLOYING"] as const;

export async function appendOpsLog(input: {
  incidentId?: string | null;
  actor: string;
  agentId?: string;
  action: string;
  summary: string;
  detail?: string;
}) {
  return prisma.opsActionLog.create({
    data: {
      incidentId: input.incidentId ?? null,
      actor: input.actor,
      agentId: input.agentId ?? "",
      action: input.action,
      summary: input.summary.slice(0, 2000),
      detail: (input.detail ?? "").slice(0, 24000),
    },
  });
}

export async function ensureDefaultOpsProjects() {
  for (const project of DEFAULT_OPS_PROJECTS) {
    await prisma.opsProject.upsert({
      where: { id: project.id },
      create: {
        id: project.id,
        name: project.name,
        cwd: project.cwd,
        healthUrl: project.healthUrl,
        cloudbaseService: project.cloudbaseService,
        typecheckCmd: project.typecheckCmd,
        buildCmd: project.buildCmd,
        autoFix: "autoFix" in project ? Boolean(project.autoFix) : true,
        autoDeploy: false,
        enabled: true,
        updatedAt: new Date(),
      },
      update: {
        name: project.name,
        cwd: project.cwd,
        healthUrl: project.healthUrl,
        cloudbaseService: project.cloudbaseService,
        typecheckCmd: project.typecheckCmd,
        buildCmd: project.buildCmd,
        autoFix: "autoFix" in project ? Boolean(project.autoFix) : true,
        updatedAt: new Date(),
      },
    });
  }
}

export async function reportOpsIncident(input: {
  projectId: string;
  fingerprint: string;
  kind: "SYSTEM" | "VENDOR_BALANCE" | "USER" | "VENDOR_TRANSIENT" | "UNKNOWN";
  title: string;
  summary: string;
  failCode: string;
  affectedUsers: number;
}) {
  await ensureDefaultOpsProjects();
  return upsertIncident(input);
}

async function upsertIncident(input: {
  projectId: string;
  fingerprint: string;
  kind: "SYSTEM" | "VENDOR_BALANCE" | "USER" | "VENDOR_TRANSIENT" | "UNKNOWN";
  title: string;
  summary: string;
  failCode: string;
  affectedUsers: number;
}) {
  const existing = await prisma.opsIncident.findFirst({
    where: {
      projectId: input.projectId,
      fingerprint: input.fingerprint,
      status: { in: [...OPEN_STATUSES] },
    },
  });
  if (existing) {
    return prisma.opsIncident.update({
      where: { id: existing.id },
      data: {
        occurrenceCount: { increment: 1 },
        affectedUsers: Math.max(existing.affectedUsers, input.affectedUsers),
        summary: input.summary,
      },
    });
  }
  const created = await prisma.opsIncident.create({
    data: {
      projectId: input.projectId,
      fingerprint: input.fingerprint,
      kind: input.kind,
      title: input.title,
      summary: input.summary,
      failCode: input.failCode,
      affectedUsers: input.affectedUsers,
    },
  });
  await appendOpsLog({
    incidentId: created.id,
    actor: "system",
    action: "incident.open",
    summary: `开工单 ${created.title}`,
    detail: created.summary,
  });
  if (input.kind === "SYSTEM" || input.kind === "VENDOR_BALANCE") {
    await notifyOpsWecom(
      `【运维台】${input.kind === "VENDOR_BALANCE" ? "厂商余额" : "系统故障"}：${input.title}\n${input.summary}`,
      created.fingerprint,
    );
  }
  return created;
}

export async function runOpsDetect(opts?: { hours?: number }) {
  await ensureDefaultOpsProjects();
  const hours = opts?.hours ?? 2;
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const projects = await prisma.opsProject.findMany({ where: { enabled: true } });
  const projectByCwd = new Map(projects.map((p) => [p.id, p]));

  const failedLogs = await prisma.gatewayRequestLog.findMany({
    where: { status: "FAILED", submittedAt: { gte: since } },
    select: {
      id: true,
      failCode: true,
      failMessage: true,
      userFacingBucket: true,
      providerKind: true,
      model: true,
      clientSource: true,
      actorBookUserId: true,
      userId: true,
    },
    take: 500,
    orderBy: { submittedAt: "desc" },
  });

  const grouped = new Map<string, typeof failedLogs>();
  for (const log of failedLogs) {
    const projectId = mapClientSourceToProject(String(log.clientSource ?? ""));
    if (!projectByCwd.has(projectId) && projectId !== "book-mall") continue;
    const kind = classifyOpsFailure({
      failCode: log.failCode,
      failMessage: log.failMessage,
      userFacingBucket: log.userFacingBucket,
      providerKind: log.providerKind,
      model: log.model,
      source: "gateway",
    });
    if (kind === "USER") continue;
    const fp = fingerprintOf({
      projectId,
      source: "gateway",
      failCode: log.failCode,
      message: log.failMessage,
    });
    const list = grouped.get(fp) ?? [];
    list.push(log);
    grouped.set(fp, list);
  }

  let opened = 0;
  for (const [fp, logs] of grouped) {
    const first = logs[0]!;
    const projectId = mapClientSourceToProject(String(first.clientSource ?? ""));
    const kind = classifyOpsFailure({
      failCode: first.failCode,
      failMessage: first.failMessage,
      userFacingBucket: first.userFacingBucket,
      providerKind: first.providerKind,
      model: first.model,
      source: "gateway",
    });
    const users = new Set(logs.map((l) => l.actorBookUserId || l.userId).filter(Boolean));
    if (kind === "SYSTEM" && logs.length < 2 && users.size < 2) continue;
    if (kind === "UNKNOWN" && logs.length < 3) continue;
    if (kind === "VENDOR_TRANSIENT" && logs.length < 5) continue;
    await upsertIncident({
      projectId: projectByCwd.has(projectId) ? projectId : "book-mall",
      fingerprint: fp,
      kind,
      title: `${projectId} · ${first.failCode || kind}`,
      summary: (first.failMessage || "生成失败").slice(0, 1500),
      failCode: first.failCode ?? "",
      affectedUsers: users.size,
    });
    opened += 1;
  }

  const errors = await prisma.platformErrorLog.findMany({
    where: { createdAt: { gte: since }, resolvedAt: null },
    take: 200,
    orderBy: { createdAt: "desc" },
  });
  for (const err of errors) {
    const projectId = "book-mall";
    const fp = fingerprintOf({
      projectId,
      source: "platform-error",
      failCode: err.code,
      message: err.message,
    });
    await upsertIncident({
      projectId,
      fingerprint: fp,
      kind: "SYSTEM",
      title: `平台错误 · ${err.code || err.source}`,
      summary: err.message.slice(0, 1500),
      failCode: err.code ?? "",
      affectedUsers: err.occurrenceCount,
    });
    opened += 1;
  }

  const balances = await fetchPlatformVendorBalances();
  for (const row of balances.vendors ?? []) {
    if (row.status === "pending") continue;
    const low = typeof row.amount === "number" && row.amount <= 0;
    if (!low && row.status !== "error") continue;
    if (row.status === "error") continue;
    await upsertIncident({
      projectId: "book-mall",
      fingerprint: `book-mall|balance|${row.vendor}`,
      kind: "VENDOR_BALANCE",
      title: `${row.label} 余额不足`,
      summary: `${row.label} 当前 ${row.display}。请到厂商控制台充值。`,
      failCode: "VENDOR_BALANCE",
      affectedUsers: 0,
    });
    opened += 1;
  }

  await appendOpsLog({
    actor: "system",
    action: "detect.run",
    summary: `探测完成，处理 ${opened} 条指纹`,
  });

  return { opened, failedLogs: failedLogs.length, errors: errors.length, balances };
}

function mapClientSourceToProject(source: string): string {
  const s = source.toUpperCase();
  if (s.includes("CANVAS")) return "canvas-web";
  if (s.includes("STORY")) return "story-web";
  if (s.includes("TOOL")) return "tool-web";
  if (s.includes("ECOM")) return "e-commerce-toolkit";
  if (s.includes("QUICK") || s.includes("REPLICA")) return "quick-replica-web";
  if (s.includes("VOICE")) return "voice_web";
  return "book-mall";
}

export async function getOpsDashboard() {
  await ensureDefaultOpsProjects();
  const [projects, incidents, logs, heartbeat, balances] = await Promise.all([
    prisma.opsProject.findMany({ orderBy: { id: "asc" } }),
    prisma.opsIncident.findMany({
      where: { status: { in: [...OPEN_STATUSES] } },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { project: true },
    }),
    prisma.opsActionLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.opsHeartbeat.findUnique({ where: { id: "local" } }),
    fetchPlatformVendorBalances(),
  ]);
  const online =
    heartbeat != null && Date.now() - heartbeat.lastSeenAt.getTime() < 90_000;
  return { projects, incidents, logs, heartbeat, online, balances };
}
