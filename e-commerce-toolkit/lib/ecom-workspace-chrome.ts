/**
 * 工作台主内容区壳层（与图片编辑 / globals.css 奶油色系一致）。
 * 页面底：--ecom-workspace-bg；卡片/顶栏：--ecom-cream。
 */

/** 主内容列根容器（占满 EcomWorkspaceLayout main） */
export const ECOM_WORKSPACE_SHELL_CLASS =
  "flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--ecom-workspace-bg)]";

/** 无助手 fullWidth 时占满高度的变体 */
export const ECOM_WORKSPACE_SHELL_FLEX_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--ecom-workspace-bg)]";

/** 顶栏：项目标题 + 图标工具条 */
export const ECOM_WORKSPACE_HEADER_CLASS =
  "shrink-0 border-b border-[var(--ecom-divider)] bg-[var(--ecom-cream)] px-5 py-3 shadow-[0_1px_0_0_rgba(0,0,0,0.04)]";

export const ECOM_WORKSPACE_HEADER_COMPACT_CLASS =
  "shrink-0 border-b border-[var(--ecom-divider)] bg-[var(--ecom-cream)] px-4 py-3 shadow-[0_1px_0_0_rgba(0,0,0,0.04)]";

/** 顶栏下二级条（参考图区等） */
export const ECOM_WORKSPACE_SUBHEADER_CLASS =
  "border-b border-[var(--ecom-divider)] bg-[var(--ecom-cream)] px-4 py-3";

/** 内容区可滚动 padding */
export const ECOM_WORKSPACE_SCROLL_BODY_CLASS =
  "ecom-scrollbar-thin min-h-0 flex-1 overflow-y-auto p-4 md:p-6";

/** 区块卡片（StepSection / 侧栏分组） */
export const ECOM_WORKSPACE_CARD_CLASS =
  "rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)]";

export const ECOM_WORKSPACE_CARD_PAD_CLASS = `${ECOM_WORKSPACE_CARD_CLASS} p-4`;

export const ECOM_WORKSPACE_CARD_PAD_SM_CLASS = `${ECOM_WORKSPACE_CARD_CLASS} px-3 py-3`;

/** 表单控件底（奶油区内仍可用白底_input，见组件内联） */
export const ECOM_WORKSPACE_MUTED_PANEL_CLASS =
  "rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream-muted)]/35 p-4";

/** 出图槽 / 预览格内底（ re-export 便于布局壳引用） */
export { ECOM_WORKSPACE_MEDIA_WELL_BG_CLASS } from "@/lib/ecom-workspace-result-grid";