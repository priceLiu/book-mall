import {
  CircleDashed,
  Droplets,
  Eraser,
  Expand,
  Files,
  LayoutTemplate,
  Plus,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Type,
  UserRound,
  Wand2,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { ImageEditorToolId } from "@/lib/image-editor-types";

/** 与 `ImageEditorToolRail` 左轨一致（顺序、图标） */
/** 海报设计左轨（默认「页面」，点「模板」切到筛选） */
export const IMAGE_EDITOR_POSTER_TOOL_RAIL: Array<{ id: ImageEditorToolId; label: string; icon: LucideIcon }> = [
  { id: "pages", label: "页面", icon: Files },
  { id: "templates", label: "模板", icon: LayoutTemplate },
  { id: "add", label: "添加", icon: Plus },
  { id: "adjust", label: "调整", icon: SlidersHorizontal },
  { id: "text", label: "文字", icon: Type },
  { id: "erase", label: "消除笔", icon: Eraser },
  { id: "cutout", label: "抠图", icon: CircleDashed },
  { id: "hd", label: "变清晰", icon: Sparkles },
  { id: "color", label: "调色", icon: Wand2 },
  { id: "assets", label: "我的", icon: UserRound },
  { id: "more", label: "基础工具", icon: Wrench },
];

export const IMAGE_EDITOR_TOOL_RAIL: Array<{ id: ImageEditorToolId; label: string; icon: LucideIcon }> = [
  { id: "add", label: "添加", icon: Plus },
  { id: "adjust", label: "调整", icon: SlidersHorizontal },
  { id: "text", label: "文字", icon: Type },
  { id: "erase", label: "消除笔", icon: Eraser },
  { id: "cutout", label: "抠图", icon: CircleDashed },
  { id: "hd", label: "变清晰", icon: Sparkles },
  { id: "color", label: "调色", icon: Wand2 },
  { id: "assets", label: "我的", icon: UserRound },
  { id: "more", label: "基础工具", icon: Wrench },
];

function railIcon(id: ImageEditorToolId): LucideIcon {
  const hit = IMAGE_EDITOR_TOOL_RAIL.find((t) => t.id === id);
  return hit?.icon ?? Wrench;
}

/** 素材右栏 2×4 快捷入口（图标对齐左轨 / 同模块面板） */
export const IMAGE_EDITOR_STICKER_INSPECTOR_SHORTCUTS: Array<{ label: string; icon: LucideIcon }> = [
  { label: "裁剪", icon: railIcon("adjust") },
  { label: "调色", icon: railIcon("color") },
  { label: "抠图", icon: railIcon("cutout") },
  { label: "滤镜", icon: Droplets },
  { label: "消除笔", icon: railIcon("erase") },
  { label: "蒙版", icon: Shapes },
  { label: "扩图", icon: Expand },
  { label: "更多", icon: railIcon("more") },
];