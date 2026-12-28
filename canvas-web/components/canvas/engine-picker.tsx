"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  useModalBodyScrollLock,
  useModalEscapeClose,
} from "@/lib/canvas/use-modal-portal-effects";
import { ChevronDown, Cog, ExternalLink, Film, Sparkles, X } from "lucide-react";

import { useUserProviders } from "@/lib/canvas/use-user-providers";
import type {
  CanvasProviderDto,
  CanvasProviderModelDto,
} from "@/lib/canvas-providers-api";
import {
  DynamicParamForm,
  buildModelParams,
} from "./dynamic-param-form";
import {
  isImageGenerationModelKey,
  modelHasStoryCapabilities,
  storyCapabilityHint,
  type StoryModelCapability,
} from "@/lib/canvas/story-model-capabilities";
import {
  resolveCanvasProviderGroupLabel,
  sortEnginePickerProviderGroups,
} from "@/lib/canvas/gateway-dock-provider-groups";
import {
  gatewayModelRoleMeta,
  hideKieVendorLabel,
  ENGINE_PICKER_MODAL_BG,
  ENGINE_PICKER_SELECTED_BORDER,
  ENGINE_PICKER_UNSELECTED_BORDER,
  type GatewayModelRole,
} from "@/lib/canvas/gateway-model-role";
import {
  isAllowedDockModelKey,
  modelMatchesDockGatewayRole,
} from "@/lib/canvas/libtv-dock-engine-models";
import { useModelTemplateCatalog } from "@/lib/canvas/use-model-template-catalog";
import { resolveDockAllowedModelKeys } from "@/lib/canvas/resolve-dock-allowed-model-keys";
import { compareModelDisplayName } from "@/lib/canvas/compare-model-display-name";
import {
  collapseEnginePickerVideoGroups,
  sbv1VideoModelFamilyMatches,
} from "@/lib/canvas/sbv1-video-model-families";

export type EnginePickerProps = {
  /** 过滤模型 role：LLM / IMAGE / VIDEO / MUSIC / TTS */
  role: GatewayModelRole;
  /** 仅展示这些 modelKey（三视图引擎白名单等） */
  allowedModelKeys?: string[];
  /**
   * 场景模板 id（text/t2i/i2i/t2v/i2v/v2v）。
   * 若静态目录已发布，与 allowedModelKeys 取并集优先用模板 resolved.modelKey；
   * 未发布时忽略，回退白名单 / 全量。
   */
  sceneTemplateId?: string;
  /** 须具备的能力（如 image_multi_ref / video_i2v） */
  requiredCapabilities?: StoryModelCapability[];
  /** 当前模型不兼容时的提示文案 */
  capabilityHint?: string;
  /** 当前选中 */
  providerId: string;
  modelKey: string;
  /** 当前参数 */
  params?: Record<string, unknown>;
  /** 选择回调（含 params） */
  onChange: (next: {
    providerId: string;
    modelKey: string;
    params: Record<string, unknown>;
    model: CanvasProviderModelDto | null;
    provider: CanvasProviderDto | null;
  }) => void;
  /** 内联展示模型卡片与参数区（不渲染触发按钮 / 独立弹层） */
  /** 嵌入设置弹层时只展示模型列表，参数由外层表单统一编排 */
  modelsOnly?: boolean;
  embedded?: boolean;
  /** 仅展示这些 Provider（如 gateway:volcengine） */
  providerIds?: string[];
  /** 模型列表布局：grid（默认 · 双列卡片）/ list（单列行）/ dropdown（折叠下拉 · 单列行） */
  layout?: "grid" | "list" | "dropdown";
  /** 触发按钮字号（flow px · 供 Dock 抵消缩放，与正文字号统一） */
  triggerFontPx?: number;
  /** Dock 底栏触发按钮最小高度（flow px） */
  triggerMinHeightPx?: number;
  /** Dock 底栏触发按钮 chevron 尺寸（flow px） */
  triggerIconPx?: number;
  /** Dock 底栏样式（无边框 · 与图片节点 Dock 底栏一致） */
  triggerVariant?: "default" | "dock";
  /** 父级已拉取 providers 时传入，避免弹层内重复订阅导致 draft 重置闪烁 */
  externalProviders?: CanvasProviderDto[];
};

