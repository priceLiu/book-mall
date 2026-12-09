"use client";

import { BookOpen, Pencil } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { EcomButtonPrimary, EcomButtonSecondary } from "@/components/ui/ecom-button";
import { useAssetLibrary } from "@/docker-shared/global-asset-library";
import { openEcomCatalogKindPick } from "@/lib/ecom-asset-library-pick";
import type { GlobalAssetCatalogKind } from "@/docker-shared/global-asset-library/types";
import type { ModelShotPlan, ModelShotPoseItem } from "@/lib/model-shot-types";

export type PoseItemPatch = {
  poseDescription: string;
  sceneText: string;
  propText: string;
  sceneCatalogId?: string | null;
  propCatalogId?: string | null;
  poseId?: string | null;
  poseRefUrl?: string | null;
  title?: string;
  category?: string;
  applySceneToAll?: boolean;
  applyPropToAll?: boolean;
};

type Props = {
  plan: ModelShotPlan;
  defaultSceneLabel?: string | null;
  onPatchItem: (index: number, patch: PoseItemPatch) => Promise<void>;
  onConfirmPlan: () => Promise<void>;
  onGeneratePoses: () => Promise<void>;
  busy?: boolean;
  canGeneratePoses?: boolean;
  confirmed?: boolean;
};

function displayPoseDescription(item: ModelShotPoseItem): string {
  if (item.poseDescription?.trim()) return item.poseDescription.trim();
  return item.prompt?.trim() || "—";
}

function displaySceneText(item: ModelShotPoseItem): string {
  if (item.sceneText !== undefined) return item.sceneText.trim() || "—";
  return "—";
}

function displayPropText(item: ModelShotPoseItem): string {
  if (item.propText !== undefined) return item.propText.trim() || "无";
  return "—";
}

function toDraft(item: ModelShotPoseItem): PoseItemPatch {
  return {
    poseDescription: item.poseDescription?.trim() || item.prompt?.trim() || "",
    sceneText: item.sceneText ?? "",
    propText: item.propText ?? "",
    sceneCatalogId: item.sceneCatalogId ?? null,
    propCatalogId: item.propCatalogId ?? null,
    poseId: item.poseId ?? null,
    poseRefUrl: item.poseRefUrl ?? null,
    title: item.title,
    category: item.category,
  };
}

