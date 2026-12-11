import { EcomWorkspaceLayout } from "@/components/layout/ecom-workspace-layout";

/** 已登录用户访问 `/`：方格入口由 EcomHomeLauncherChrome 覆盖渲染 */
export function EcomHomeLoggedIn() {
  return (
    <EcomWorkspaceLayout fullWidth contentClassName="!overflow-visible">
      <div className="h-full min-h-0" aria-hidden />
    </EcomWorkspaceLayout>
  );
}