/* 须高于 story-engine-actions-modal (1090) 等嵌套宿主 */
import { LIBTV_GENERATE_SETTINGS_MODAL_Z } from "@/lib/canvas/libtv-generate-settings-modal-z";

const ENGINE_PICKER_MODAL_Z = LIBTV_GENERATE_SETTINGS_MODAL_Z;

/** 稳定的空参数引用：避免默认 `params = {}` 每次 render 产生新对象，触发弹层 effect 反复 setDraft */
export const ENGINE_PICKER_EMPTY_PARAMS: Record<string, unknown> =
  Object.freeze({});
const EMPTY_PARAMS = ENGINE_PICKER_EMPTY_PARAMS;

/**
 * - 触发按钮显示当前选中
 * - 弹层：模型卡片 → 下方动态参数（分段按钮 / 滑条 / 复选框）
 * - 确认后写回节点
 */
export function EnginePicker({
  role,
  allowedModelKeys,
  sceneTemplateId,
  requiredCapabilities,
  capabilityHint,
  providerId,
  modelKey,
  params = EMPTY_PARAMS,
  onChange,
  embedded = false,
  modelsOnly = false,
  providerIds,
  layout = "grid",
  triggerFontPx,
  triggerMinHeightPx,
  triggerIconPx,
  triggerVariant = "default",
  externalProviders,
}: EnginePickerProps) {
  const { providers: hookProviders, loading: hookLoading } = useUserProviders();
  const providers = externalProviders ?? hookProviders;
  const loading = externalProviders ? false : hookLoading;
  const { catalog } = useModelTemplateCatalog();
  const [open, setOpen] = useState(false);

  // 调用方常以「内联数组字面量」传入这些 props（每次 render 新引用），
  // 若直接进 useMemo 依赖会导致 filtered/groups 每帧变更，进而让弹层 effect 反复 setDraft → 闪烁。
  // 改用「序列化 key」做依赖，按内容稳定。
  const SEP = "\u0001";
  const effectiveAllowed = resolveDockAllowedModelKeys({
    sceneTemplateId,
    catalog,
    allowedModelKeys,
  });
  const allowedKey = (effectiveAllowed ?? []).join(SEP);
  const providerIdsKey = (providerIds ?? []).join(SEP);
  const reqCapsKey = (requiredCapabilities ?? []).join(SEP);

  const allowedSet = useMemo(
    () => (allowedKey ? new Set(allowedKey.split(SEP)) : null),
    [allowedKey],
  );

  const providerIdSet = useMemo(
    () => (providerIdsKey ? new Set(providerIdsKey.split(SEP)) : null),
    [providerIdsKey],
  );

  const stableReqCaps = useMemo(
    () =>
      reqCapsKey
        ? (reqCapsKey.split(SEP) as StoryModelCapability[])
        : undefined,
    [reqCapsKey],
  );

  const filtered = useMemo(() => {
    const groups = providers
      .filter(
        (p) => p.active && (!providerIdSet || providerIdSet.has(p.id)),
      )
      .map((p) => ({
        provider: p,
        models: p.models
          .filter(
            (m) =>
              m.enabled &&
              modelMatchesDockGatewayRole(m, role, allowedSet) &&
              (role !== "IMAGE" || isImageGenerationModelKey(m.modelKey)) &&
              isAllowedDockModelKey(m.modelKey, allowedSet) &&
              (!stableReqCaps?.length ||
                modelHasStoryCapabilities(m.modelKey, stableReqCaps)),
          )
          .sort((a, b) =>
            compareModelDisplayName(
              hideKieVendorLabel(a.displayName || a.modelKey),
              hideKieVendorLabel(b.displayName || b.modelKey),
            ),
          ),
      }))
      .filter((g) => g.models.length > 0);
    const sorted = sortEnginePickerProviderGroups(groups);
    return role === "VIDEO" ? collapseEnginePickerVideoGroups(sorted) : sorted;
  }, [providers, role, allowedSet, providerIdSet, stableReqCaps]);

  const capabilityMismatch = useMemo(() => {
    if (!stableReqCaps?.length || !modelKey.trim()) return null;
    if (modelHasStoryCapabilities(modelKey, stableReqCaps)) return null;
    return (
      capabilityHint ??
      `当前模型可能不支持 ${storyCapabilityHint(stableReqCaps)}，建议重新选择`
    );
  }, [stableReqCaps, modelKey, capabilityHint]);

  const current = useMemo(() => {
    for (const g of filtered) {
      for (const m of g.models) {
        if (
          g.provider.id === providerId &&
          sbv1VideoModelFamilyMatches(m.modelKey, modelKey)
        ) {
          return { provider: g.provider, model: m };
        }
      }
    }
    return null;
  }, [filtered, providerId, modelKey]);

  if (embedded) {
    return (
      <EnginePickerInlinePanel
        role={role}
        groups={filtered}
        loading={loading}
        providerId={providerId}
        modelKey={modelKey}
        params={params}
        capabilityMismatch={capabilityMismatch}
        modelsOnly={modelsOnly}
        layout={layout}
        onChange={onChange}
      />
    );
  }

  const dockTrigger =
    triggerVariant === "dock" ||
    (triggerFontPx != null && triggerVariant !== "default");

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        style={{
          ...(triggerFontPx != null ? { fontSize: triggerFontPx } : {}),
          ...(triggerMinHeightPx != null
            ? { minHeight: triggerMinHeightPx }
            : {}),
        }}
        className={
          dockTrigger
            ? "nodrag flex min-w-0 w-full flex-1 items-center gap-1 rounded-md px-2.5 py-2 text-left text-white hover:bg-white/[0.06]"
            : "nodrag flex w-full items-center justify-between gap-2 rounded-md border border-white/10 bg-black/30 px-2 py-1.5 text-left text-[14px] text-white hover:border-white/30"
        }
      >
        <span className="truncate">
          {loading ? (
            <span className="text-[var(--canvas-muted)]">加载 Providers…</span>
          ) : current ? (
            <>
              <span className="text-white/70">
                {hideKieVendorLabel(current.provider.alias)}
              </span>
              <span className="mx-1 text-white/30">·</span>
              <span className="font-mono">{current.model.modelKey}</span>
            </>
          ) : (
            <span className="text-[var(--canvas-muted)]">
              {gatewayModelRoleMeta(role as GatewayModelRole).pickerPlaceholder}
            </span>
          )}
        </span>
        <ChevronDown
          className={
            dockTrigger
              ? "shrink-0 opacity-45"
              : "shrink-0 text-white/50"
          }
          style={
            triggerIconPx != null
              ? { width: triggerIconPx, height: triggerIconPx }
              : triggerFontPx != null && !dockTrigger
                ? { width: triggerFontPx, height: triggerFontPx }
                : undefined
          }
          {...(triggerFontPx == null && triggerIconPx == null ? { size: 16 } : {})}
        />
      </button>
      {capabilityMismatch ? (
        <p className="nodrag mt-1 rounded border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[10px] leading-snug text-amber-100/90">
          {capabilityMismatch}
        </p>
      ) : null}

      {open ? (
        <EngineModelModal
          role={role}
          groups={filtered}
          providerId={providerId}
          modelKey={modelKey}
          params={params}
          onClose={() => setOpen(false)}
          onConfirm={(picked) => {
            onChange(picked);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function EnginePickerInlinePanel({
  role,
  groups,
  loading,
  providerId,
  modelKey,
  params,
  capabilityMismatch,
  modelsOnly = false,
  layout = "grid",
  onChange,
}: {
  role: GatewayModelRole;
  groups: Group[];
  loading: boolean;
  providerId: string;
  modelKey: string;
  params: Record<string, unknown>;
  capabilityMismatch: string | null;
  modelsOnly?: boolean;
  layout?: "grid" | "list" | "dropdown";
  onChange: EnginePickerProps["onChange"];
}) {
  const [draft, setDraft] = useState<DraftSelection | null>(() =>
    resolveInitialDraft(groups, providerId, modelKey, params),
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const paramsKey = useMemo(() => JSON.stringify(params), [params]);
  const groupsKey = useMemo(
    () =>
      groups
        .map(
          (g) =>
            `${g.provider.id}:${g.models.map((m) => m.modelKey).join(",")}`,
        )
        .join("|"),
    [groups],
  );

  useEffect(() => {
    setDraft(resolveInitialDraft(groups, providerId, modelKey, params));
  }, [groupsKey, providerId, modelKey, paramsKey]);

  const hasParams =
    !!draft?.model.paramsSchema && draft.model.paramsSchema.length > 0;

  const emitDraft = (next: DraftSelection) => {
    setDraft(next);
    onChange({
      providerId: next.provider.id,
      modelKey: next.model.modelKey,
      params: next.params,
      model: next.model,
      provider: next.provider,
    });
  };

  if (loading && groups.length === 0) {
    return (
      <p className="text-[12px] text-[var(--canvas-muted)]">加载 Providers…</p>
    );
  }

  return (
    <div className="space-y-5">
      {capabilityMismatch ? (
        <p className="rounded border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[10px] leading-snug text-amber-100/90">
          {capabilityMismatch}
        </p>
      ) : null}
      {groups.length === 0 ? (
        <EmptyState role={role} />
      ) : layout === "dropdown" ? (
        <>
          <div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setDropdownOpen((open) => !open);
              }}
              className="flex w-full items-center gap-2 rounded-xl border border-white/15 bg-white/[.02] px-3 py-2 text-left transition hover:border-white/25"
            >
              <span className="min-w-0 flex-1">
                {draft ? (
                  <ModelListRowContent model={draft.model} selected />
                ) : (
                  <span className="text-[13px] text-white/45">
                    {gatewayModelRoleMeta(role as GatewayModelRole).pickerPlaceholder}
                  </span>
                )}
              </span>
              <ChevronDown
                className={[
                  "size-4 shrink-0 text-white/50 transition-transform",
                  dropdownOpen ? "rotate-180" : "",
                ].join(" ")}
              />
            </button>
            {dropdownOpen ? (
              <div className="mt-1.5 max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-1.5">
                {groups.map(({ provider, models }) => (
                  <ProviderGroup
                    key={provider.id}
                    provider={provider}
                    models={models}
                    draft={draft}
                    layout="list"
                    dockRole={role}
                    onSelectModel={(m) => {
                      const same =
                        draft?.provider.id === provider.id &&
                        draft?.model.modelKey === m.modelKey;
                      emitDraft({
                        provider,
                        model: m,
                        params: same
                          ? (draft?.params ?? buildModelParams(m))
                          : buildModelParams(m),
                      });
                      setDropdownOpen(false);
                    }}
                  />
                ))}
              </div>
            ) : null}
          </div>
          {draft && hasParams && !modelsOnly ? (
            <DynamicParamForm
              variant="panel"
              schema={draft.model.paramsSchema}
              value={draft.params}
              onChange={(next) => {
                if (!draft) return;
                emitDraft({ ...draft, params: next });
              }}
            />
          ) : null}
        </>
      ) : (
        <>
          {groups.map(({ provider, models }) => (
            <ProviderGroup
              key={provider.id}
              provider={provider}
              models={models}
              draft={draft}
              layout={layout}
              dockRole={role}
              onSelectModel={(m) => {
                const same =
                  draft?.provider.id === provider.id &&
                  draft?.model.modelKey === m.modelKey;
                emitDraft({
                  provider,
                  model: m,
                  params: same
                    ? (draft?.params ?? buildModelParams(m))
                    : buildModelParams(m),
                });
              }}
            />
          ))}
          {draft && hasParams && !modelsOnly ? (
            <DynamicParamForm
              variant="panel"
              schema={draft.model.paramsSchema}
              value={draft.params}
              onChange={(next) => {
                if (!draft) return;
                emitDraft({ ...draft, params: next });
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

/* ───────────── 模态弹层 ───────────── */

type Group = {
  provider: CanvasProviderDto;
  models: CanvasProviderModelDto[];
};

type DraftSelection = {
  provider: CanvasProviderDto;
  model: CanvasProviderModelDto;
  params: Record<string, unknown>;
};

function EngineModelModal({
  role,
  groups,
  providerId,
  modelKey,
  params,
  onClose,
  onConfirm,
}: {
  role: GatewayModelRole;
  groups: Group[];
  providerId: string;
  modelKey: string;
  params: Record<string, unknown>;
  onClose: () => void;
  onConfirm: (next: {
    providerId: string;
    modelKey: string;
    params: Record<string, unknown>;
    model: CanvasProviderModelDto;
    provider: CanvasProviderDto;
  }) => void;
}) {
  const [draft, setDraft] = useState<DraftSelection | null>(() =>
    resolveInitialDraft(groups, providerId, modelKey, params),
  );
  const userPickedRef = useRef(false);
  const paramsKey = useMemo(() => JSON.stringify(params), [params]);
  const groupsKey = useMemo(
    () =>
      groups
        .map(
          (g) =>
            `${g.provider.id}:${g.models.map((m) => m.modelKey).join(",")}`,
        )
        .join("|"),
    [groups],
  );

  useModalBodyScrollLock();
  useModalEscapeClose(onClose, { capture: true });

  /** Provider 异步加载完成时补全初始 draft；用户已在弹层内点选后不再覆盖 */
  useEffect(() => {
    if (userPickedRef.current) return;
    setDraft(resolveInitialDraft(groups, providerId, modelKey, params));
  }, [groupsKey, providerId, modelKey, paramsKey]);

  const title = gatewayModelRoleMeta(role as GatewayModelRole).modalTitle;

  const hasParams =
    !!draft?.model.paramsSchema && draft.model.paramsSchema.length > 0;

  const node = (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/70 p-4"
      style={{ zIndex: ENGINE_PICKER_MODAL_Z }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="nodrag nowheel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 shadow-2xl"
        style={{ backgroundColor: ENGINE_PICKER_MODAL_BG }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-white/5 px-5 py-4">
          <p className="flex items-center gap-2 text-[15px] font-medium text-white">
            <Sparkles className="size-4 text-white/55" />
            {title}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="grid size-7 shrink-0 place-items-center rounded-md text-white/60 hover:bg-white/10 hover:text-white"
            aria-label="关闭"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {groups.length === 0 ? (
            <EmptyState role={role} />
          ) : (
            <div className="space-y-5">
              {groups.map(({ provider, models }) => (
                <ProviderGroup
                  key={provider.id}
                  provider={provider}
                  models={models}
                  draft={draft}
                  dockRole={role}
                  onSelectModel={(m) => {
                    userPickedRef.current = true;
                    const same =
                      draft?.provider.id === provider.id &&
                      draft?.model.modelKey === m.modelKey;
                    setDraft({
                      provider,
                      model: m,
                      params: same
                        ? (draft?.params ?? buildModelParams(m))
                        : buildModelParams(m),
                    });
                  }}
                />
              ))}

              {draft && hasParams ? (
                <DynamicParamForm
                  variant="panel"
                  schema={draft.model.paramsSchema}
                  value={draft.params}
                  onChange={(next) =>
                    setDraft((cur) =>
                      cur ? { ...cur, params: next } : cur,
                    )
                  }
                />
              ) : null}
            </div>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-white/5 bg-black/20 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/10 px-3 py-1.5 text-[12px] text-white/80 hover:border-white/30 hover:text-white"
          >
            取消
          </button>
          <button
            type="button"
            disabled={!draft}
            onClick={() => {
              if (!draft) return;
              onConfirm({
                providerId: draft.provider.id,
                modelKey: draft.model.modelKey,
                params: draft.params,
                model: draft.model,
                provider: draft.provider,
              });
            }}
            className="rounded-md bg-white/[0.12] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-white/20 disabled:opacity-50"
          >
            确认
          </button>
        </footer>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}

function resolveInitialDraft(
  groups: Group[],
  providerId: string,
  modelKey: string,
  params: Record<string, unknown>,
): DraftSelection | null {
  if (!providerId || !modelKey) return null;
  for (const g of groups) {
    if (g.provider.id !== providerId) continue;
    const m =
      g.models.find((x) => x.modelKey === modelKey) ??
      g.models.find((x) => sbv1VideoModelFamilyMatches(x.modelKey, modelKey));
    if (m) {
      return {
        provider: g.provider,
        model: m,
        params: buildModelParams(m, params),
      };
    }
  }
  return null;
}

function ProviderGroup({
  provider,
  models,
  draft,
  layout = "grid",
  dockRole,
  onSelectModel,
}: {
  provider: CanvasProviderDto;
  models: CanvasProviderModelDto[];
  draft: DraftSelection | null;
  layout?: "grid" | "list";
  dockRole?: GatewayModelRole;
  onSelectModel: (m: CanvasProviderModelDto) => void;
}) {
  const isPlatformOffering = provider.id === "platform:offering";
  const groupLabel = resolveCanvasProviderGroupLabel(
    provider.id,
    provider.alias,
    dockRole,
  );
  return (
    <section>
      <p className="mb-2 text-[11px] font-medium tracking-wide text-white/45">
        {groupLabel}
      </p>
      <div
        className={
          layout === "list"
            ? "flex flex-col gap-1.5"
            : "grid grid-cols-1 gap-2 sm:grid-cols-2"
        }
      >
        {models.map((m) => {
          const selected =
            draft?.provider.id === provider.id &&
            sbv1VideoModelFamilyMatches(draft.model.modelKey, m.modelKey);
          return (
            <ModelCard
              key={m.id}
              model={m}
              providerKind={isPlatformOffering ? "" : provider.kind}
              selected={selected}
              layout={layout}
              onClick={() => onSelectModel(m)}
            />
          );
        })}
      </div>
    </section>
  );
}

/** 从模型默认参数里取视频时长，作为列表行右侧徽标（如 5s） */
function modelDurationBadge(model: CanvasProviderModelDto): string | null {
  const d = model.defaultParams?.duration;
  const n = typeof d === "number" ? d : Number(d);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `${Math.round(n)}s`;
}

function ModelListRowContent({
  model,
  selected = false,
}: {
  model: CanvasProviderModelDto;
  selected?: boolean;
}) {
  const name = hideKieVendorLabel(model.displayName) || model.modelKey;
  const desc = hideKieVendorLabel(model.description ?? "");
  const badge = modelDurationBadge(model);
  return (
    <span className="flex w-full items-center gap-3">
      <span
        className={[
          "grid size-9 shrink-0 place-items-center rounded-lg border",
          selected
            ? "border-white/40 bg-white/10"
            : "border-white/10 bg-white/[.04]",
        ].join(" ")}
      >
        <Film className="size-[18px] text-white/70" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-medium text-white">
            {name}
          </span>
          {selected ? (
            <span className="grid size-4 shrink-0 place-items-center rounded-full bg-white text-[9px] font-bold text-black">
              ✓
            </span>
          ) : null}
        </span>
        {desc ? (
          <span className="mt-0.5 line-clamp-1 text-[11.5px] text-white/45">
            {desc}
          </span>
        ) : null}
      </span>
      {badge ? (
        <span className="shrink-0 rounded-md bg-white/[.06] px-1.5 py-0.5 text-[11px] tabular-nums text-white/45">
          {badge}
        </span>
      ) : null}
    </span>
  );
}

function ModelCard({
  model,
  providerKind: _providerKind,
  selected,
  layout = "grid",
  onClick,
}: {
  model: CanvasProviderModelDto;
  providerKind: string;
  selected: boolean;
  layout?: "grid" | "list";
  onClick: () => void;
}) {
  const name = hideKieVendorLabel(model.displayName) || model.modelKey;
  const desc = hideKieVendorLabel(model.description ?? "");

  if (layout === "list") {
    return (
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className={[
          "group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
          selected
            ? "bg-white/[.04] text-white"
            : "text-white/80 hover:border-white/20 hover:bg-white/[.03] hover:text-white",
        ].join(" ")}
        style={{
          borderColor: selected
            ? ENGINE_PICKER_SELECTED_BORDER
            : ENGINE_PICKER_UNSELECTED_BORDER,
        }}
      >
        <ModelListRowContent model={model} selected={selected} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={[
        "relative rounded-xl border px-4 py-3 text-left transition",
        selected ? "bg-white/[.04] text-white" : "text-white/75 hover:text-white",
      ].join(" ")}
      style={{
        borderColor: selected
          ? ENGINE_PICKER_SELECTED_BORDER
          : ENGINE_PICKER_UNSELECTED_BORDER,
      }}
    >
      <p className="line-clamp-2 text-[13px] font-medium">
        {name}
      </p>
      {selected ? (
        <span className="absolute right-2 top-2 grid size-4 place-items-center rounded-full bg-white text-[9px] font-bold text-black">
          ✓
        </span>
      ) : null}
    </button>
  );
}

function EmptyState({ role }: { role: GatewayModelRole }) {
  const label = gatewayModelRoleMeta(role).gatewayRole;
  return (
    <div className="grid place-items-center gap-3 px-4 py-10 text-center text-[13px] text-white/70">
      <p>
        还没有可用的
        <span className="font-medium text-white"> {label} </span>
        模型。
      </p>
      <a
        href="/settings/providers"
        className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] text-[var(--canvas-accent)] hover:bg-white/10"
        target="_blank"
        rel="noopener noreferrer"
      >
        <Cog className="size-3" />
        去 Provider 配置 <ExternalLink className="size-3" />
      </a>
    </div>
  );
}
