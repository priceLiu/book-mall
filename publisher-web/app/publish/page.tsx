"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  decodePublishHandoff,
  dispatchPublishToExtension,
  handoffToSyncPayload,
  PUBLISHER_PLATFORMS,
  PLATFORM_LABELS,
  type PublisherPlatform,
} from "@private/publisher-client";

async function pubFetch(path: string, init?: RequestInit) {
  const res = await fetch(`/api/book-mall/${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : `请求失败 (${res.status})`);
  }
  return data;
}

function PublishPageForm() {
  const search = useSearchParams();
  const handoffParam = search.get("handoff");
  const decoded = useMemo(
    () => (handoffParam ? decodePublishHandoff(handoffParam) : null),
    [handoffParam],
  );
  const initial = useMemo(
    () => (decoded ? handoffToSyncPayload(decoded) : null),
    [decoded],
  );

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [platforms, setPlatforms] = useState<PublisherPlatform[]>([
    "xiaohongshu",
    ...PUBLISHER_PLATFORMS.filter((p) => p !== "xiaohongshu"),
  ]);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [handoffNote, setHandoffNote] = useState<string | null>(null);

  useEffect(() => {
    if (!decoded || !initial) {
      if (handoffParam) setHandoffNote("交接参数无效或已损坏，请手动填写内容。");
      return;
    }
    setTitle(initial.title ?? "");
    setContent(initial.content ?? "");
    const from =
      decoded.source === "workbench"
        ? "XXAI 工作台"
        : decoded.source
          ? String(decoded.source)
          : "其他应用";
    const assetNote =
      decoded.assets.length > 0
        ? `已带入素材 ${decoded.assets.length} 项（扩展将 fetch 对应 URL）。`
        : "";
    setHandoffNote(`内容来自：${from}。${assetNote}`);
  }, [decoded, handoffParam, initial]);

  const toggle = (p: PublisherPlatform) => {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  };

  const onPublish = useCallback(async () => {
    setLoading(true);
    setStatus(null);
    try {
      const job = (await pubFetch("sso/tools/publisher/jobs", {
        method: "POST",
        body: JSON.stringify({ platforms }),
      })) as {
        jobId: string;
        jobTicket: string;
        userId: string;
        platforms: PublisherPlatform[];
      };

      const payload =
        decoded != null
          ? { ...handoffToSyncPayload(decoded), title, content }
          : { title, content };

      dispatchPublishToExtension({
        jobTicket: job.jobTicket,
        userId: job.userId,
        platforms: job.platforms,
        payload,
      });
      setStatus(`任务 ${job.jobId} 已派发给扩展，请确认扩展已安装并已登录。`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "发布失败");
    } finally {
      setLoading(false);
    }
  }, [content, decoded, initial, platforms, title]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-xl font-semibold">一键发布</h1>
      {handoffNote ? (
        <p className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-[var(--pub-muted)]">
          {handoffNote}
        </p>
      ) : null}
      <div className="space-y-4 rounded-2xl border bg-white p-6">
        <input
          className="w-full rounded-xl border px-3 py-2 text-sm"
          placeholder="标题（可选）"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="min-h-[160px] w-full rounded-xl border px-3 py-2 text-sm"
          placeholder="正文"
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {PUBLISHER_PLATFORMS.map((p) => (
            <button
              key={p}
              type="button"
              className={`rounded-lg border px-3 py-1 text-sm ${
                platforms.includes(p) ? "border-[var(--pub-primary)] bg-blue-50" : ""
              }`}
              onClick={() => toggle(p)}
            >
              {PLATFORM_LABELS[p]}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={loading || !content.trim() || platforms.length === 0}
          className="rounded-xl bg-[var(--pub-primary)] px-4 py-2 text-sm text-white disabled:opacity-50"
          onClick={() => void onPublish()}
        >
          {loading ? "提交中…" : "派发给扩展发布"}
        </button>
        {status ? <p className="text-sm text-[var(--pub-muted)]">{status}</p> : null}
      </div>
    </main>
  );
}

export default function PublishPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-2xl px-4 py-10 text-sm">加载发布页…</main>}>
      <PublishPageForm />
    </Suspense>
  );
}