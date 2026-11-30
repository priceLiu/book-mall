"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Paintbrush, RefreshCw } from "lucide-react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import { ImageEditorTaskProgressBar } from "@/components/image-editor/image-editor-task-progress-bar";
import {
  ImageLayerEditPanel,
  type ImageLayerEditEntryView,
} from "@/components/image-layer/image-layer-edit-panel";
import { EcomButtonPrimary } from "@/components/ui/ecom-button";
import { isEcomUnauthorizedError } from "@/lib/ecom-auth";
import { messageFromImageProcessingError } from "@/lib/ecom-image-processing-client-error";
import { submitImageProcessingEdit } from "@/lib/ecom-image-processing-api";
import {
  createImageLayerProject,
  decomposeImageLayers,
  editImageLayer,
  uploadImageLayerSource,
} from "@/lib/ecom-image-layer-api";
import type { ImageEditorLayerSession } from "@/lib/image-editor-persist";
import type { ImageLayerStack, ImageLayerStackItem } from "@/lib/image-layer-types";
import { useImageEditorSimulatedProgress } from "@/lib/use-image-editor-simulated-progress";
import { cn } from "@/lib/utils";

const LAYER_MODEL = "doubao-seedream-5-5";

type PanelMode = "layers" | "retouch";

type Props = {
  imageUrl: string;
  initialSession?: ImageEditorLayerSession | null;
  onSessionChange?: (session: ImageEditorLayerSession) => void;
  onExit: () => void;
  onApply: (url: string) => void;
};

function findLayer(stack: ImageLayerStack, id: string): ImageLayerStackItem | undefined {
  if (stack.background.id === id) return stack.background;
  return stack.layers.find((layer) => layer.id === id);
}

