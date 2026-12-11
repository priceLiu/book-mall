import { ImageEditorStudioEntry } from "@/components/image-editor/image-editor-studio-entry";

export const metadata = {
  title: "海报设计",
};

export default function PosterDesignPage() {
  return (
    <ImageEditorStudioEntry
      key="ecom-poster-design"
      workspace="poster"
      loadingLabel="加载海报设计…"
    />
  );
}