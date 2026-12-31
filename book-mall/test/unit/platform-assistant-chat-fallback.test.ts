import { describe, expect, it } from "vitest";

import { UPSTREAM_STORY_CHAT_MAX_TOKENS_THRESHOLD } from "@/lib/gateway/format-fetch-error";
import { ASSISTANT_NEWS_MAX_TOKENS } from "@/lib/platform-assistant/config";
import {
  extractAssistantChatText,
  platformAssistantNonThinkingParams,
  shouldFallbackPlatformAssistantChat,
} from "@/lib/platform-assistant/platform-gateway";

describe("platform assistant news timeout contract", () => {
  it("uses story-chat max_tokens so Gateway waits up to 10 minutes", () => {
    expect(ASSISTANT_NEWS_MAX_TOKENS).toBeGreaterThanOrEqual(
      UPSTREAM_STORY_CHAT_MAX_TOKENS_THRESHOLD,
    );
  });
});

describe("shouldFallbackPlatformAssistantChat", () => {
  it("falls back on DashScope connect timeout", () => {
    expect(
      shouldFallbackPlatformAssistantChat(
        502,
        "百炼/DashScope API 连接超时，请稍后重试。",
      ),
    ).toBe(true);
  });

  it("falls back on nginx 504 HTML", () => {
    expect(
      shouldFallbackPlatformAssistantChat(
        504,
        "<html><title>504 Gateway Time-out</title></html>",
      ),
    ).toBe(true);
  });

  it("falls back on vendor insufficient balance", () => {
    expect(
      shouldFallbackPlatformAssistantChat(402, "insufficient_quota"),
    ).toBe(true);
  });

  it("does not fall back on invalid request", () => {
    expect(shouldFallbackPlatformAssistantChat(400, "model required")).toBe(
      false,
    );
  });
});

describe("extractAssistantChatText", () => {
  it("reads assistant content and ignores reasoning-only payloads", () => {
    expect(
      extractAssistantChatText(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "",
                reasoning_content: "先想一想今天的模型发布……",
              },
            },
          ],
        }),
      ),
    ).toBe("");
  });

  it("reads plain assistant markdown", () => {
    expect(
      extractAssistantChatText(
        JSON.stringify({
          choices: [{ message: { content: "📰 热闻\n" } }],
        }),
      ),
    ).toBe("📰 热闻");
  });

  it("joins array text parts", () => {
    expect(
      extractAssistantChatText(
        JSON.stringify({
          choices: [
            {
              message: {
                content: [{ type: "text", text: "📰 热闻" }],
              },
            },
          ],
        }),
      ),
    ).toBe("📰 热闻");
  });
});

describe("platformAssistantNonThinkingParams", () => {
  it("turns thinking off for Qwen3.5 news models", () => {
    expect(platformAssistantNonThinkingParams("qwen3.5-27b")).toEqual({
      enable_thinking: false,
    });
    expect(platformAssistantNonThinkingParams("qwen3.5-flash")).toEqual({
      enable_thinking: false,
    });
  });
});
