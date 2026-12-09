"use client";

import { useEffect, useRef } from "react";
import { Check, Trash2 } from "lucide-react";

import { VtonImageQualityPicker } from "@/components/vton/vton-image-quality-picker";
import { EcomButtonSecondary } from "@/components/ui/ecom-button";
import { EcomRefImageThumb } from "@/components/media/ecom-ref-image-thumb";
import {
  ECOM_VTON_MAX_BATCH_LOOKS,
  VTON_GARMENT_KIND_LABELS,
  VTON_LOOK_KIND_LABELS,
  type VtonFullSetInputMode,
  type VtonGarmentItem,
  type VtonLookKind,
  type VtonLookSpec,
} from "@/lib/vton-types";
import { collectLookDraftGarmentIds } from "@/lib/vton-garment-pool";
import {
  garmentPreviewThumbUrls,
  isFullSetGarmentReady,
  resolveFullSetInputMode,
} from "@/lib/vton-full-set-garment";
import type { VtonModelImageSize } from "@/lib/vton-image-quality";
import { cn } from "@/lib/utils";

type Props = {
  looks: VtonLookSpec[];
  pool: VtonGarmentItem[];
  selectedLookIds: string[];
  onToggleLookSelection: (lookId: string) => void;
  onSelectAllLooks: () => void;
  onClearLookSelection: () => void;
  busy?: boolean;
  disabled?: boolean;
  onChange: (looks: VtonLookSpec[]) => Promise<void>;
  onCartesian?: (topIds: string[], bottomIds: string[]) => Promise<void>;
  modelImageSize?: VtonModelImageSize;
  onModelImageSizeChange?: (size: VtonModelImageSize) => void;
};

type VtonGarmentKind = VtonGarmentItem["kind"];

type GarmentField = "topGarmentId" | "bottomGarmentId" | "onePieceGarmentId" | "fullSetGarmentId";

export type AddLookDraftOpts = {
  fullSetMode?: VtonFullSetInputMode;
};

function newLookId(): string {
  return crypto.randomUUID();
}

function poolGarmentCandidates(
  pool: VtonGarmentItem[],
  kind: VtonGarmentKind,
  opts?: { fullSetMode?: VtonFullSetInputMode; excludeIds?: Set<string> },
): VtonGarmentItem[] {
  let candidates = pool.filter((g) => g.kind === kind);
  if (kind === "full_set") {
    candidates = candidates.filter(isFullSetGarmentReady);
    if (opts?.fullSetMode) {
      candidates = candidates.filter((g) => resolveFullSetInputMode(g) === opts.fullSetMode);
    }
  }
  if (opts?.excludeIds) {
    candidates = candidates.filter((g) => !opts.excludeIds!.has(g.id));
  }
  return candidates;
}

function isGenericGarmentLabel(label: string | undefined): boolean {
  if (!label?.trim()) return true;
  const n = label.trim().toLowerCase();
  return (
    n === "image" ||
    n === "img" ||
    n === "photo" ||
    n === "picture" ||
    /^img[_-]?\d*$/i.test(n) ||
    /^image[_-]?\d*$/i.test(n)
  );
}

function garmentDisplayLabel(g: VtonGarmentItem, kindLabel: string, index: number): string {
  if (!isGenericGarmentLabel(g.label)) return g.label!.trim();
  return `${kindLabel} ${index + 1}`;
}

function defaultGarmentForKind(
  pool: VtonGarmentItem[],
  kind: VtonGarmentKind,
  excludeIds: Set<string> = new Set(),
  opts?: { fullSetMode?: VtonFullSetInputMode },
): string | undefined {
  const candidates = poolGarmentCandidates(pool, kind, { ...opts, excludeIds });
  return candidates[0]?.id;
}

function defaultGarmentIdsForLookKind(
  kind: VtonLookKind,
  pool: VtonGarmentItem[],
  excludeIds: Set<string> = new Set(),
  opts?: AddLookDraftOpts,
): Partial<VtonLookSpec> {
  if (kind === "two_piece") {
    return {
      topGarmentId: defaultGarmentForKind(pool, "top", excludeIds),
      bottomGarmentId: defaultGarmentForKind(pool, "bottom", excludeIds),
      onePieceGarmentId: undefined,
      fullSetGarmentId: undefined,
    };
  }
  if (kind === "one_piece") {
    return {
      onePieceGarmentId: defaultGarmentForKind(pool, "one_piece", excludeIds),
      topGarmentId: undefined,
      bottomGarmentId: undefined,
      fullSetGarmentId: undefined,
    };
  }
  if (kind === "full_set") {
    return {
      fullSetGarmentId: defaultGarmentForKind(pool, "full_set", excludeIds, opts),
      topGarmentId: undefined,
      bottomGarmentId: undefined,
      onePieceGarmentId: undefined,
    };
  }
  if (kind === "top_only") {
    return {
      topGarmentId: defaultGarmentForKind(pool, "top", excludeIds),
      bottomGarmentId: undefined,
      onePieceGarmentId: undefined,
      fullSetGarmentId: undefined,
    };
  }
  return {
    bottomGarmentId: defaultGarmentForKind(pool, "bottom", excludeIds),
    topGarmentId: undefined,
    onePieceGarmentId: undefined,
    fullSetGarmentId: undefined,
  };
}

