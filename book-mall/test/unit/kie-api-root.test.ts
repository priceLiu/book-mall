import { describe, expect, it } from "vitest";
import {
  resolveKieApiRoot,
  resolveKieGeminiChatPath,
} from "@/lib/gateway/model-router";

describe("resolveKieApiRoot", () => {
  it("defaults to api.kie.ai", () => {
    expect(resolveKieApiRoot(null)).toBe("https://api.kie.ai");
  });

  it("strips gemini chat path suffix from credential baseUrl", () => {
    expect(
      resolveKieApiRoot("https://api.kie.ai/gemini-3-flash/v1/chat/completions"),
    ).toBe("https://api.kie.ai");
  });

  it("strips codex path suffix", () => {
    expect(resolveKieApiRoot("https://api.kie.ai/codex/v1/responses")).toBe(
      "https://api.kie.ai",
    );
  });

  it("strips gemini-4-hydrogen openai path suffix", () => {
    expect(
      resolveKieApiRoot(
        "https://api.kie.ai/gemini-4-hydrogen-openai/v1/chat/completions",
      ),
    ).toBe("https://api.kie.ai");
  });
});

describe("resolveKieGeminiChatPath", () => {
  it("routes retired Gemini Flash keys to Gemini 4 Hydrogen", () => {
    expect(resolveKieGeminiChatPath("google/gemini-3-flash-preview")).toBe(
      "gemini-4-hydrogen-openai",
    );
    expect(resolveKieGeminiChatPath("gemini-3-flash")).toBe(
      "gemini-4-hydrogen-openai",
    );
    expect(resolveKieGeminiChatPath("gemini-2.5-flash")).toBe(
      "gemini-4-hydrogen-openai",
    );
  });
});
