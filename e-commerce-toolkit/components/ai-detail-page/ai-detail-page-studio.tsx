"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AiDetailPageConfigSidebar } from "@/components/ai-detail-page/ai-detail-page-config-sidebar";
import {
  DetailPageSuiteContentPanel,
  DetailPageSuiteWorkbenchChrome,
  type DetailPageSuiteSlotImagePreviewPayload,
} from "@/components/detail-page-suite/detail-page-suite-content-panel";
import { DetailPageSuiteSizeChartEditDialog } from "@/components/detail-page-suite/detail-page-suite-size-chart-edit-dialog";
import { DetailPageSuiteSlotLayoutEditBindings } from "@/components/detail-page-suite/detail-page-suite-slot-layout-edit-bindings";
import { DetailPageSuiteSlotPromptEditDialog } from "@/components/detail-page-suite/detail-page-suite-slot-prompt-edit-dialog";
import { useDialogs } from "@/components/dialogs/dialog-provider";
import { EcomWorkspaceLayout } from "@/components/layout/ecom-workspace-layout";
import { EcomImagePreviewDialog } from "@/components/media/ecom-image-preview-dialog";
import { EcomRefUploadCard } from "@/components/media/ecom-ref-upload-card";
import { ProductCreationStudioSkeleton } from "@/components/product-design/product-creation-studio-skeleton";
import { EcomLoginPrompt } from "@/components/auth/ecom-login-prompt";
import { isEcomUnauthorizedError } from "@/lib/ecom-auth";
import {
  addSizeChartDataSlotToModule,
  addSpecChartDataSlotToModule,
  canAddCustomSuiteSlot,
  isDetailPageSuiteSizeChartModuleId,
} from "@/lib/detail-page-suite-add-custom-slot";
import {
  buildDetailPageSuiteSlotPromptEditState,
  patchSuiteModulesSlotPrompt,
  type DetailPageSuiteSlotPromptEditState,
} from "@/lib/detail-page-suite-slot-layout-edit";
import {
  resolveDetailPageSuiteActiveImageIndex,
  resolveDetailPageSuiteSlotHistory,
} from "@/lib/detail-page-suite-slot-images";
import { composeSuiteSlotKey } from "@/lib/detail-page-suite-slot-selection";
import {
  resolveModuleDisplaySlots,
  syncModuleSlotsFromSelection,
  syncSuiteModulesSlots,
} from "@/lib/detail-page-suite-module-slots";
import {
  appendDefaultSizeChartTableToBrief,
  ensureSizeChartBriefTableCount,
  isDetailPageSuiteSizeChartDataLabel,
  partitionDetailPageSuiteImageGenKeys,
  resolveSizeChartTableForSlot,
  resolveSizeChartTableIndexForLabel,
  upsertSizeChartTableInBrief,
} from "@/lib/detail-page-suite-size-chart";
import {
  appendDefaultSpecChartTableToBrief,
  ensureSpecChartBriefTableCount,
  isDetailPageSuiteSpecChartDataLabel,
  isDetailPageSuiteSpecChartModuleId,
  resolveSpecChartTableForSlot,
  resolveSpecChartTableIndexForLabel,
  upsertSpecChartTableInBrief,
} from "@/lib/detail-page-suite-spec-table";
import {
  detailPageSuiteDeselectSlotsAfterImageGen,
  detailPageSuiteProjectSlotHasImage,
  listDetailPageSuitePromptGenTargets,
  resolveDetailPageSuiteImageGenSlotKeysForSubmit,
} from "@/lib/detail-page-suite-prompt-selection";
import {
  detailPageSuiteHasPendingWork,
  listDetailPageSuitePendingImageKeys,
  listDetailPageSuitePendingPromptModuleIds,
  reconcileDetailPageSuitePendingMeta,
} from "@/lib/detail-page-suite-pending";
import { formatEcomImageGenUserMessage } from "@/lib/ecom-image-gen-user-error";
import {
  createAiDetailPageProject,
  deleteAiDetailPageProject,
  fetchAiDetailPageModels,
  generateAiDetailPageImages,
  generateAiDetailPagePrompts,
  getAiDetailPageProject,
  listAiDetailPageSummaries,
  planAndPromptsAiDetailPage,
  updateAiDetailPageProject,
  uploadAiDetailPageRef,
  uploadAiDetailPageSlotPromptRef,
} from "@/lib/ecom-ai-detail-page-api";
import { formatEcomTransportError } from "@/lib/ecom-book-fetch";
import {
  resolveSuiteAplusWorkspaceTitle,
  SUITE_APLUS_MENU_TITLE,
} from "@/lib/modules/registry";
import { resumeOrCreateEcomProject, writeEcomLastProjectId } from "@/lib/ecom-last-project";
import { ensureEcomSessionFresh } from "@/lib/ecom-silent-sso";
import { runEcomNewProjectWithSavePrompt } from "@/lib/ecom-new-project-save-prompt";
import type { DetailPageSuiteProject } from "@/lib/detail-page-suite-types";
import { resolveDetailPageRatioFromProject } from "@/lib/ecom-generation-settings/detail-template";
import type { EcomDetailPageRatio } from "@/lib/detail-page-suite-platform-ratio";
import { pickBoundStoryboardModelKey } from "@/lib/storyboard-model-pick";
import type { StoryboardGatewayModel } from "@/lib/storyboard-types";