function pickUniqueGarment(
  look: VtonLookSpec,
  field: GarmentField,
  kind: VtonGarmentKind,
  pool: VtonGarmentItem[],
  used: Set<string>,
): string | undefined {
  const candidates = poolGarmentCandidates(pool, kind);
  if (candidates.length === 0) return undefined;

  const current = look[field];
  if (current && candidates.some((g) => g.id === current) && !used.has(current)) {
    used.add(current);
    return current;
  }

  const next = candidates.find((g) => !used.has(g.id)) ?? candidates[0];
  if (next) used.add(next.id);
  return next?.id;
}

/** 同一服装不被多套搭配重复占用；池子新增条目时自动补全未分配的搭配。 */
export function assignUniqueGarments(
  looks: VtonLookSpec[],
  pool: VtonGarmentItem[],
): VtonLookSpec[] | null {
  const used = new Set<string>();
  let changed = false;
  const next = looks.map((look) => {
    const row = { ...look };

    const apply = (field: GarmentField, kind: VtonGarmentKind) => {
      const picked = pickUniqueGarment(row, field, kind, pool, used);
      if (picked !== row[field]) {
        changed = true;
        row[field] = picked;
      }
    };

    if (look.kind === "two_piece") {
      apply("topGarmentId", "top");
      apply("bottomGarmentId", "bottom");
      row.onePieceGarmentId = undefined;
      row.fullSetGarmentId = undefined;
    } else if (look.kind === "one_piece") {
      apply("onePieceGarmentId", "one_piece");
      row.topGarmentId = undefined;
      row.bottomGarmentId = undefined;
      row.fullSetGarmentId = undefined;
    } else if (look.kind === "full_set") {
      apply("fullSetGarmentId", "full_set");
      row.topGarmentId = undefined;
      row.bottomGarmentId = undefined;
      row.onePieceGarmentId = undefined;
    } else if (look.kind === "top_only") {
      apply("topGarmentId", "top");
      row.bottomGarmentId = undefined;
      row.onePieceGarmentId = undefined;
      row.fullSetGarmentId = undefined;
    } else {
      apply("bottomGarmentId", "bottom");
      row.topGarmentId = undefined;
      row.onePieceGarmentId = undefined;
      row.fullSetGarmentId = undefined;
    }

    return row;
  });

  return changed ? next : null;
}

/** 新增一条搭配行并尽量自动分配服装池条目 */
export function appendLookDraft(
  looks: VtonLookSpec[],
  pool: VtonGarmentItem[],
  kind: VtonLookKind,
  opts?: AddLookDraftOpts,
): VtonLookSpec[] {
  if (looks.length >= ECOM_VTON_MAX_BATCH_LOOKS) return looks;
  const look: VtonLookSpec = {
    id: newLookId(),
    kind,
    label: `${VTON_LOOK_KIND_LABELS[kind]} ${looks.length + 1}`,
    ...defaultGarmentIdsForLookKind(kind, pool, collectLookDraftGarmentIds(looks), opts),
  };
  return assignUniqueGarments([...looks, look], pool) ?? [...looks, look];
}

function looksGarmentSignature(looks: VtonLookSpec[]): string {
  return looks
    .map(
      (l) =>
        `${l.id}:${l.kind}:${l.topGarmentId ?? ""}:${l.bottomGarmentId ?? ""}:${l.onePieceGarmentId ?? ""}:${l.fullSetGarmentId ?? ""}`,
    )
    .join("|");
}

function poolSignature(pool: VtonGarmentItem[]): string {
  return pool.map((g) => `${g.id}:${g.kind}`).join("|");
}

function cycleGarmentId(currentId: string | undefined, options: VtonGarmentItem[]): string {
  if (options.length === 0) return "";
  if (options.length === 1) return options[0]!.id;
  const idx = options.findIndex((g) => g.id === currentId);
  return options[(idx + 1) % options.length]!.id;
}

