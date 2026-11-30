import type { ImageEditorTextDocument } from "@/lib/image-editor-text";

export function cloneImageEditorTextDocument(doc: ImageEditorTextDocument): ImageEditorTextDocument {
  return JSON.parse(JSON.stringify(doc)) as ImageEditorTextDocument;
}

export function pushImageEditorTextHistory(
  stack: ImageEditorTextDocument[],
  idx: number,
  doc: ImageEditorTextDocument,
  maxSteps: number,
): { stack: ImageEditorTextDocument[]; idx: number } {
  const snap = cloneImageEditorTextDocument(doc);
  const head = stack[idx];
  if (head && JSON.stringify(head) === JSON.stringify(snap)) {
    return { stack, idx };
  }
  let nextIdx = idx + 1;
  let next = [...stack.slice(0, nextIdx), snap];
  const cap = maxSteps + 1;
  if (next.length > cap) {
    const drop = next.length - cap;
    next = next.slice(drop);
    nextIdx -= drop;
  }
  return { stack: next, idx: nextIdx };
}