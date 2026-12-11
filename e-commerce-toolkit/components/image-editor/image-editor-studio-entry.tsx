"use client";

import { Suspense } from "react";

import {
  ImageEditorStudio,
  type ImageEditorWorkspace,
} from "@/components/image-editor/image-editor-studio";
import { ImageEditorPageErrorBoundary } from "@/components/image-editor/image-editor-page-error-boundary";

function ImageEditorStudioFallback({ label }: { label: string }) {
  return (
    <div className="flex h-full min-h-[40vh] items-center justify-center text-sm text-[#86868b]">
      {label}
    </div>
  );
}

export function ImageEditorStudioEntry({
  workspace,
  loadingLabel,
}: {
  workspace: ImageEditorWorkspace;
  loadingLabel: string;
}) {
  return (
    <ImageEditorPageErrorBoundary>
      <Suspense fallback={<ImageEditorStudioFallback label={loadingLabel} />}>
        <ImageEditorStudio workspace={workspace} />
      </Suspense>
    </ImageEditorPageErrorBoundary>
  );
}