export function VtonLookComposer({
  looks,
  pool,
  selectedLookIds,
  onToggleLookSelection,
  onSelectAllLooks,
  onClearLookSelection,
  busy,
  disabled,
  onChange,
  onCartesian,
  modelImageSize,
  onModelImageSizeChange,
}: Props) {
  const selectedSet = new Set(selectedLookIds);
  const allSelected = looks.length > 0 && looks.every((l) => selectedSet.has(l.id));
  const tops = pool.filter((g) => g.kind === "top");
  const bottoms = pool.filter((g) => g.kind === "bottom");
  const lastAutoFixRef = useRef<string>("");

  useEffect(() => {
    const fixed = assignUniqueGarments(looks, pool);
    if (!fixed) return;
    const sig = looksGarmentSignature(fixed);
    if (sig === lastAutoFixRef.current) return;
    lastAutoFixRef.current = sig;
    void onChange(fixed);
  }, [looks, pool, onChange]);

  async function commitLooks(next: VtonLookSpec[]) {
    const fixed = assignUniqueGarments(next, pool) ?? next;
    lastAutoFixRef.current = looksGarmentSignature(fixed);
    await onChange(fixed);
  }

  async function addLook(kind: VtonLookKind, opts?: AddLookDraftOpts) {
    const next = appendLookDraft(looks, pool, kind, opts);
    if (next.length === looks.length) return;
    await commitLooks(next);
  }

  async function updateLook(id: string, patch: Partial<VtonLookSpec>) {
    await commitLooks(looks.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  async function changeLookKind(id: string, kind: VtonLookKind) {
    const others = looks.filter((l) => l.id !== id);
    await commitLooks(
      looks.map((l) =>
        l.id === id
          ? {
              ...l,
              kind,
              ...defaultGarmentIdsForLookKind(kind, pool, collectLookDraftGarmentIds(others)),
            }
          : l,
      ),
    );
  }

  async function removeLook(id: string) {
    await commitLooks(looks.filter((l) => l.id !== id));
  }

  function garmentOptions(kind: VtonGarmentKind) {
    return pool.filter((g) => g.kind === kind);
  }

  return (
    <section className="space-y-3 rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-[var(--ecom-ink)]">搭配编排</h3>
          <p className="text-[11px] text-[var(--ecom-muted)]">
            已添加 {looks.length}/{ECOM_VTON_MAX_BATCH_LOOKS} 套
            {looks.length > 0 ? (
              <>
                {" · "}
                已选 {selectedLookIds.length} 套
                {!allSelected ? (
                  <button
                    type="button"
                    className="ml-1 text-[var(--ecom-primary)] hover:underline disabled:opacity-50"
                    disabled={busy || disabled}
                    onClick={onSelectAllLooks}
                  >
                    全选
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ml-1 text-[var(--ecom-primary)] hover:underline disabled:opacity-50"
                    disabled={busy || disabled}
                    onClick={onClearLookSelection}
                  >
                    清空
                  </button>
                )}
              </>
            ) : null}
          </p>
        </div>
        {modelImageSize && onModelImageSizeChange ? (
          <VtonImageQualityPicker
            value={modelImageSize}
            onChange={onModelImageSizeChange}
            disabled={busy || disabled}
            className="justify-self-center"
          />
        ) : (
          <span aria-hidden className="justify-self-center" />
        )}
        <div className="flex justify-end">
          {onCartesian && tops.length > 0 && bottoms.length > 0 ? (
            <EcomButtonSecondary
              type="button"
              size="sm"
              disabled={busy || disabled}
              onClick={() => void onCartesian(tops.map((t) => t.id), bottoms.map((b) => b.id))}
            >
              上×下组合
            </EcomButtonSecondary>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        {looks.map((look, idx) => (
          <div
            key={look.id}
            className={cn(
              "flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5",
              selectedSet.has(look.id)
                ? "border-[var(--ecom-outline-border)] bg-[var(--ecom-content-selected-bg)]"
                : "border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)]",
            )}
          >
            <button
              type="button"
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                selectedSet.has(look.id)
                  ? "border-[var(--ecom-outline-border)] bg-[var(--ecom-primary)] text-white"
                  : "border-[#c7c7cc] bg-white text-transparent hover:border-[var(--ecom-outline-border)]",
                (busy || disabled) && "pointer-events-none opacity-40",
              )}
              disabled={busy || disabled}
              aria-label={selectedSet.has(look.id) ? "取消选择搭配" : "选择搭配"}
              aria-pressed={selectedSet.has(look.id)}
              onClick={() => onToggleLookSelection(look.id)}
            >
              <Check className="h-3 w-3" strokeWidth={3} />
            </button>
            <span className="text-[11px] font-medium text-[var(--ecom-muted)]">#{idx + 1}</span>
            <select
              className="rounded border border-[var(--ecom-divider)] bg-white px-2 py-1 text-[11px]"
              value={look.kind}
              disabled={busy || disabled}
              onChange={(e) => void changeLookKind(look.id, e.target.value as VtonLookKind)}
            >
              {(Object.keys(VTON_LOOK_KIND_LABELS) as VtonLookKind[]).map((k) => (
                <option key={k} value={k}>
                  {VTON_LOOK_KIND_LABELS[k]}
                </option>
              ))}
            </select>

            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
              {(look.kind === "two_piece" || look.kind === "top_only") && (
                <GarmentSlotField
                  label={VTON_GARMENT_KIND_LABELS.top}
                  value={look.topGarmentId}
                  options={garmentOptions("top")}
                  disabled={busy || disabled}
                  onChange={(id) => void updateLook(look.id, { topGarmentId: id })}
                />
              )}

              {(look.kind === "two_piece" || look.kind === "bottom_only") && (
                <GarmentSlotField
                  label={VTON_GARMENT_KIND_LABELS.bottom}
                  value={look.bottomGarmentId}
                  options={garmentOptions("bottom")}
                  disabled={busy || disabled}
                  onChange={(id) => void updateLook(look.id, { bottomGarmentId: id })}
                />
              )}

              {look.kind === "one_piece" && (
                <GarmentSlotField
                  label={VTON_GARMENT_KIND_LABELS.one_piece}
                  value={look.onePieceGarmentId}
                  options={garmentOptions("one_piece")}
                  disabled={busy || disabled}
                  onChange={(id) => void updateLook(look.id, { onePieceGarmentId: id })}
                />
              )}

              {look.kind === "full_set" && (
                <GarmentSlotField
                  label={VTON_GARMENT_KIND_LABELS.full_set}
                  value={look.fullSetGarmentId}
                  options={garmentOptions("full_set")}
                  disabled={busy || disabled}
                  onChange={(id) => void updateLook(look.id, { fullSetGarmentId: id })}
                />
              )}
            </div>

            <button
              type="button"
              className={cn(
                "ml-auto rounded p-1 text-[var(--ecom-subtle)] hover:bg-[#ffecec] hover:text-[#ff3b30]",
                (busy || disabled) && "pointer-events-none opacity-40",
              )}
              disabled={busy || disabled}
              onClick={() => void removeLook(look.id)}
              aria-label="删除搭配"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {looks.length === 0 ? (
          <p className="py-4 text-center text-[11px] text-[var(--ecom-subtle)]">请添加至少 1 套搭配后再试衣</p>
        ) : null}
      </div>
    </section>
  );
}

function GarmentPreviewThumbs({ garment, alt }: { garment: VtonGarmentItem; alt: string }) {
  const urls = garmentPreviewThumbUrls(garment);
  if (urls.length === 0) return null;

  const thumbClass = cn("rounded-lg [&>div]:rounded-lg [&>div]:border-[var(--ecom-outline-border)]");

  if (urls.length === 1) {
    return (
      <EcomRefImageThumb src={urls[0]!} alt={alt} size={64} className={thumbClass} />
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      {urls.map((url, index) => (
        <EcomRefImageThumb
          key={url}
          src={url}
          alt={`${alt} · ${index === 0 ? "上装" : "下装"}`}
          size={48}
          className={thumbClass}
        />
      ))}
    </div>
  );
}

function GarmentSlotField({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value?: string;
  options: VtonGarmentItem[];
  disabled?: boolean;
  onChange: (id: string) => void;
}) {
  const selected = options.find((g) => g.id === value);
  const selectedIndex = selected ? options.findIndex((g) => g.id === selected.id) : -1;
  const displayName =
    selected && selectedIndex >= 0
      ? garmentDisplayLabel(selected, label, selectedIndex)
      : label;

  if (options.length === 0) {
    return <p className="text-[10px] text-[var(--ecom-subtle)]">请先在服装池上传{label}</p>;
  }

  const canCycle = options.length > 1 && !disabled;

  const thumb = selected ? (
    <GarmentPreviewThumbs garment={selected} alt={displayName} />
  ) : null;

  return (
    <div className="flex items-center gap-2">
      {selected && thumb ? (
        canCycle ? (
          <button
            type="button"
            disabled={disabled}
            title={`${displayName} · 点击切换`}
            className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ecom-primary)]/40"
            onClick={() => onChange(cycleGarmentId(value, options))}
          >
            {thumb}
          </button>
        ) : (
          thumb
        )
      ) : (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--ecom-border-soft)] bg-white text-[10px] text-[var(--ecom-subtle)]">
          未选
        </div>
      )}
      {selected ? (
        <span className="text-[10px] text-[var(--ecom-muted)]">
          {displayName}
          {canCycle ? <span className="ml-1 text-[var(--ecom-primary)]">点击切换</span> : null}
        </span>
      ) : null}
    </div>
  );
}
