"use client";

import { useMemo } from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import type { StoryModelCapability } from "@/lib/canvas/story-model-capabilities";
import {
  collectLibtvDockEngineModels,
  resolveLibtvDockEngineModelDisplayName,
} from "@/lib/canvas/libtv-dock-engine-models";
import { groupLibtvDockEngineModelsByProvider } from "@/lib/canvas/gateway-dock-provider-groups";
import { hideKieVendorLabel, type GatewayModelRole } from "@/lib/canvas/gateway-model-role";
import { formatGatewayModelTypeLabelLine } from "@/lib/canvas/gateway-model-type-labels";
import type { CanvasProviderDto, CanvasProviderModelDto } from "@/lib/canvas-providers-api";
import { useUserProviders } from "@/lib/canvas/use-user-providers";
import { useLibtvDockToolbarMetrics } from "@/lib/canvas/use-libtv-dock-toolbar-metrics";
import {
  Sbv1ToolbarDropdown,
  useSbv1ToolbarAnchor,
} from "./sbv1/sbv1-toolbar-anchor-popover";
import { useModelTemplateCatalog } from "@/lib/canvas/use-model-template-catalog";
import { resolveDockAllowedModelKeys } from "@/lib/canvas/resolve-dock-allowed-model-keys";
import { sbv1VideoModelFamilyMatches } from "@/lib/canvas/sbv1-video-model-families";
import {
  LIBTV_DOCK_MODEL_POPOVER_CLASS,
  LIBTV_DOCK_PICKER_CHECK_CLASS,
  libtvDockModelItemClassName,
} from "./libtv-dock-picker-chrome";

export type LibtvDockEngineModelPickerProps = {
  role: GatewayModelRole;
  providerId: string;
  modelKey: string;
  allowedModelKeys?: readonly string[];
  /** 场景模板：静态目录有绑定时优先用 resolved.modelKey */
  sceneTemplateId?: string;
  providerIds?: readonly string[];
  requiredCapabilities?: StoryModelCapability[];
  externalProviders?: CanvasProviderDto[];
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 嵌在屏幕底部弹层 footer 时传 above，避免下拉被 Dock 挡住 */
  dropdownPlacement?: import("./sbv1/sbv1-toolbar-anchor-popover").Sbv1ToolbarDropdownPlacement;
  onSelect: (next: {
    providerId: string;
    modelKey: string;
    model: CanvasProviderModelDto;
  }) => void;
};

/** 浮动 Dock · 模型锚点 Popover（Gateway 列表 · 即时生效） */
export function LibtvDockEngineModelPicker({
  role,
  providerId,
  modelKey,
  allowedModelKeys,
  sceneTemplateId,
  providerIds,
  requiredCapabilities,
  externalProviders,
  disabled,
  open: controlledOpen,
  onOpenChange,
  dropdownPlacement = "auto",
  onSelect,
}: LibtvDockEngineModelPickerProps) {
  const { providers: hookProviders } = useUserProviders();
  const providers = externalProviders ?? hookProviders;
  const { catalog } = useModelTemplateCatalog();
  const { anchorRef, open: internalOpen, setOpen: setInternalOpen, rect } =
    useSbv1ToolbarAnchor(controlledOpen);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const { fontPx, minHeightPx, chevronPx } = useLibtvDockToolbarMetrics();

  const effectiveAllowed = useMemo(
    () =>
      resolveDockAllowedModelKeys({
        sceneTemplateId,
        catalog,
        allowedModelKeys,
      }),
    [sceneTemplateId, catalog, allowedModelKeys],
  );

  const modelGroups = useMemo(() => {
    const flat = collectLibtvDockEngineModels(providers, {
      role,
      allowedModelKeys: effectiveAllowed,
      providerIds,
      requiredCapabilities,
    });
    return groupLibtvDockEngineModelsByProvider(flat, role);
  }, [providers, role, effectiveAllowed, providerIds, requiredCapabilities]);

  const label = resolveLibtvDockEngineModelDisplayName(modelKey, providers);
  const selectedKey = modelKey.trim();
  const selectedProvider = providerId.trim();

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        disabled={disabled}
        title={label}
        className="nodrag flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-2 text-white hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
        style={{ fontSize: fontPx, minHeight: minHeightPx }}
        onClick={() => setOpen(!open)}
      >
        <Sparkles className="size-3.5 shrink-0 text-white/55" />
        <span className="whitespace-nowrap">{label}</span>
        <ChevronDown
          className="shrink-0 opacity-45"
          style={{ width: chevronPx, height: chevronPx }}
        />
      </button>
      <Sbv1ToolbarDropdown
        open={open}
        setOpen={setOpen}
        rect={rect}
        placement={dropdownPlacement}
        estimatedHeight={360}
        containScroll
        fillHeight
        className={`${LIBTV_DOCK_MODEL_POPOVER_CLASS} flex min-h-0 flex-col overflow-hidden`}
      >
        <p className="shrink-0 px-3 pb-1.5 pt-0.5 text-[13px] font-medium text-white/75">
          选择模型
        </p>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1.5 pb-1">
          {modelGroups.map((group) => (
            <section key={group.providerId}>
              <p className="sticky top-0 z-[1] bg-[#1c1c1e] px-2 py-1 text-[10px] font-medium tracking-wide text-white/45">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ providerId: pid, model }) => {
                  const selected =
                    selectedProvider === pid &&
                    sbv1VideoModelFamilyMatches(selectedKey, model.modelKey);
                  const displayName = hideKieVendorLabel(
                    model.displayName || model.modelKey,
                  );
                  return (
                    <button
                      key={`${pid}:${model.modelKey}`}
                      type="button"
                      className={libtvDockModelItemClassName(selected)}
                      onClick={() => {
                        onSelect({
                          providerId: pid,
                          modelKey: model.modelKey,
                          model,
                        });
                        setOpen(false);
                      }}
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-white/[0.06] text-[10px] font-semibold text-white/70">
                        {displayName.slice(0, 1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-white">
                          {displayName}
                        </span>
                        <span className="block truncate text-[10px] text-white/40">
                          {formatGatewayModelTypeLabelLine({
                            modelKey: model.modelKey,
                            role: model.role,
                          })}
                        </span>
                      </span>
                      {selected ? (
                        <Check className={LIBTV_DOCK_PICKER_CHECK_CLASS} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </Sbv1ToolbarDropdown>
    </>
  );
}
