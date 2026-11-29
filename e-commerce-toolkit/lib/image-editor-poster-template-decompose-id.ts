/** 海报模板 trackId → 与卖点拆层 API 共用的 10 位 posterId（9 位前补 8，避免与 901… 卖点编号冲突） */
export function posterTemplateDecomposePosterId(trackId: string): string {
  const t = trackId.trim();
  if (!/^\d{9,10}$/.test(t)) return t;
  if (t.length === 10) return t;
  return `8${t}`;
}