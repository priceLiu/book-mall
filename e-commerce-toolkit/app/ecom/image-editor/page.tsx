import { ImageEditorStudioEntry } from "@/components/image-editor/image-editor-studio-entry";

export const metadata = {
  title: "图片编辑",
};

export default function ImageEditorPage() {
  return (
    <ImageEditorStudioEntry
      key="ecom-image-editor"
      workspace="image"
      loadingLabel="加载图片编辑…"
    />
  );
}