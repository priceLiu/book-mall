import { describe, expect, it } from "vitest";

import {
  createImageEditorPosterPage,
  duplicatePosterPage,
  insertPosterPageAfter,
  removePosterPage,
} from "@/lib/image-editor-poster-pages";
import { appendImageEditorTextDocuments } from "@/lib/image-editor-poster-page-snapshot";
import { emptyImageEditorTextDocument } from "@/lib/image-editor-text";

describe("removePosterPage", () => {
  it("keeps the last remaining page", () => {
    const only = createImageEditorPosterPage();
    const result = removePosterPage([only], only.id, only.id);
    expect(result.pages).toHaveLength(1);
    expect(result.nextActiveId).toBe(only.id);
  });

  it("selects the next page after deleting the active page", () => {
    const a = createImageEditorPosterPage();
    const b = createImageEditorPosterPage();
    const c = createImageEditorPosterPage();
    const pages = insertPosterPageAfter(insertPosterPageAfter([a], a.id, b), b.id, c);
    const result = removePosterPage(pages, b.id, b.id);
    expect(result.pages.map((p) => p.id)).toEqual([a.id, c.id]);
    expect(result.nextActiveId).toBe(c.id);
  });

  it("selects the previous page when deleting the last active page", () => {
    const a = createImageEditorPosterPage();
    const b = createImageEditorPosterPage();
    const pages = insertPosterPageAfter([a], a.id, b);
    const result = removePosterPage(pages, b.id, b.id);
    expect(result.pages.map((p) => p.id)).toEqual([a.id]);
    expect(result.nextActiveId).toBe(a.id);
  });

  it("keeps the current page when deleting another page", () => {
    const a = createImageEditorPosterPage();
    const b = createImageEditorPosterPage();
    const pages = insertPosterPageAfter([a], a.id, b);
    const result = removePosterPage(pages, b.id, a.id);
    expect(result.pages.map((p) => p.id)).toEqual([a.id]);
    expect(result.nextActiveId).toBe(a.id);
  });
});

describe("duplicatePosterPage", () => {
  it("copies page content onto a new id", () => {
    const source = {
      ...createImageEditorPosterPage({ width: 800, height: 1200, imageUrl: "data:image/png;base64,xx" }),
      textOverlayJson: "{\"layers\":[]}",
      projectName: "封面",
    };
    const copy = duplicatePosterPage(source);
    expect(copy.id).not.toBe(source.id);
    expect(copy.width).toBe(800);
    expect(copy.height).toBe(1200);
    expect(copy.imageUrl).toBe(source.imageUrl);
    expect(copy.textOverlayJson).toBe(source.textOverlayJson);
    expect(copy.projectName).toBe("封面");
  });
});

describe("appendImageEditorTextDocuments", () => {
  it("keeps existing layers and adds incoming layers", () => {
    const base = emptyImageEditorTextDocument(800);
    base.overlay.layers.push({
      id: "keep",
      text: "原页",
      nx: 0.1,
      ny: 0.1,
      fontSize: 24,
      color: "#1d1d1f",
      fontWeight: "bold",
      fontFamily: "yahei",
      textAlign: "left",
      maxWidthNorm: 0.9,
      maxHeightNorm: 0.9,
      writingMode: "horizontal",
    });
    const incoming = emptyImageEditorTextDocument(800);
    incoming.overlay.layers.push({
      id: "keep",
      text: "模板",
      nx: 0.2,
      ny: 0.2,
      fontSize: 24,
      color: "#1d1d1f",
      fontWeight: "bold",
      fontFamily: "yahei",
      textAlign: "left",
      maxWidthNorm: 0.9,
      maxHeightNorm: 0.9,
      writingMode: "horizontal",
    });
    const next = appendImageEditorTextDocuments(base, incoming);
    expect(next.overlay.layers).toHaveLength(2);
    expect(next.overlay.layers[0]?.text).toBe("原页");
    expect(next.overlay.layers[1]?.text).toBe("模板");
    expect(next.overlay.layers[1]?.id).not.toBe("keep");
  });
});

