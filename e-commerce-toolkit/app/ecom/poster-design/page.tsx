import { ImageEditorStudio } from "@/components/image-editor/image-editor-studio";

export const metadata = {
  title: "海报设计",
};

export default function PosterDesignPage() {
  return <ImageEditorStudio workspace="poster" />;
}