import { describe, expect, it } from "vitest";

import { nextOccurrenceCount, shouldIncrementOccurrence } from "@/lib/ops/ops-occurrence";

describe("ops-occurrence", () => {
  it("does not increment when the same failure event is reported again", () => {
    expect(shouldIncrementOccurrence("cloudbase:book-mall:421", "cloudbase:book-mall:421")).toBe(false);
    expect(
      nextOccurrenceCount({
        existingCount: 18,
        lastKey: "cloudbase:book-mall:421",
        nextKey: "cloudbase:book-mall:421",
      }),
    ).toBe(18);
  });

  it("increments when a new failed deploy is reported", () => {
    expect(shouldIncrementOccurrence("cloudbase:book-mall:420", "cloudbase:book-mall:421")).toBe(true);
    expect(
      nextOccurrenceCount({
        existingCount: 1,
        lastKey: "cloudbase:book-mall:420",
        nextKey: "cloudbase:book-mall:421",
      }),
    ).toBe(2);
  });

  it("does not treat a poll without an event key as a new occurrence", () => {
    expect(shouldIncrementOccurrence("cloudbase:book-mall:421", "")).toBe(false);
    expect(
      nextOccurrenceCount({
        existingCount: 3,
        lastKey: "cloudbase:book-mall:421",
        nextKey: "",
      }),
    ).toBe(3);
  });

  it("uses the reported failure volume when detect already counted events", () => {
    expect(
      nextOccurrenceCount({
        existingCount: 2,
        lastKey: "gateway:fp:a",
        nextKey: "gateway:fp:a,b,c",
        reportedCount: 5,
      }),
    ).toBe(5);
  });
});
