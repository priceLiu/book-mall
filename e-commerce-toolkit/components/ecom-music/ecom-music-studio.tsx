"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import { StoryboardModelPickerDialog } from "@/components/storyboard/storyboard-model-picker-dialog";
import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";
import {
  createEcomMusicProject,
  deleteEcomMusicProject,
  generateEcomMusic,
  getEcomMusicProject,
  listEcomMusicProjects,
  loadEcomMusicModels,
  saveEcomMusicWorkspace,
  uploadEcomMusicAudio,
  type EcomMusicProject,
  type EcomMusicWorkspace,
} from "@/lib/ecom-music-api";
import type { StoryboardGatewayModel } from "@/lib/storyboard-types";

const MUSIC_VERSIONS = ["V6", "V6_MINI", "V6_WILD", "V6_1", "V6_1_WILD"] as const;

function needsSourceAudio(modelKey: string): boolean {
  return !modelKey.endsWith("/generate");
}

export function EcomMusicStudio() {
  const { alert, toast, doubleConfirm } = useDialogs();
  const [projects, setProjects] = useState<EcomMusicProject[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<EcomMusicWorkspace | null>(null);
  const [models, setModels] = useState<StoryboardGatewayModel[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [modelConfirmed, setModelConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const refreshList = useCallback(async () => {
    const items = await listEcomMusicProjects();
    setProjects(items);
  }, []);

  const openProject = useCallback(async (id: string) => {
    const project = await getEcomMusicProject(id);
    setProjectId(project.id);
    setWorkspace(project.workspace);
    setModelConfirmed(Boolean(project.workspace.modelKey));
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const [{ musicModels }, items] = await Promise.all([
          loadEcomMusicModels(),
          listEcomMusicProjects(),
        ]);
        setModels(musicModels);
        setProjects(items);
        if (items[0]?.id) await openProject(items[0].id);
      } catch (e) {
        await alert({
          title: "加载失败",
          message: e instanceof Error ? e.message : "请稍后重试",
          variant: "error",
        });
      }
    })();
  }, [alert, openProject]);

  const selectedModel = useMemo(
    () => models.find((m) => m.modelKey === workspace?.modelKey) ?? null,
    [models, workspace?.modelKey],
  );

  async function ensureProject(): Promise<string> {
    if (projectId) return projectId;
    const created = await createEcomMusicProject();
    setProjectId(created.id);
    setWorkspace(created.workspace ?? {
      prompt: "",
      modelKey: "ai-music-api/generate",
      params: { model: "V6" },
      history: [],
    });
    await refreshList();
    return created.id;
  }

  async function persist(patch: Partial<EcomMusicWorkspace>) {
    const id = await ensureProject();
    const next = await saveEcomMusicWorkspace(id, patch);
    setWorkspace(next);
  }

  async function onCreate() {
    const created = await createEcomMusicProject();
    await refreshList();
    await openProject(created.id);
  }

  async function onDelete(id: string) {
    const ok = await doubleConfirm({
      title: "删除音乐项目",
      message: "将从电商音乐列表删除本条，并清除工作区快照。",
      secondTitle: "确认不可恢复",
      secondMessage: "删除后不可恢复。若结果已写入云端存储（OSS），对应文件可能一并清理。",
      confirmLabel: "删除",
    });
    if (!ok) return;
    await deleteEcomMusicProject(id);
    if (projectId === id) {
      setProjectId(null);
      setWorkspace(null);
    }
    await refreshList();
  }

  async function onUpload(file: File, via: "picker" | "paste") {
    const id = await ensureProject();
    const firstOrigin = via === "paste" ? "user-paste" : "user-upload";
    const result = await uploadEcomMusicAudio(id, file, firstOrigin);
    setWorkspace(result.workspace);
    toast({ title: "已上传参考音频" });
  }

  async function onGenerate() {
    if (!workspace) return;
    if (!workspace.modelKey || !modelConfirmed) {
      setPickerOpen(true);
      return;
    }
    setBusy(true);
    try {
      const id = await ensureProject();
      await persist({
        prompt: workspace.prompt,
        modelKey: workspace.modelKey,
        params: workspace.params,
      });
      const result = await generateEcomMusic(id, {
        modelKey: workspace.modelKey,
        prompt: workspace.prompt,
        params: workspace.params,
      });
      setWorkspace(result.workspace);
      await refreshList();
      toast({ title: "音乐已生成" });
    } catch (e) {
      await alert({
        title: "生成失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--ecom-ink)]">电商音乐</h1>
          <p className="text-sm text-[var(--ecom-muted)]">
            生成、延续、翻唱、混音、分轨。结果写入历史，可重开继续编辑。
          </p>
        </div>
        <EcomButtonSecondary type="button" onClick={() => void onCreate()}>
          新建项目
        </EcomButtonSecondary>
      </header>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-[var(--ecom-divider)] bg-white p-3">
          <p className="mb-2 text-xs font-medium text-[var(--ecom-subtle)]">历史项目</p>
          <div className="flex flex-col gap-1">
            {projects.map((p) => (
              <div key={p.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void openProject(p.id)}
                  className={`min-w-0 flex-1 truncate rounded-lg px-2 py-1.5 text-left text-sm ${
                    p.id === projectId
                      ? "bg-[var(--ecom-content-selected-bg)] text-[var(--ecom-primary)]"
                      : "hover:bg-[var(--ecom-cream-muted)]"
                  }`}
                >
                  {p.title || "未命名音乐"}
                </button>
                <button
                  type="button"
                  className="px-2 text-xs text-[var(--ecom-muted)]"
                  onClick={() => void onDelete(p.id)}
                >
                  删除
                </button>
              </div>
            ))}
            {projects.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[#86868b]">暂无项目</p>
            ) : null}
          </div>
        </aside>

        <section className="rounded-xl border border-[var(--ecom-divider)] bg-white p-5">
          {!workspace ? (
            <p className="py-16 text-center text-sm text-[#86868b]">新建或打开一个项目开始</p>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <EcomButtonSecondary type="button" onClick={() => setPickerOpen(true)}>
                  {selectedModel?.displayName || workspace.modelKey || "选择音乐模型"}
                </EcomButtonSecondary>
                <label className="text-sm text-[var(--ecom-muted)]">
                  版本
                  <select
                    className="ml-2 rounded-lg border border-[var(--ecom-border-soft)] px-2 py-1"
                    value={String(workspace.params.model ?? "V6")}
                    onChange={(e) =>
                      setWorkspace({
                        ...workspace,
                        params: { ...workspace.params, model: e.target.value },
                      })
                    }
                  >
                    {MUSIC_VERSIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div>
                <div className="mb-1 text-sm font-medium text-[var(--ecom-ink)]">提示词</div>
                <textarea
                  value={workspace.prompt}
                  onChange={(e) =>
                    setWorkspace({ ...workspace, prompt: e.target.value })
                  }
                  rows={5}
                  className="w-full rounded-xl border border-[var(--ecom-border-soft)] px-3 py-2 text-sm"
                  placeholder="描述曲风、情绪、歌词或编辑要求"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-sm font-medium text-[var(--ecom-ink)]">标题</div>
                  <input
                    className="w-full rounded-xl border border-[var(--ecom-border-soft)] px-3 py-2 text-sm"
                    value={String(workspace.params.title ?? "")}
                    onChange={(e) =>
                      setWorkspace({
                        ...workspace,
                        params: { ...workspace.params, title: e.target.value },
                      })
                    }
                    placeholder="曲目标题"
                  />
                </div>
                <div>
                  <div className="mb-1 text-sm font-medium text-[var(--ecom-ink)]">风格</div>
                  <input
                    className="w-full rounded-xl border border-[var(--ecom-border-soft)] px-3 py-2 text-sm"
                    value={String(workspace.params.style ?? "")}
                    onChange={(e) =>
                      setWorkspace({
                        ...workspace,
                        params: { ...workspace.params, style: e.target.value },
                      })
                    }
                    placeholder="如 city pop / jazz"
                  />
                </div>
              </div>

              {needsSourceAudio(workspace.modelKey) ||
              workspace.modelKey.endsWith("/separate-vocals") ? (
                <div>
                  <div className="mb-1 text-sm font-medium text-[var(--ecom-ink)]">参考音频</div>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUpload(file, "picker");
                    }}
                  />
                  {workspace.sourceAudioUrl ? (
                    <audio className="mt-2 w-full" controls src={workspace.sourceAudioUrl} />
                  ) : (
                    <p className="mt-1 text-xs text-[#86868b]">待上传</p>
                  )}
                  {workspace.modelKey.endsWith("/mashup") ? (
                    <div className="mt-3">
                      <div className="mb-1 text-sm font-medium text-[var(--ecom-ink)]">
                        第二段音频
                      </div>
                      {workspace.secondAudioUrl ? (
                        <audio className="w-full" controls src={workspace.secondAudioUrl} />
                      ) : (
                        <p className="text-xs text-[#86868b]">再上传一段用于混音</p>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <EcomButtonPrimary
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!workspace.modelKey || !modelConfirmed) {
                    setPickerOpen(true);
                    return;
                  }
                  void onGenerate();
                }}
              >
                {busy ? "生成中…" : "选择模型并生成"}
              </EcomButtonPrimary>

              {workspace.resultAudioUrl ? (
                <div>
                  <div className="mb-1 text-sm font-medium">当前结果</div>
                  <audio className="w-full" controls src={workspace.resultAudioUrl} />
                </div>
              ) : null}

              {workspace.history.length > 0 ? (
                <div>
                  <div className="mb-2 text-sm font-medium">生成历史</div>
                  <ul className="space-y-2">
                    {workspace.history.map((h) => (
                      <li key={h.id} className="rounded-lg border border-[var(--ecom-divider)] p-2">
                        <p className="truncate text-xs text-[var(--ecom-muted)]">
                          {h.modelKey} · {h.prompt || "无提示词"}
                        </p>
                        <audio className="mt-1 w-full" controls src={h.ossUrl} />
                        <button
                          type="button"
                          className="mt-1 text-xs text-[var(--ecom-primary)]"
                          onClick={() =>
                            setWorkspace({
                              ...workspace,
                              resultAudioUrl: h.ossUrl,
                              prompt: h.prompt,
                              modelKey: h.modelKey,
                            })
                          }
                        >
                          恢复到工作区
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>

      <StoryboardModelPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        mode="music"
        models={models}
        value={workspace?.modelKey ?? "ai-music-api/generate"}
        onChange={(key) => {
          if (!workspace) return;
          setWorkspace({ ...workspace, modelKey: key });
        }}
        onConfirm={(modelKey) => {
          setModelConfirmed(true);
          if (!workspace) {
            setPickerOpen(false);
            return;
          }
          setWorkspace({ ...workspace, modelKey });
          setPickerOpen(false);
        }}
        selectionOnly
      />
    </div>
  );
}