async function ensureRemoteImageUrl(url: string, projectId: string): Promise<string> {
  if (/^https?:\/\//i.test(url)) return url;
  const res = await fetch(url);
  if (!res.ok) throw new Error("读取当前图片失败");
  const blob = await res.blob();
  const file = new File([blob], "editor-layer.png", {
    type: blob.type || "image/png",
  });
  const uploaded = await uploadImageLayerSource(file, {
    projectId,
    firstOrigin: "ecom",
  });
  return uploaded.ossUrl;
}

export function ImageEditorLayerWorkspace({
  imageUrl,
  initialSession,
  onSessionChange,
  onExit,
  onApply,
}: Props) {
  const { alert, toast } = useDialogs();
  const [mode, setMode] = useState<PanelMode>(initialSession?.mode ?? "layers");
  const [stack, setStack] = useState<ImageLayerStack | null>(initialSession?.stack ?? null);
  const [editEntries, setEditEntries] = useState(initialSession?.editEntries ?? []);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    initialSession?.selectedLayerId ?? null,
  );
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [busyKind, setBusyKind] = useState<"decompose" | "edit" | "retouch" | null>(null);
  const [retouchPrompt, setRetouchPrompt] = useState(initialSession?.retouchPrompt ?? "");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(initialSession?.projectId ?? null);
  const imageUrlRef = useRef(imageUrl);
  imageUrlRef.current = imageUrl;
  const onSessionChangeRef = useRef(onSessionChange);
  onSessionChangeRef.current = onSessionChange;
  const { progress, markComplete } = useImageEditorSimulatedProgress(busyKind !== null);

  const editEntryViews = useMemo((): ImageLayerEditEntryView[] => {
    if (!stack) return [];
    const promptById = new Map(editEntries.map((entry) => [entry.layerId, entry.prompt]));
    return [stack.background, ...stack.layers].map((layer) => ({
      layer,
      prompt: promptById.get(layer.id) ?? "",
    }));
  }, [editEntries, stack]);

  const editSubmitCount = useMemo(
    () =>
      editEntryViews.filter(
        (view) => !view.layer.isBackground && view.prompt.trim().length > 0,
      ).length,
    [editEntryViews],
  );

  const fail = useCallback(
    async (title: string, error: unknown) => {
      if (isEcomUnauthorizedError(error)) {
        await alert({
          title: "需要登录",
          message: "请从主站重新进入电商工具箱后再试。",
          variant: "error",
        });
        return;
      }
      const message = messageFromImageProcessingError(error);
      setErrorText(message);
      await alert({ title, message, variant: "error" });
    },
    [alert],
  );

  const runDecompose = useCallback(
    async (source: string) => {
      setBusyKind("decompose");
      setErrorText(null);
      setStack(null);
      setEditEntries([]);
      setSelectedLayerId(null);
      try {
        let nextProjectId = projectId;
        if (!nextProjectId) {
          const project = await createImageLayerProject({ title: "图片编辑 · 分层" });
          nextProjectId = project.id;
          setProjectId(nextProjectId);
        }
        const remoteUrl = await ensureRemoteImageUrl(source, nextProjectId);
        const result = await decomposeImageLayers({
          sourceImageUrl: remoteUrl,
          projectId: nextProjectId,
          modelKey: LAYER_MODEL,
        });
        markComplete();
        setStack(result);
        setMode("layers");
        await toast({
          variant: "success",
          title: "图层分离完成",
          message: "图层结果显示在左侧，可填写描述后改层，或切换到重绘。",
        });
      } catch (error) {
        await fail("图层分离失败", error);
      } finally {
        setBusyKind(null);
      }
    },
    [fail, markComplete, projectId, toast],
  );

  useEffect(() => {
    onSessionChangeRef.current?.({
      stack,
      editEntries,
      selectedLayerId,
      mode,
      retouchPrompt,
      projectId,
    });
  }, [editEntries, mode, projectId, retouchPrompt, selectedLayerId, stack]);

  const handleSelectLayer = useCallback((id: string | null) => {
    setSelectedLayerId(id);
    if (!id) return;
    setEditEntries((prev) => {
      if (prev.some((entry) => entry.layerId === id)) return prev;
      return [...prev, { layerId: id, prompt: "" }];
    });
  }, []);

  const handlePromptChange = useCallback((layerId: string, value: string) => {
    setEditEntries((prev) => {
      if (prev.some((entry) => entry.layerId === layerId)) {
        return prev.map((entry) =>
          entry.layerId === layerId ? { ...entry, prompt: value } : entry,
        );
      }
      return [...prev, { layerId, prompt: value }];
    });
  }, []);

  const handleRemoveEntry = useCallback((layerId: string) => {
    setEditEntries((prev) => prev.filter((entry) => entry.layerId !== layerId));
    setSelectedLayerId((prev) => (prev === layerId ? null : prev));
  }, []);

  const applyFlat = useCallback(
    async (url: string, title: string, message: string) => {
      markComplete();
      onApply(url);
      setStack(null);
      setEditEntries([]);
      setSelectedLayerId(null);
      await toast({ variant: "success", title, message });
    },
    [markComplete, onApply, toast],
  );

  const runEditAll = useCallback(async () => {
    if (!stack || !projectId) return;
    const jobs = editEntries.flatMap((entry) => {
      const prompt = entry.prompt.trim();
      if (!prompt) return [];
      const layer = findLayer(stack, entry.layerId);
      const bbox = layer?.bbox?.normalized;
      if (!layer || layer.isBackground || !bbox) return [];
      return [{ bbox, prompt, layerId: layer.id, zIndex: layer.zIndex }];
    });
    if (jobs.length === 0) {
      await alert({
        title: "请先填写修改描述",
        message: "在至少一个图层卡片中输入描述后再提交。",
      });
      return;
    }
    const missingBbox = editEntries.some((entry) => {
      if (!entry.prompt.trim()) return false;
      const layer = findLayer(stack, entry.layerId);
      return Boolean(layer && !layer.isBackground && !layer.bbox?.normalized);
    });
    if (missingBbox) {
      await alert({
        title: "无法改层",
        message: "部分图层缺少区域坐标，请重新分层后再试。",
        variant: "error",
      });
      return;
    }
    jobs.sort((a, b) => a.zIndex - b.zIndex);
    const compositeImageUrl = stack.sourceImageUrl ?? stack.background.url;
    if (!compositeImageUrl) return;
    setBusyKind("edit");
    setEditingLayerId(jobs[0]?.layerId ?? null);
    try {
      const result = await editImageLayer({
        compositeImageUrl,
        edits: jobs.map((job) => ({ bbox: job.bbox, prompt: job.prompt })),
        projectId,
        modelKey: LAYER_MODEL,
      });
      await applyFlat(
        result.imageUrl,
        "图层修改完成",
        "已写回中间画布。需要再次分层可点「重新分层」。",
      );
    } catch (error) {
      await fail("改层失败", error);
    } finally {
      setBusyKind(null);
      setEditingLayerId(null);
    }
  }, [alert, applyFlat, editEntries, fail, projectId, stack]);

  const runRetouch = useCallback(async () => {
    const source = imageUrlRef.current.trim();
    const prompt = retouchPrompt.trim();
    if (!source) return;
    if (!prompt) {
      await alert({ title: "请填写描述", message: "说明当前图需要改成什么。" });
      return;
    }
    setBusyKind("retouch");
    try {
      let nextProjectId = projectId;
      if (!nextProjectId) {
        const project = await createImageLayerProject({ title: "图片编辑 · 分层" });
        nextProjectId = project.id;
        setProjectId(nextProjectId);
      }
      const remoteUrl = await ensureRemoteImageUrl(source, nextProjectId);
      const res = await submitImageProcessingEdit({
        mode: "retouch",
        model: LAYER_MODEL,
        prompt,
        sourceImageDataUrl: remoteUrl,
      });
      const editedUrl = res.imageUrls[0];
      if (!editedUrl) throw new Error("未获得重绘结果");
      await applyFlat(editedUrl, "重绘完成", "已写回中间画布。");
    } catch (error) {
      await fail("重绘失败", error);
    } finally {
      setBusyKind(null);
    }
  }, [alert, applyFlat, fail, projectId, retouchPrompt]);

  const busy = busyKind !== null;
  const busyLabel =
    busyKind === "decompose"
      ? "AI 图层分离中"
      : busyKind === "edit"
        ? "AI 修改图层"
        : busyKind === "retouch"
          ? "局部重绘中"
          : "";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-[var(--ie-border-soft)] bg-[var(--ie-cream)] shadow-sm">
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--ie-border-soft)] px-3 py-2.5">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-0.5 text-[13px] text-[var(--ie-muted)] hover:text-[var(--ie-ink)]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          返回
        </button>
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--ie-ink)]">
          图片分层
        </h2>
        {stack ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runDecompose(imageUrlRef.current)}
            className="inline-flex items-center gap-1 text-[12px] text-[var(--ie-muted)] hover:text-[var(--ie-ink)] disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            重新分层
          </button>
        ) : null}
      </div>

      {busy ? <ImageEditorTaskProgressBar label={busyLabel} progress={progress} /> : null}

      <div className="flex shrink-0 gap-1 px-3 pt-3">
        {(
          [
            ["layers", "图层结果"],
            ["retouch", "重绘"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            disabled={busy}
            onClick={() => setMode(id)}
            className={cn(
              "rounded-full px-3 py-1 text-[12px] font-medium",
              mode === id
                ? "bg-[#1d1d1f] text-white"
                : "bg-white text-[var(--ie-ink)] ring-1 ring-[var(--ie-border-soft)]",
              busy && "opacity-50",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "layers" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <ImageLayerEditPanel
              entries={editEntryViews}
              selectedLayerId={selectedLayerId}
              busy={busy}
              editingLayerId={editingLayerId}
              busyTitle={busyLabel || undefined}
              busyDetail="Seedream 5.5"
              onSelectLayer={(id) => handleSelectLayer(id)}
              onPromptChange={handlePromptChange}
              onSubmitAll={() => void runEditAll()}
              onRemove={handleRemoveEntry}
              submitCount={editSubmitCount}
              seedreamModelKey={LAYER_MODEL}
              seedreamModelLabel="Seedream 5.5"
              hideHeader
              showCredits={false}
            />
          </div>
          {!stack && !busy ? (
            <div className="shrink-0 space-y-2 border-t border-[var(--ie-border-soft)] px-3 py-3">
              {errorText ? (
                <p className="text-[12px] leading-snug text-[var(--ie-muted)]">{errorText}</p>
              ) : (
                <p className="text-[12px] leading-snug text-[var(--ie-muted)]">
                  点击「开始分层」后，图层卡片会显示在这里。悬停缩略图可放大查看。
                </p>
              )}
              <EcomButtonPrimary
                type="button"
                className="w-full"
                onClick={() => void runDecompose(imageUrlRef.current)}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                开始分层
              </EcomButtonPrimary>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col px-3 py-3">
          <label className="block text-[12px] font-medium text-[var(--ie-ink)]">
            替换描述
            <textarea
              value={retouchPrompt}
              disabled={busy}
              rows={4}
              placeholder="说明当前图需要改成什么，未提及的内容保持不变"
              onChange={(event) => setRetouchPrompt(event.target.value)}
              className="mt-1 w-full resize-none rounded-lg border border-[var(--ie-border-soft)] bg-white px-3 py-2 text-sm text-[var(--ie-ink)] outline-none focus:border-[#1d1d1f]"
            />
          </label>
          <p className="mt-2 text-[12px] leading-snug text-[var(--ie-muted)]">
            按当前中间画布重绘，结果写回画布。
          </p>
          <div className="mt-auto pt-3">
            <EcomButtonPrimary
              type="button"
              className="w-full"
              disabled={busy || !retouchPrompt.trim()}
              onClick={() => void runRetouch()}
            >
              <Paintbrush className="mr-1.5 h-4 w-4" />
              开始重绘
            </EcomButtonPrimary>
          </div>
        </div>
      )}
    </div>
  );
}
