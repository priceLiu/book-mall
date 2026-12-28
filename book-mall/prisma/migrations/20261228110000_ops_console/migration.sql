-- 运维台 · 项目 / 工单 / 动作日志 / 心跳

CREATE TYPE "OpsIncidentKind" AS ENUM ('SYSTEM', 'VENDOR_BALANCE', 'USER', 'VENDOR_TRANSIENT', 'UNKNOWN');
CREATE TYPE "OpsIncidentStatus" AS ENUM ('OPEN', 'DIAGNOSING', 'FIXING', 'TESTING', 'FIX_READY', 'DEPLOYING', 'RESOLVED', 'IGNORED', 'FAILED');

CREATE TABLE IF NOT EXISTS "OpsProject" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "repoPath" TEXT NOT NULL DEFAULT '',
  "cwd" TEXT NOT NULL DEFAULT '',
  "healthUrl" TEXT NOT NULL DEFAULT '',
  "cloudbaseService" TEXT NOT NULL DEFAULT '',
  "typecheckCmd" TEXT NOT NULL DEFAULT '',
  "buildCmd" TEXT NOT NULL DEFAULT '',
  "autoFix" BOOLEAN NOT NULL DEFAULT true,
  "autoDeploy" BOOLEAN NOT NULL DEFAULT false,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "repairAgentId" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OpsProject_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OpsIncident" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "kind" "OpsIncidentKind" NOT NULL,
  "status" "OpsIncidentStatus" NOT NULL DEFAULT 'OPEN',
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "failCode" TEXT NOT NULL DEFAULT '',
  "occurrenceCount" INTEGER NOT NULL DEFAULT 1,
  "affectedUsers" INTEGER NOT NULL DEFAULT 0,
  "agentId" TEXT NOT NULL DEFAULT '',
  "branchName" TEXT NOT NULL DEFAULT '',
  "lastError" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "OpsIncident_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OpsActionLog" (
  "id" TEXT NOT NULL,
  "incidentId" TEXT,
  "actor" TEXT NOT NULL,
  "agentId" TEXT NOT NULL DEFAULT '',
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "detail" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OpsActionLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OpsHeartbeat" (
  "id" TEXT NOT NULL DEFAULT 'local',
  "hostname" TEXT NOT NULL DEFAULT '',
  "version" TEXT NOT NULL DEFAULT '',
  "busy" BOOLEAN NOT NULL DEFAULT false,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OpsHeartbeat_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "OpsIncident_projectId_fingerprint_status_idx" ON "OpsIncident"("projectId", "fingerprint", "status");
CREATE INDEX IF NOT EXISTS "OpsIncident_status_updatedAt_idx" ON "OpsIncident"("status", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "OpsIncident_kind_updatedAt_idx" ON "OpsIncident"("kind", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "OpsIncident_fingerprint_idx" ON "OpsIncident"("fingerprint");
CREATE INDEX IF NOT EXISTS "OpsActionLog_createdAt_idx" ON "OpsActionLog"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "OpsActionLog_incidentId_createdAt_idx" ON "OpsActionLog"("incidentId", "createdAt" DESC);

ALTER TABLE "OpsIncident" DROP CONSTRAINT IF EXISTS "OpsIncident_projectId_fkey";
ALTER TABLE "OpsIncident" ADD CONSTRAINT "OpsIncident_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "OpsProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OpsActionLog" DROP CONSTRAINT IF EXISTS "OpsActionLog_incidentId_fkey";
ALTER TABLE "OpsActionLog" ADD CONSTRAINT "OpsActionLog_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "OpsIncident"("id") ON DELETE SET NULL ON UPDATE CASCADE;
