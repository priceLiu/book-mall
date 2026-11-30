import { ImageEditorStudio } from "@/components/image-editor/image-editor-studio";

export const metadata = {
  title: "图片编辑",
};

export default function ImageEditorPage() {
  return <ImageEditorStudio workspace="image" />;
}