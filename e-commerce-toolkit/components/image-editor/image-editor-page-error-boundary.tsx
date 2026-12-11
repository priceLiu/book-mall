"use client";

import React from "react";

type Props = { children: React.ReactNode };

type State = { error: Error | null };

export class ImageEditorPageErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full min-h-[40vh] flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-sm font-medium text-[var(--ecom-ink)]">编辑器加载失败</p>
          <p className="max-w-md text-xs text-[#86868b]">{this.state.error.message}</p>
          <button
            type="button"
            className="text-sm font-medium text-[var(--ecom-brand-orange)] underline-offset-2 hover:underline"
            onClick={() => window.location.reload()}
          >
            刷新页面
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}