export function ModelShotPosePlanTable({
  plan,
  defaultSceneLabel,
  onPatchItem,
  onConfirmPlan,
  onGeneratePoses,
  busy,
  canGeneratePoses,
  confirmed = false,
}: Props) {
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<PoseItemPatch>({
    poseDescription: "",
    sceneText: "",
    propText: "",
  });
  const { openAssetLibrary } = useAssetLibrary();
  const pickerCtxRef = useRef<{
    kind: "scene" | "prop" | "pose";
    index: number;
    all: boolean;
  } | null>(null);

  const applyCatalogPick = useCallback(
    async (entry: {
      id: string;
      name: string;
      subtitle?: string | null;
      imageUrl?: string | null;
    }) => {
      const ctx = pickerCtxRef.current;
      if (!ctx) return;
      const { kind, index, all } = ctx;
      const item = plan.items.find((i) => i.index === index) ?? plan.items[0];
      if (!item) return;

      if (kind === "scene") {
        const sceneText = entry.subtitle?.trim() || "—";
        if (editIndex === index) {
          setDraft((prev) => ({
            ...prev,
            sceneText,
            sceneCatalogId: entry.id,
          }));
          return;
        }
        await onPatchItem(index, {
          ...toDraft(item),
          sceneText,
          sceneCatalogId: entry.id,
          applySceneToAll: all,
        });
      } else if (kind === "prop") {
        const propText = entry.subtitle?.trim() || "无";
        if (editIndex === index) {
          setDraft((prev) => ({
            ...prev,
            propText,
            propCatalogId: entry.id,
          }));
          return;
        }
        await onPatchItem(index, {
          ...toDraft(item),
          propText,
          propCatalogId: entry.id,
          applyPropToAll: all,
        });
      } else {
        const poseDescription = entry.subtitle?.trim() || "—";
        const poseRefUrl = entry.imageUrl?.trim() || null;
        const patch: PoseItemPatch = {
          ...toDraft(item),
          poseDescription,
          poseId: entry.id,
          poseRefUrl,
          title: entry.name,
        };
        if (editIndex === index) {
          setDraft(patch);
          return;
        }
        await onPatchItem(index, patch);
      }
    },
    [editIndex, onPatchItem, plan.items],
  );

  const openPicker = useCallback(
    (kind: "scene" | "prop" | "pose", index: number, all = false) => {
      pickerCtxRef.current = { kind, index, all };
      const catalogKind: GlobalAssetCatalogKind =
        kind === "scene" ? "scene" : kind === "prop" ? "prop" : "pose";
      const title =
        kind === "scene"
          ? all
            ? "选择场景 · 应用到全部"
            : "选择场景"
          : kind === "prop"
            ? all
              ? "选择道具 · 应用到全部"
              : "选择道具"
            : "从姿势库选择";
      openEcomCatalogKindPick(openAssetLibrary, {
        catalogKind,
        title,
        onPick: (entry) => void applyCatalogPick(entry),
      });
    },
    [applyCatalogPick, openAssetLibrary],
  );

  if (plan.items.length === 0) {
    return (
      <section className="space-y-3 rounded-2xl border border-dashed border-[var(--ecom-border-soft)] p-6 text-center">
        <p className="text-sm text-[var(--ecom-muted)]">完成助手采集后，可在此生成并编辑姿势方案。</p>
        {canGeneratePoses ? (
          <EcomButtonSecondary type="button" disabled={busy} onClick={() => void onGeneratePoses()}>
            生成姿势方案
          </EcomButtonSecondary>
        ) : null}
      </section>
    );
  }

  const firstIndex = plan.items[0]?.index ?? 1;

  return (
    <section className="space-y-4 rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ecom-ink)]">
            {confirmed ? "姿势脚本" : "姿势计划"}
          </h3>
          <p className="text-xs text-[var(--ecom-subtle)]">
            共 {plan.items.length} 条 · 状态：
            {plan.status === "confirmed" ? "已确认，可逐张出图" : "待确认"}
          </p>
          {defaultSceneLabel ? (
            <p className="mt-1 text-[11px] text-[#424245]">
              默认场景：<span className="font-medium">{defaultSceneLabel}</span>
            </p>
          ) : null}
          {confirmed ? (
            <p className="mt-1 text-[11px] text-[var(--ecom-subtle)]">
              修改并保存后，下方生成模特图将按最新脚本执行。
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <EcomButtonSecondary
            type="button"
            disabled={busy}
            onClick={() => void openPicker("scene", firstIndex, true)}
          >
            场景应用到全部
          </EcomButtonSecondary>
          <EcomButtonSecondary
            type="button"
            disabled={busy}
            onClick={() => void openPicker("prop", firstIndex, true)}
          >
            道具应用到全部
          </EcomButtonSecondary>
          <EcomButtonSecondary type="button" disabled={busy} onClick={() => void onGeneratePoses()}>
            重新生成
          </EcomButtonSecondary>
          {!confirmed && plan.status !== "confirmed" ? (
            <EcomButtonPrimary type="button" disabled={busy} onClick={() => void onConfirmPlan()}>
              确认计划
            </EcomButtonPrimary>
          ) : null}
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[#e5e5ea]">
        <table className="min-w-[880px] w-full text-left text-xs">
          <thead>
            <tr className="bg-[var(--ecom-ink)] text-white">
              <th className="w-10 px-3 py-2 font-medium">#</th>
              <th className="w-12 px-3 py-2 font-medium">分类</th>
              <th className="min-w-[88px] px-3 py-2 font-medium">标题</th>
              <th className="min-w-[200px] px-3 py-2 font-medium">姿势</th>
              <th className="min-w-[160px] px-3 py-2 font-medium">场景</th>
              <th className="min-w-[120px] px-3 py-2 font-medium">道具</th>
              <th className="w-12 px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {plan.items.map((item) => (
              <tr key={item.index} className="border-t border-[#e5e5ea]">
                <td className="px-3 py-3 align-top text-[var(--ecom-ink)]">{item.index}</td>
                <td className="px-3 py-3 align-top text-[#424245]">{item.category ?? "—"}</td>
                <td className="px-3 py-3 align-top text-[#424245]">{item.title ?? "—"}</td>
                {editIndex === item.index ? (
                  <>
                    <td className="px-3 py-3 align-top" colSpan={3}>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="block space-y-1">
                          <span className="text-[10px] font-medium text-[var(--ecom-subtle)]">姿势</span>
                          <textarea
                            className="min-h-[88px] w-full rounded-lg border border-[var(--ecom-border-soft)] p-2 text-xs leading-relaxed"
                            value={draft.poseDescription}
                            disabled={busy}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, poseDescription: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-[10px] text-[var(--ecom-primary)]"
                            disabled={busy}
                            onClick={() => void openPicker("pose", item.index, false)}
                          >
                            <BookOpen className="h-3 w-3" />
                            从姿势库选择
                          </button>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] font-medium text-[var(--ecom-subtle)]">场景</span>
                          <textarea
                            className="min-h-[88px] w-full rounded-lg border border-[var(--ecom-border-soft)] p-2 text-xs leading-relaxed"
                            value={draft.sceneText}
                            disabled={busy}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, sceneText: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-[10px] text-[var(--ecom-primary)]"
                            disabled={busy}
                            onClick={() => void openPicker("scene", item.index, false)}
                          >
                            <BookOpen className="h-3 w-3" />
                            从词库选择
                          </button>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] font-medium text-[var(--ecom-subtle)]">道具</span>
                          <textarea
                            className="min-h-[88px] w-full rounded-lg border border-[var(--ecom-border-soft)] p-2 text-xs leading-relaxed"
                            value={draft.propText}
                            disabled={busy}
                            placeholder="留空表示无道具"
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, propText: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-[10px] text-[var(--ecom-primary)]"
                            disabled={busy}
                            onClick={() => void openPicker("prop", item.index, false)}
                          >
                            <BookOpen className="h-3 w-3" />
                            从词库选择
                          </button>
                        </label>
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          className="text-[11px] text-[var(--ecom-primary)]"
                          disabled={busy || !draft.poseDescription.trim()}
                          onClick={async () => {
                            await onPatchItem(item.index, draft);
                            setEditIndex(null);
                          }}
                        >
                          保存
                        </button>
                        <button
                          type="button"
                          className="text-[11px] text-[var(--ecom-subtle)]"
                          onClick={() => setEditIndex(null)}
                        >
                          取消
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-3 align-top">
                      <p className="line-clamp-4 whitespace-pre-wrap text-[#424245]">
                        {displayPoseDescription(item)}
                      </p>
                      <button
                        type="button"
                        className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--ecom-primary)]"
                        disabled={busy}
                        onClick={() => void openPicker("pose", item.index, false)}
                      >
                        <BookOpen className="h-3 w-3" />
                        姿势库
                      </button>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="line-clamp-4 whitespace-pre-wrap text-[#424245]">
                        {displaySceneText(item)}
                      </p>
                      <button
                        type="button"
                        className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--ecom-primary)]"
                        disabled={busy}
                        onClick={() => void openPicker("scene", item.index, false)}
                      >
                        <BookOpen className="h-3 w-3" />
                        词库
                      </button>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="line-clamp-4 whitespace-pre-wrap text-[#424245]">
                        {displayPropText(item)}
                      </p>
                      <button
                        type="button"
                        className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--ecom-primary)]"
                        disabled={busy}
                        onClick={() => void openPicker("prop", item.index, false)}
                      >
                        <BookOpen className="h-3 w-3" />
                        词库
                      </button>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <button
                        type="button"
                        className="text-[var(--ecom-subtle)] hover:text-[var(--ecom-ink)]"
                        disabled={busy}
                        onClick={() => {
                          setEditIndex(item.index);
                          setDraft(toDraft(item));
                        }}
                        aria-label="编辑姿势、场景与道具"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </section>
  );
}
