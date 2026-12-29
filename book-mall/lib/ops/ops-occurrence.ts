export function normalizeOccurrenceKey(value: unknown) {
  return String(value ?? "").trim().slice(0, 500);
}

export function shouldIncrementOccurrence(lastKey: string, nextKey: string) {
  const next = normalizeOccurrenceKey(nextKey);
  if (!next) return false;
  return normalizeOccurrenceKey(lastKey) !== next;
}

export function nextOccurrenceCount(input: {
  existingCount: number;
  lastKey: string;
  nextKey: string;
  reportedCount?: number;
}) {
  const existing = Math.max(1, Number(input.existingCount) || 1);
  const reported = Number(input.reportedCount);
  if (Number.isFinite(reported) && reported > 0) {
    return Math.max(existing, Math.round(reported));
  }
  return shouldIncrementOccurrence(input.lastKey, input.nextKey) ? existing + 1 : existing;
}
