import type { EcomCopyOverlayLayer } from "@private/ecom-copy-overlay";

import {
  IMAGE_EDITOR_TEXT_PLACEHOLDER,
  imageEditorLayerInspectorKind,
  isTextGrouped,
  posterLayerEditableCopy,
  type ImageEditorTextLayerExtras,
} from "@/lib/image-editor-text";

export type ImageEditorLayerPanelRow = {
  key: string;
  label: string;
  selectId: string | null;
  active: boolean;
  imageSrc?: string;
  color?: string;
  bg?: string;
};

function layerPieceLabel(layer: EcomCopyOverlayLayer, extras?: ImageEditorTextLayerExtras): string {
  const text = layer.text.trim();
  const named = text && text !== IMAGE_EDITOR_TEXT_PLACEHOLDER ? text : "";
  if (extras?.posterUnderlay) return "参考底图";
  if (imageEditorLayerInspectorKind(extras) === "image") {
    return extras?.decomposeRole === "background" ? "背景" : "图片";
  }
  const copy = posterLayerEditableCopy(extras);
  if (copy) return copy;
  if (extras?.decomposeRole === "text") return extras.decomposeText || extras.decomposeName || named || "文字";
  if (extras?.role === "decor") return named || "装饰";
  return named || text || "文字";
}

/** 底栏「图层管理」与海报右栏列表共用 */
export function buildImageEditorLayerPanelRows(
  layers: EcomCopyOverlayLayer[],
  extras: Record<string, ImageEditorTextLayerExtras>,
  selectedIds: string[],
  baseSrc: string | null,
): ImageEditorLayerPanelRow[] {
  const selected = new Set(selectedIds);
  const seen = new Set<string>();
  const rows: ImageEditorLayerPanelRow[] = [];
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i];
    if (!layer || seen.has(layer.id)) continue;
    const extra = extras[layer.id];
    const grouped = Boolean(extra?.groupId) && extra?.grouped !== false;
    if (grouped && extra?.groupId) {
      const members = layers.filter((item) => {
        const itemExtra = extras[item.id];
        return itemExtra?.groupId === extra.groupId && itemExtra.grouped !== false;
      });
      for (const member of members) seen.add(member.id);
      const labelLayer =
        members.find((item) => extras[item.id]?.role === "label" && item.text.trim()) ??
        members.find(
          (item) =>
            item.text.trim() &&
            item.text.trim() !== IMAGE_EDITOR_TEXT_PLACEHOLDER &&
            !extras[item.id]?.posterSrc,
        ) ??
        members[0];
      const poster = [...members].reverse().find((item) => extras[item.id]?.posterSrc);
      if (!labelLayer) continue;
      rows.push({
        key: extra.groupId,
        label: layerPieceLabel(labelLayer, extras[labelLayer.id]),
        selectId: labelLayer.id,
        active: members.some((item) => selected.has(item.id)),
        imageSrc: poster ? extras[poster.id]?.posterSrc : undefined,
        color: labelLayer.color,
        bg: labelLayer.textBgEnabled ? labelLayer.textBgColor : undefined,
      });
      continue;
    }
    seen.add(layer.id);
    rows.push({
      key: layer.id,
      label: layerPieceLabel(layer, extra),
      selectId: layer.id,
      active: selected.has(layer.id),
      imageSrc: extra?.posterSrc,
      color: layer.color,
      bg: layer.textBgEnabled ? layer.textBgColor : undefined,
    });
  }
  if (baseSrc) {
    rows.push({
      key: "base-image",
      label: "主图",
      selectId: null,
      active: selectedIds.length === 0,
      imageSrc: baseSrc,
    });
  }
  return rows;
}

/** 海报右栏 / 底栏图层列表：与中栏选中态一致（含组合图层任一成员被选中） */
export function imageEditorLayerPanelRowSelected(
  row: ImageEditorLayerPanelRow,
  layers: EcomCopyOverlayLayer[],
  extras: Record<string, ImageEditorTextLayerExtras>,
  selectedLayerId: string | null,
  selectionIds: string[],
): boolean {
  if (row.active) return true;
  if (!row.selectId) return false;
  const ids = selectionIds.length ? selectionIds : selectedLayerId ? [selectedLayerId] : [];
  if (ids.includes(row.selectId)) return true;
  const anchorExtra = extras[row.selectId];
  const groupId = anchorExtra?.groupId;
  if (groupId && isTextGrouped(anchorExtra)) {
    const memberIds = layers
      .filter((layer) => extras[layer.id]?.groupId === groupId && extras[layer.id]?.grouped !== false)
      .map((layer) => layer.id);
    return ids.some((id) => memberIds.includes(id));
  }
  return false;
}