const StoryboardModelPickerDialog = dynamic(
  () =>
    import("@/components/storyboard/storyboard-model-picker-dialog").then(
      (m) => m.StoryboardModelPickerDialog,
    ),
  { ssr: false },
);

const STORAGE_KEY = "ecom-ai-detail-page-active-project";
const RETURN_PATH = "/ecom/ai-detail-page";
const DEFAULT_IMAGE_MODEL = "wan2.7-image";

function allPromptTargetKeys(project: DetailPageSuiteProject): Set<string> {
  return new Set(listDetailPageSuitePromptGenTargets(project).map((t) => t.key));
}

export function AiDetailPageStudio() {
  const { alert, confirm, toast } = useDialogs();
  const [project, setProject] = useState<DetailPageSuiteProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadProgressLabel, setUploadProgressLabel] = useState<string | undefined>();
  const [planning, setPlanning] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [activePromptModuleIds, setActivePromptModuleIds] = useState<Set<string>>(new Set());
  const [activeGenSlotKeys, setActiveGenSlotKeys] = useState<Set<string>>(new Set());
  const [promptSelectionKeys, setPromptSelectionKeys] = useState<Set<string>>(new Set());
  const promptSelectionKeysRef = useRef(promptSelectionKeys);
  promptSelectionKeysRef.current = promptSelectionKeys;
  const [imageModels, setImageModels] = useState<StoryboardGatewayModel[]>([]);
  const [chatModels, setChatModels] = useState<StoryboardGatewayModel[]>([]);
  const [imageModelKey, setImageModelKey] = useState(DEFAULT_IMAGE_MODEL);
  const [chatModelKey, setChatModelKey] = useState("");
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [slotImagePreview, setSlotImagePreview] =
    useState<DetailPageSuiteSlotImagePreviewPayload | null>(null);
  const [promptEdit, setPromptEdit] = useState<DetailPageSuiteSlotPromptEditState | null>(null);
  const [promptRewriteBusy, setPromptRewriteBusy] = useState(false);
  const [slotComposeBusy, setSlotComposeBusy] = useState(false);
  const [promptRefUploadBusy, setPromptRefUploadBusy] = useState(false);
  const [tableDataEdit, setTableDataEdit] = useState<{
    kind: "size" | "spec";
    moduleId: string;
    slotKey: string;
    label: string;
  } | null>(null);
  const [tableDataEditSaving, setTableDataEditSaving] = useState(false);
  const [loadGeneration, setLoadGeneration] = useState(0);
  const productFileInputRef = useRef<HTMLInputElement>(null);
  const imageModelsRef = useRef<StoryboardGatewayModel[]>([]);
  const chatModelsRef = useRef<StoryboardGatewayModel[]>([]);
  const imageGenInFlightRef = useRef(false);
  const promptGenInFlightRef = useRef(false);

  const displayRatio = useMemo(
    () =>
      project
        ? resolveDetailPageRatioFromProject(project.brief, project.settings)
        : ("3:4" as EcomDetailPageRatio),
    [project?.brief, project?.settings],
  );

  const imageModelLabel = useMemo(
    () => imageModels.find((m) => m.modelKey === imageModelKey)?.displayName ?? imageModelKey,
    [imageModels, imageModelKey],
  );

  const syncModelKeysFromProject = useCallback((p: DetailPageSuiteProject) => {
    const savedImg = p.settings.imageModelKey?.trim();
    if (savedImg) {
      setImageModelKey(pickBoundStoryboardModelKey(imageModelsRef.current, savedImg));
    }
    const savedChat = p.settings.chatModelKey?.trim();
    if (savedChat) {
      setChatModelKey(pickBoundStoryboardModelKey(chatModelsRef.current, savedChat));
    }
  }, []);

  const syncActiveGenFromProject = useCallback((p: DetailPageSuiteProject) => {
    const next = new Set<string>();
    for (const key of listDetailPageSuitePendingImageKeys(p.meta)) {
      if (!detailPageSuiteProjectSlotHasImage(p, key)) next.add(key);
    }
    setActiveGenSlotKeys(next);
    setActivePromptModuleIds(new Set(listDetailPageSuitePendingPromptModuleIds(p.meta)));
  }, []);

  const applyLoadedProject = useCallback(
    (p: DetailPageSuiteProject) => {
      const meta = reconcileDetailPageSuitePendingMeta(p.suite, p.meta);
      const synced = meta !== p.meta ? { ...p, meta } : p;
      setProject(synced);
      writeEcomLastProjectId(STORAGE_KEY, synced.id);
      if (meta !== p.meta) {
        void updateAiDetailPageProject(synced.id, { meta: synced.meta }).catch(() => {
          /* 展示层已修正 stale pending */
        });
      }
      syncModelKeysFromProject(synced);
      syncActiveGenFromProject(synced);
    },
    [syncActiveGenFromProject, syncModelKeysFromProject],
  );

  const reloadProject = useCallback(async () => {
    if (!project?.id) return;
    const fresh = await getAiDetailPageProject(project.id);
    applyLoadedProject(fresh);
  }, [applyLoadedProject, project?.id]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setNeedLogin(false);
      try {
        await ensureEcomSessionFresh();
        const models = await fetchAiDetailPageModels();
        if (cancelled) return;
        imageModelsRef.current = models.imageModels;
        chatModelsRef.current = models.chatModels;
        setImageModels(models.imageModels);
        setChatModels(models.chatModels);

        const { project: loaded } = await resumeOrCreateEcomProject({
          storageKey: STORAGE_KEY,
          getById: getAiDetailPageProject,
          create: () => createAiDetailPageProject(),
          listRecentIds: async () => {
            const items = await listAiDetailPageSummaries();
            return items.map((i) => i.id);
          },
        });
        if (cancelled) return;
        applyLoadedProject(loaded);
        const imgDefault = pickBoundStoryboardModelKey(
          models.imageModels,
          loaded.settings.imageModelKey?.trim() ||
            models.defaults.image ||
            DEFAULT_IMAGE_MODEL,
        );
        const chatDefault = pickBoundStoryboardModelKey(
          models.chatModels,
          loaded.settings.chatModelKey?.trim() ||
            models.defaults.chat ||
            models.chatModels[0]?.modelKey ||
            "",
        );
        setImageModelKey(imgDefault);
        setChatModelKey(chatDefault);
      } catch (e) {
        if (isEcomUnauthorizedError(e)) {
          setNeedLogin(true);
        } else {
          await alert({
            title: "加载失败",
            message: formatEcomTransportError(e),
            variant: "error",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [alert, applyLoadedProject, loadGeneration]);

  const activeGenCount = activeGenSlotKeys.size;
  useEffect(() => {
    if (!project?.id) return;
    const hasMetaPending = detailPageSuiteHasPendingWork(project.meta);
    if (!hasMetaPending && activeGenCount === 0) return;
    let cancelled = false;
    const refresh = async () => {
      if (cancelled || promptGenInFlightRef.current) return;
      try {
        const fresh = await getAiDetailPageProject(project.id);
        if (!cancelled) applyLoadedProject(fresh);
      } catch {
        /* 轮询失败时保留当前快照 */
      }
    };
    void refresh();
    const id = window.setInterval(() => void refresh(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [
    activeGenCount,
    applyLoadedProject,
    project?.id,
    project?.meta?.pendingImages,
    project?.meta?.pendingPromptModules,
  ]);

  async function persistWorkspaceModelSettings(patch: {
    imageModelKey?: string;
    chatModelKey?: string;
  }) {
    if (!project) return;
    const updated = await updateAiDetailPageProject(project.id, {
      settings: { ...project.settings, ...patch },
    });
    setProject(updated);
  }

  async function persistImageModelSettings(modelKey: string) {
    await persistWorkspaceModelSettings({ imageModelKey: modelKey });
  }

  async function persistChatModelSettings(modelKey: string) {
    await persistWorkspaceModelSettings({ chatModelKey: modelKey });
  }

  const runProductRefUpload = useCallback(
    async (task: () => Promise<DetailPageSuiteProject>, label: string) => {
      setUploading(true);
      setUploadProgressLabel(label);
      setUploadProgress(10);
      const tick = window.setInterval(() => {
        setUploadProgress((p) => (p != null && p < 88 ? p + 7 : p));
      }, 180);
      try {
        const latest = await task();
        applyLoadedProject(latest);
        setUploadProgress(100);
      } catch (e) {
        await alert({
          title: "上传失败",
          message: e instanceof Error ? e.message : "上传失败",
          variant: "error",
        });
      } finally {
        window.clearInterval(tick);
        setUploading(false);
        window.setTimeout(() => {
          setUploadProgress(null);
          setUploadProgressLabel(undefined);
        }, 450);
      }
    },
    [alert, applyLoadedProject],
  );

  const handleProductRefUpload = useCallback(
    async (files: File[]) => {
      if (!project || files.length === 0) return;
      let latest = project;
      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        const label =
          files.length > 1
            ? `正在上传 ${i + 1}/${files.length}：${file.name}`
            : `正在上传：${file.name}`;
        await runProductRefUpload(async () => {
          latest = await uploadAiDetailPageRef(latest.id, file);
          return latest;
        }, label);
      }
    },
    [project, runProductRefUpload],
  );

  async function runImageGen(opts?: { moduleId?: string; slotKeys?: string[] }) {
    if (!project) return;
    const keys = resolveDetailPageSuiteImageGenSlotKeysForSubmit(
      project,
      promptSelectionKeysRef.current,
      activeGenSlotKeys,
      { moduleId: opts?.moduleId, slotKeys: opts?.slotKeys },
    );
    const { modelKeys } = partitionDetailPageSuiteImageGenKeys(project, keys);
    if (modelKeys.length > 0 && project.references.length === 0) {
      await alert({
        title: "请先上传产品图",
        message: "上传至少一张产品参考图后再出图。",
        variant: "error",
      });
      return;
    }
    if (keys.length === 0) {
      await alert({
        title: "请先勾选要出图的点位",
        message: "勾选已有 Prompt 的格子后再生成。",
        variant: "error",
      });
      return;
    }
    imageGenInFlightRef.current = true;
    let syncedFromResponse = false;
    try {
      await persistImageModelSettings(imageModelKey).catch(() => {
        /* 出图不阻断于模型偏好保存失败 */
      });
      setActiveGenSlotKeys((prev) => new Set([...prev, ...keys]));
      const result = await generateAiDetailPageImages(project.id, {
        moduleId: opts?.moduleId,
        slotKeys: keys,
        modelKey: imageModelKey,
        imageRatio: displayRatio,
        imageSize: project.settings.imageSize,
      });
      applyLoadedProject(result.project);
      setPromptSelectionKeys((prev) =>
        detailPageSuiteDeselectSlotsAfterImageGen(prev, keys, result.project),
      );
      syncedFromResponse = true;
      if (result.failures.length > 0) {
        await alert({
          title: "部分出图失败",
          message: result.failures.slice(0, 5).join("\n"),
          variant: "error",
        });
      } else {
        toast({ title: `已生成 ${result.generated} 张` });
      }
    } catch (e) {
      await alert({
        title: "出图失败",
        message: formatEcomImageGenUserMessage(e instanceof Error ? e.message : "出图失败"),
        variant: "error",
      });
    } finally {
      imageGenInFlightRef.current = false;
      if (!syncedFromResponse) {
        try {
          const fresh = await getAiDetailPageProject(project.id);
          applyLoadedProject(fresh);
        } catch {
          setActiveGenSlotKeys((prev) => {
            const next = new Set(prev);
            for (const k of keys) next.delete(k);
            return next;
          });
        }
      }
    }
  }

  if (needLogin) return <EcomLoginPrompt returnPath={RETURN_PATH} />;
  if (loading) return <ProductCreationStudioSkeleton />;
  if (!project) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm text-[#515154]">未能打开工作台，请重试。</p>
      </div>
    );
  }

  return (
    <>
      <EcomWorkspaceLayout
        assistant={
          <AiDetailPageConfigSidebar
            project={project}
            disabled={uploading || planning || prompting}
            planning={planning}
            prompting={prompting}
            imageModels={imageModels}
            imageModelKey={imageModelKey}
            onProjectChange={reloadProject}
            onOpenModelPicker={() => setModelPickerOpen(true)}
            onRequestPlanAndPrompts={() => {
              void (async () => {
                setPlanning(true);
                setPrompting(true);
                promptGenInFlightRef.current = true;
                try {
                  await persistChatModelSettings(chatModelKey);
                  const updated = await planAndPromptsAiDetailPage(project.id, {
                    modelKey: chatModelKey,
                  });
                  applyLoadedProject(updated);
                  toast({
                    title: "模块 Prompt 已生成",
                    message: "可在中栏审词、上传本格参考图后出图。",
                  });
                } catch (e) {
                  await alert({
                    title: "生成失败",
                    message: e instanceof Error ? e.message : "失败",
                    variant: "error",
                  });
                } finally {
                  promptGenInFlightRef.current = false;
                  setPlanning(false);
                  setPrompting(false);
                }
              })();
            }}
            onRequestPrompts={() => {
              void (async () => {
                setPrompting(true);
                promptGenInFlightRef.current = true;
                try {
                  await persistChatModelSettings(chatModelKey);
                  const updated = await generateAiDetailPagePrompts(project.id, {
                    modelKey: chatModelKey,
                  });
                  applyLoadedProject(updated);
                  toast({ title: "Prompt 已重新生成" });
                } catch (e) {
                  await alert({
                    title: "生成 Prompt 失败",
                    message: e instanceof Error ? e.message : "失败",
                    variant: "error",
                  });
                } finally {
                  promptGenInFlightRef.current = false;
                  setPrompting(false);
                }
              })();
            }}
          />
        }
      >
        <div className="flex h-full min-h-0 flex-col">
          <DetailPageSuiteWorkbenchChrome
            project={project}
            variant="aplus"
            llmBusy={uploading || planning || prompting}
            displayRatio={displayRatio}
            imageModelLabel={imageModelLabel}
            onPickImageModel={() => setModelPickerOpen(true)}
            onDisplayRatioChange={(ratio: EcomDetailPageRatio) => {
              void (async () => {
                const updated = await updateAiDetailPageProject(project.id, {
                  settings: { ...project.settings, imageRatio: ratio },
                });
                setProject(updated);
              })();
            }}
            onNewProject={async () => {
              await runEcomNewProjectWithSavePrompt({
                confirm,
                hasWorkToSave: true,
                save: async () => {},
                onProceed: async () => {
                  const created = await createAiDetailPageProject();
                  applyLoadedProject(created);
                  setPromptSelectionKeys(new Set());
                },
              });
            }}
            loadProjectList={async () => {
              const items = await listAiDetailPageSummaries();
              return items.map((it) => ({
                id: it.id,
                title: resolveSuiteAplusWorkspaceTitle(it.title),
                updatedAt: it.updatedAt,
                thumbnailUrl: it.thumbnailUrl,
              }));
            }}
            onOpenProject={async (id) => {
              const p = await getAiDetailPageProject(id);
              applyLoadedProject(p);
              setPromptSelectionKeys(new Set());
            }}
            onDeleteProject={async () => {
              if (
                !(await confirm({
                  title: "删除本项目？",
                  message: `将删除工作台中的 ${SUITE_APLUS_MENU_TITLE}项目记录。`,
                }))
              ) {
                return;
              }
              if (
                !(await confirm({
                  title: "不可恢复",
                  message: "删除后无法恢复，确认继续？",
                  variant: "destructive",
                }))
              ) {
                return;
              }
              await deleteAiDetailPageProject(project.id);
              const created = await createAiDetailPageProject();
              applyLoadedProject(created);
            }}
          />

          <div className="ecom-scrollbar-overlay min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain">
          <div className="border-b border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)] px-5 py-3">
            <EcomRefUploadCard
              title="产品参考图"
              items={project.references
                .filter((r) => r.role === "product")
                .map((r) => ({
                  id: r.id,
                  ossUrl: r.ossUrl,
                  label: r.label,
                  kind: "image" as const,
                }))}
              emptyHint="上传产品图 · 用于识图卖点与出图参考"
              busy={uploading || planning || prompting}
              showUploadProgress={uploading}
              uploadProgress={uploadProgress}
              uploadProgressLabel={uploadProgressLabel}
              onUploadFiles={(files) => void handleProductRefUpload(files)}
              onRemove={(id) => {
                void (async () => {
                  const refs = project.references.filter((r) => r.id !== id);
                  const updated = await updateAiDetailPageProject(project.id, { references: refs });
                  setProject(updated);
                })();
              }}
              onPreviewItem={(item) => setPreviewUrl(item.ossUrl)}
              onOpenFilePicker={() => productFileInputRef.current?.click()}
              inputRef={productFileInputRef}
            />
          </div>

          <DetailPageSuiteContentPanel
            variant="aplus"
            hideHeader
            project={project}
            llmBusy={uploading || planning || prompting}
            uploading={uploading}
            uploadProgress={uploadProgress}
            uploadProgressLabel={uploadProgressLabel}
            activeGenSlotKeys={activeGenSlotKeys}
            activePromptModuleIds={activePromptModuleIds}
            promptSelectionKeys={promptSelectionKeys}
            onTogglePromptSelection={(key) => {
              setPromptSelectionKeys((prev) => {
                const next = new Set(prev);
                if (next.has(key)) next.delete(key);
                else next.add(key);
                return next;
              });
            }}
            onToggleAllPromptSelection={(selected) => {
              if (!selected) setPromptSelectionKeys(new Set());
              else setPromptSelectionKeys(allPromptTargetKeys(project));
            }}
            onGenerateModulePrompts={(moduleId) => {
              void (async () => {
                setPrompting(true);
                promptGenInFlightRef.current = true;
                try {
                  await persistChatModelSettings(chatModelKey);
                  const updated = await generateAiDetailPagePrompts(project.id, {
                    moduleId,
                    modelKey: chatModelKey,
                  });
                  applyLoadedProject(updated);
                } catch (e) {
                  await alert({
                    title: "生成 Prompt 失败",
                    message: e instanceof Error ? e.message : "失败",
                    variant: "error",
                  });
                } finally {
                  promptGenInFlightRef.current = false;
                  setPrompting(false);
                }
              })();
            }}
            onGenerateModuleImages={(moduleId) => {
              void runImageGen({ moduleId });
            }}
            onUploadFiles={() => {}}
            onAttachAssets={() => {}}
            onRemoveRef={() => {}}
            onPreview={(url) => setPreviewUrl(url)}
            onPreviewSlotImage={setSlotImagePreview}
            onOpenPromptEdit={(moduleId, slotKey, prompt, label) => {
              if (isDetailPageSuiteSizeChartDataLabel(label)) {
                setTableDataEdit({ kind: "size", moduleId, slotKey, label });
                return;
              }
              if (isDetailPageSuiteSpecChartDataLabel(label)) {
                setTableDataEdit({ kind: "spec", moduleId, slotKey, label });
                return;
              }
              const mod = project.suite.modules.find((m) => m.module_id === moduleId);
              const slot = mod?.slots.find((s) => s.item_key === slotKey);
              setPromptEdit(
                buildDetailPageSuiteSlotPromptEditState(
                  project,
                  moduleId,
                  slotKey,
                  prompt,
                  label,
                ),
              );
            }}
            onToggleModule={() => {}}
            onChangeCount={() => {}}
            onToggleItem={(moduleId, item) => {
              const modules = syncSuiteModulesSlots(
                project.suite.modules.map((m) => {
                  if (m.module_id !== moduleId) return m;
                  const has = m.selected_item_list.includes(item);
                  const selected = has
                    ? m.selected_item_list.filter((x) => x !== item)
                    : [...m.selected_item_list, item].slice(0, m.generate_count);
                  return syncModuleSlotsFromSelection({ ...m, selected_item_list: selected });
                }),
              );
              void (async () => {
                const updated = await updateAiDetailPageProject(project.id, {
                  suite: { ...project.suite, modules },
                });
                setProject(updated);
              })();
            }}
            onRequestAddItem={() => {}}
            onRequestAddSlot={(moduleId) => {
              void (async () => {
                if (!project) return;
                const check = canAddCustomSuiteSlot(project.suite, moduleId);
                if (!check.ok) {
                  await alert({
                    title: "无法新增点位",
                    message: check.reason,
                    variant: "error",
                  });
                  return;
                }
                const isSizeMod = isDetailPageSuiteSizeChartModuleId(moduleId);
                const isSpecMod = isDetailPageSuiteSpecChartModuleId(moduleId);
                if (!isSizeMod && !isSpecMod) {
                  await alert({
                    title: "暂不支持",
                    message: "请先在上方调整 N，并在子维度中勾选需要的点位。",
                    variant: "error",
                  });
                  return;
                }
                try {
                  const mod = project.suite.modules.find((m) => m.module_id === moduleId);
                  if (isSizeMod) {
                    const existingDataSlots =
                      mod == null
                        ? 0
                        : resolveModuleDisplaySlots(mod).filter((s) =>
                            isDetailPageSuiteSizeChartDataLabel(s.item_label),
                          ).length;
                    const briefBase = ensureSizeChartBriefTableCount(
                      project.brief,
                      existingDataSlots,
                    );
                    const { brief, label } = appendDefaultSizeChartTableToBrief(briefBase);
                    const modules = syncSuiteModulesSlots(
                      project.suite.modules.map((m) =>
                        m.module_id === moduleId
                          ? addSizeChartDataSlotToModule(m, label)
                          : m,
                      ),
                    );
                    const updated = await updateAiDetailPageProject(project.id, {
                      brief,
                      suite: { ...project.suite, modules },
                    });
                    setProject(updated);
                    toast({ title: "已新增尺码数据表点位" });
                    return;
                  }
                  const existingDataSlots =
                    mod == null
                      ? 0
                      : resolveModuleDisplaySlots(mod).filter((s) =>
                          isDetailPageSuiteSpecChartDataLabel(s.item_label),
                        ).length;
                  const briefBase = ensureSpecChartBriefTableCount(
                    project.brief,
                    existingDataSlots,
                  );
                  const { brief, label } = appendDefaultSpecChartTableToBrief(briefBase);
                  const modules = syncSuiteModulesSlots(
                    project.suite.modules.map((m) =>
                      m.module_id === moduleId
                        ? addSpecChartDataSlotToModule(m, label)
                        : m,
                    ),
                  );
                  const updated = await updateAiDetailPageProject(project.id, {
                    brief,
                    suite: { ...project.suite, modules },
                  });
                  setProject(updated);
                  toast({ title: "已新增参数数据表点位" });
                } catch (e) {
                  await alert({
                    title: "新增失败",
                    message: e instanceof Error ? e.message : "未知错误",
                    variant: "error",
                  });
                }
              })();
            }}
            onPickImageModel={() => setModelPickerOpen(true)}
            imageModelLabel={imageModelLabel}
            onActiveImageIndexChange={(moduleId, slotKey, index) => {
              void (async () => {
                const modules = project.suite.modules.map((m) => {
                  if (m.module_id !== moduleId) return m;
                  return {
                    ...m,
                    slots: m.slots.map((s) =>
                      s.item_key === slotKey ? { ...s, activeImageIndex: index } : s,
                    ),
                  };
                });
                const updated = await updateAiDetailPageProject(project.id, {
                  suite: { ...project.suite, modules },
                });
                setProject(updated);
              })();
            }}
          />
          </div>
        </div>
      </EcomWorkspaceLayout>

      <StoryboardModelPickerDialog
        open={modelPickerOpen}
        nativeOverlay
        onOpenChange={setModelPickerOpen}
        mode="image"
        dialogTitle="选择生图模型与参数"
        models={imageModels}
        value={imageModelKey}
        onChange={setImageModelKey}
        onConfirm={(modelKey) => {
          setModelPickerOpen(false);
          void persistImageModelSettings(modelKey);
        }}
      />

      {previewUrl ? (
        <EcomImagePreviewDialog
          open
          src={previewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewUrl(null);
          }}
        />
      ) : null}

      {slotImagePreview ? (
        <EcomImagePreviewDialog
          open
          src={slotImagePreview.src}
          title={slotImagePreview.title}
          items={slotImagePreview.items}
          initialIndex={slotImagePreview.initialIndex}
          onOpenChange={(open) => {
            if (!open) setSlotImagePreview(null);
          }}
        />
      ) : null}

      {tableDataEdit && project ? (
        <DetailPageSuiteSizeChartEditDialog
          open
          tableKind={tableDataEdit.kind}
          title={tableDataEdit.label}
          table={
            tableDataEdit.kind === "spec"
              ? resolveSpecChartTableForSlot(
                  project.brief,
                  resolveSpecChartTableIndexForLabel(tableDataEdit.label),
                )
              : resolveSizeChartTableForSlot(
                  project.brief,
                  resolveSizeChartTableIndexForLabel(tableDataEdit.label),
                )
          }
          saving={tableDataEditSaving}
          onOpenChange={(open) => {
            if (!open) setTableDataEdit(null);
          }}
          onSave={async (table) => {
            setTableDataEditSaving(true);
            try {
              const brief =
                tableDataEdit.kind === "spec"
                  ? upsertSpecChartTableInBrief(
                      project.brief,
                      resolveSpecChartTableIndexForLabel(tableDataEdit.label),
                      table,
                    )
                  : upsertSizeChartTableInBrief(
                      project.brief,
                      resolveSizeChartTableIndexForLabel(tableDataEdit.label),
                      table,
                    );
              const updated = await updateAiDetailPageProject(project.id, { brief });
              setProject(updated);
              setTableDataEdit(null);
              toast({
                title: tableDataEdit.kind === "spec" ? "参数表已保存" : "尺码表已保存",
              });
            } catch (e) {
              await alert({
                title: "保存失败",
                message: e instanceof Error ? e.message : "未知错误",
                variant: "error",
              });
            } finally {
              setTableDataEditSaving(false);
            }
          }}
        />
      ) : null}

      {promptEdit && project ? (
        <DetailPageSuiteSlotLayoutEditBindings
          projectModule="ai-detail-page"
          project={project}
          promptEdit={promptEdit}
          open
          displayRatio={displayRatio}
          composing={slotComposeBusy}
          rewriteBusy={promptRewriteBusy}
          onOpenChange={(open) => {
            if (!open) setPromptEdit(null);
          }}
          onProjectChange={setProject}
          updateProject={async (id, patch) => updateAiDetailPageProject(id, patch)}
          toast={toast}
          alert={alert}
          promptRefUploadBusy={promptRefUploadBusy}
          onUploadPromptRef={(file) => {
            void (async () => {
              setPromptRefUploadBusy(true);
              try {
                const updated = await uploadAiDetailPageSlotPromptRef(
                  project.id,
                  promptEdit.moduleId,
                  promptEdit.slotKey,
                  file,
                );
                setProject(updated);
                const mod = updated.suite.modules.find((m) => m.module_id === promptEdit.moduleId);
                const slot = mod?.slots.find((s) => s.item_key === promptEdit.slotKey);
                setPromptEdit(
                  buildDetailPageSuiteSlotPromptEditState(
                    updated,
                    promptEdit.moduleId,
                    promptEdit.slotKey,
                    slot?.positive_prompt ?? promptEdit.prompt,
                    promptEdit.label,
                  ),
                );
              } catch (e) {
                await alert({
                  title: "上传参考图失败",
                  message: e instanceof Error ? e.message : "失败",
                  variant: "error",
                });
              } finally {
                setPromptRefUploadBusy(false);
              }
            })();
          }}
          onRewrite={() => {
            void (async () => {
              setPromptRewriteBusy(true);
              try {
                await persistChatModelSettings(chatModelKey);
                const updated = await generateAiDetailPagePrompts(project.id, {
                  moduleId: promptEdit.moduleId,
                  slotKey: promptEdit.slotKey,
                  modelKey: chatModelKey,
                });
                applyLoadedProject(updated);
                const mod = updated.suite.modules.find((m) => m.module_id === promptEdit.moduleId);
                const slot = mod?.slots.find((s) => s.item_key === promptEdit.slotKey);
                if (slot) {
                  setPromptEdit(
                    buildDetailPageSuiteSlotPromptEditState(
                      updated,
                      promptEdit.moduleId,
                      promptEdit.slotKey,
                      slot.positive_prompt,
                      promptEdit.label,
                    ),
                  );
                }
              } finally {
                setPromptRewriteBusy(false);
              }
            })();
          }}
          onRegenerateImage={async (prompt) => {
            const modules = patchSuiteModulesSlotPrompt(
              project.suite.modules,
              promptEdit,
              prompt,
            );
            const saved = await updateAiDetailPageProject(project.id, {
              suite: { ...project.suite, modules },
            });
            setProject(saved);
            const key = composeSuiteSlotKey(promptEdit.moduleId, promptEdit.slotKey);
            setActiveGenSlotKeys((prev) => new Set([...prev, key]));
            try {
              const result = await generateAiDetailPageImages(saved.id, {
                moduleId: promptEdit.moduleId,
                slotKeys: [key],
                modelKey: imageModelKey,
              });
              setProject(result.project);
              const mod = result.project.suite.modules.find(
                (m) => m.module_id === promptEdit.moduleId,
              );
              const slot = mod?.slots.find((s) => s.item_key === promptEdit.slotKey);
              const history = slot ? resolveDetailPageSuiteSlotHistory(slot) : [];
              const activeIdx = slot ? resolveDetailPageSuiteActiveImageIndex(slot) : 0;
              const url = history[activeIdx]?.url?.trim();
              if (url) {
                setPromptEdit((prev) => (prev ? { ...prev, baseImageUrl: url } : prev));
              }
              if (result.failures?.length) {
                await alert({
                  title: "重新生图失败",
                  message: result.failures.slice(0, 5).join("\n"),
                  variant: "error",
                });
              } else {
                toast({ variant: "success", title: "已按最新提示词重新生图" });
              }
            } catch (e) {
              await alert({
                title: "重新生图失败",
                message: e instanceof Error ? e.message : "出图失败",
                variant: "error",
              });
            } finally {
              setActiveGenSlotKeys((prev) => {
                const next = new Set(prev);
                next.delete(key);
                return next;
              });
            }
          }}
        />
      ) : null}
    </>
  );
}
