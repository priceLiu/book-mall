"use client";

import { useCallback, useEffect, useState } from "react";

type Dashboard = {
  online: boolean;
  heartbeat: { hostname: string; lastSeenAt: string; busy: boolean } | null;
  incidents: Array<{
    id: string;
    title: string;
    kind: string;
    status: string;
    occurrenceCount: number;
    project: { name: string };
  }>;
  balances: { vendors: Array<{ vendor: string; label: string; status: string; display: string }> };
  logs: Array<{ id: string; createdAt: string; action: string; summary: string; agentId: string; detail?: string }>;
};

export function OpsConsoleAdminClient() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/ops/dashboard");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "加载失败");
      return;
    }
    setError("");
    setData(json);
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => clearInterval(timer);
  }, [load]);

  async function detect() {
    setBusy(true);
    try {
      await fetch("/api/admin/ops/detect", { method: "POST" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">正在加载运维台看板…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-sm ${data.online ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
          本机运维台 {data.online ? "在线" : "离线"}
        </span>
        {data.heartbeat ? (
          <span className="text-sm text-muted-foreground">
            {data.heartbeat.hostname} · {new Date(data.heartbeat.lastSeenAt).toLocaleString()}
            {data.heartbeat.busy ? " · 修复中" : ""}
          </span>
        ) : null}
        <button
          type="button"
          className="rounded-md border px-3 py-1 text-sm"
          onClick={() => void detect()}
          disabled={busy}
        >
          {busy ? "探测中…" : "立即探测"}
        </button>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold">未关闭工单</h2>
        {data.incidents.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无未关闭工单</p>
        ) : (
          <ul className="space-y-2">
            {data.incidents.map((item) => (
              <li key={item.id} className="rounded-md border p-3 text-sm">
                <div className="font-medium">{item.title}</div>
                <div className="text-muted-foreground">
                  {item.project.name} · {item.kind} · {item.status} · {item.occurrenceCount} 次
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">厂商余额</h2>
        <ul className="grid gap-2 md:grid-cols-2">
          {data.balances.vendors.map((row) => (
            <li key={row.vendor} className="rounded-md border p-3 text-sm">
              {row.label} · {row.status === "pending" ? "待接入" : row.display}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">最近动作</h2>
        <ul className="space-y-1 text-sm">
          {data.logs.slice(0, 20).map((log) => (
            <li key={log.id}>
              {new Date(log.createdAt).toLocaleString()} · {log.action} · {log.summary}
              {log.agentId ? ` · ${log.agentId}` : ""}
              {log.detail ? <pre className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{log.detail}</pre> : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
