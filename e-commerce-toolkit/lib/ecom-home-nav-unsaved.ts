/** 首页方格收起跳转前 · 未保存门禁（子页可 register） */

let dirty = false;
let saveFn: (() => Promise<void>) | null = null;

export function registerEcomHomeNavUnsaved(save?: () => Promise<void>) {
  dirty = true;
  saveFn = save ?? null;
}

export function clearEcomHomeNavUnsaved() {
  dirty = false;
  saveFn = null;
}

export function hasEcomHomeNavUnsaved(): boolean {
  return dirty;
}

export async function runEcomHomeNavSave(): Promise<boolean> {
  if (!saveFn) return false;
  await saveFn();
  clearEcomHomeNavUnsaved();
  return true;
}