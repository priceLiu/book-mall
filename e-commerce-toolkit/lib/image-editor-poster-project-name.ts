export function generateImageEditorPosterProjectName(templateLabel: string): string {
  const base =
    templateLabel
      .trim()
      .replace(/[^\w\u4e00-\u9fff-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 28) || "海报";
  const d = new Date();
  const stamp = [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
    String(d.getHours()).padStart(2, "0"),
    String(d.getMinutes()).padStart(2, "0"),
  ].join("");
  return `${base}-${stamp}`;
}

export function normalizePosterProjectNameInput(value: string): string {
  return value.trim().slice(0, 64);
}