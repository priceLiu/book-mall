/** 选模列表按展示名排序：Nano Banana 2 在 Nano Banana 3 之前。 */
function normalizeModelSortName(name: string): string {
  return name
    .replace(/\(kie\)/gi, "")
    .replace(/[-_./]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compareModelDisplayName(a: string, b: string): number {
  return normalizeModelSortName(a).localeCompare(normalizeModelSortName(b), "zh-CN", {
    numeric: true,
    sensitivity: "base",
  });
}
