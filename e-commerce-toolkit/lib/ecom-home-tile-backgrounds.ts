import type { LucideIcon } from "lucide-react";
import {
  Aperture,
  Blocks,
  Box,
  Camera,
  Component,
  Copy,
  Crosshair,
  Film,
  GalleryHorizontal,
  Images,
  ImageIcon,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Megaphone,
  MessageSquareText,
  Move,
  Music2,
  Palette,
  PanelTop,
  Pencil,
  ScanSearch,
  Shirt,
  Smartphone,
  SmilePlus,
  Sprout,
  Tv,
  UserRound,
  Wand2,
} from "lucide-react";

import type { EcomModuleDef } from "@/lib/modules/registry";

/** 每个模块独立 logo，避免重复（首页方格 SSOT） */
const ECOM_HOME_TILE_ICONS: Record<string, LucideIcon> = {
  "product-creation": LayoutGrid,
  "product-image-set": GalleryHorizontal,
  "main-image-hit-replica": Copy,
  "ai-detail-page": Component,
  "detail-page-creation": PanelTop,
  "detail-page-suite": LayoutTemplate,
  "detail-page-suite-replica": Images,
  "detail-page-suite-hit": Crosshair,
  "hand-craft": Box,
  "image-layer": Layers,
  "image-editor": Pencil,
  "media-decompose": ScanSearch,
  "film-pull": Film,
  "seed-video": Sprout,
  "model-shot": Camera,
  "model-tryon": Shirt,
  "storyboard-micro-drama": MessageSquareText,
  "video-motion": Move,
  "video-outfit": Wand2,
  "video-dance-swap": Music2,
  "video-camera": Aperture,
  "video-digital-human": UserRound,
  "video-mirror-selfie": Smartphone,
  ip: Palette,
  poster: ImageIcon,
  vi: SmilePlus,
  promo: Tv,
  ad: Megaphone,
};

function hashModuleId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(31, h) + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** 约 1/4 深色底，其余浅灰底 · 极简黑白 */
export function ecomHomeTileIsDark(moduleId: string): boolean {
  return hashModuleId(moduleId) % 4 === 0;
}

export function ecomHomeTileIcon(module: EcomModuleDef): LucideIcon {
  return ECOM_HOME_TILE_ICONS[module.id] ?? Blocks;
}