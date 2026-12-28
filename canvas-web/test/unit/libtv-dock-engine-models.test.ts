import { describe, expect, it } from "vitest";

import {
  collectLibtvDockEngineModels,
  isAllowedDockModelKey,
  modelMatchesDockGatewayRole,
} from "@/lib/canvas/libtv-dock-engine-models";
import type { CanvasProviderDto } from "@/lib/canvas-providers-api";
import { GATEWAY_MINIMAX_VIDEO_PROVIDER_ID } from "@/lib/canvas/system-providers";
import { PRO2_TTS_MODEL_KEYS } from "@/lib/canvas/kie-audio-models";

function mockProvider(models: CanvasProviderDto["models"]): CanvasProviderDto {
  return {
    id: "gateway:bailian",
    alias: "Gateway · 百炼",
    kind: "OPENAI_COMPAT",
    baseUrl: null,
    apiKeyMasked: "gateway",
    active: true,
    lastTestedAt: null,
    lastTestStatus: "gateway",
    models,
    createdAt: "",
    updatedAt: "",
  };
}

describe("libtv-dock-engine-models · Gateway TTS role", () => {
  it("matches LLM-registered qwen3-tts when Dock role is TTS", () => {
    expect(
      modelMatchesDockGatewayRole(
        { role: "LLM", modelKey: "qwen3-tts" },
        "TTS",
        new Set(PRO2_TTS_MODEL_KEYS),
      ),
    ).toBe(true);
  });

  it("matches LLM-registered MiniMax Speech when Dock role is TTS", () => {
    expect(
      modelMatchesDockGatewayRole(
        { role: "LLM", modelKey: "MiniMax/speech-2.8-hd" },
        "TTS",
        new Set(PRO2_TTS_MODEL_KEYS),
      ),
    ).toBe(true);
  });

  it("collectLibtvDockEngineModels returns Gateway TTS models", () => {
    const providers = [
      mockProvider([
        {
          id: "gateway:bailian::qwen3-tts",
          modelKey: "qwen3-tts",
          displayName: "Qwen3 TTS",
          role: "LLM",
          description: null,
          paramsSchema: null,
          defaultParams: { voice: "Cherry" },
          enabled: true,
          sortOrder: 0,
        },
        {
          id: "gateway:kie::elevenlabs/text-to-dialogue-v3",
          modelKey: "elevenlabs/text-to-dialogue-v3",
          displayName: "ElevenLabs V3",
          role: "LLM",
          description: null,
          paramsSchema: null,
          defaultParams: null,
          enabled: true,
          sortOrder: 1,
        },
      ]),
    ];

    const entries = collectLibtvDockEngineModels(providers, {
      role: "TTS",
      allowedModelKeys: [...PRO2_TTS_MODEL_KEYS],
    });

    expect(entries.map((e) => e.model.modelKey)).toEqual([
      "elevenlabs/text-to-dialogue-v3",
      "qwen3-tts",
    ]);
  });

  it("collectLibtvDockEngineModels includes MiniMax Speech models", () => {
    const providers = [
      mockProvider([
        {
          id: `${GATEWAY_MINIMAX_VIDEO_PROVIDER_ID}::MiniMax/speech-2.8-hd`,
          modelKey: "MiniMax/speech-2.8-hd",
          displayName: "MiniMax Speech 2.8 HD",
          role: "LLM",
          description: null,
          paramsSchema: null,
          defaultParams: { voice_id: "male-qn-qingse" },
          enabled: true,
          sortOrder: 0,
        },
      ]),
    ];

    const entries = collectLibtvDockEngineModels(providers, {
      role: "TTS",
      allowedModelKeys: [...PRO2_TTS_MODEL_KEYS],
    });

    expect(entries.map((e) => e.model.modelKey)).toEqual([
      "MiniMax/speech-2.8-hd",
    ]);
  });

  it("isAllowedDockModelKey is case-insensitive", () => {
    const allowed = new Set(["qwen3-tts"]);
    expect(isAllowedDockModelKey("QWEN3-TTS", allowed)).toBe(true);
    expect(isAllowedDockModelKey("gpt-4", allowed)).toBe(false);
  });
});

import { resolveDockAllowedModelKeys } from "@/lib/canvas/resolve-dock-allowed-model-keys";

describe("resolveDockAllowedModelKeys", () => {
  it("unions template catalog with node whitelist", () => {
    const keys = resolveDockAllowedModelKeys({
      sceneTemplateId: "t2i",
      catalog: {
        version: "1",
        publishedAt: "",
        templates: [
          {
            id: "t2i",
            title: "t2i",
            status: "ACTIVE",
            rules: {},
            models: [
              {
                canonicalModelKey: "doubao-seedream-5-0-lite",
                displayName: "Lite",
                unit: "PER_IMAGE",
                creditsPerUnit: 1,
                tiers: [],
                rules: {},
                resolved: {
                  modelKey: "doubao-seedream-5-0-lite",
                  vendor: "volcengine",
                  providerKind: "VOLCENGINE",
                },
              },
            ],
          },
        ],
      },
      allowedModelKeys: [
        "doubao-seedream-5-0-lite",
        "doubao-seedream-5-5",
        "doubao-seedream-4-5",
      ],
    });
    expect(keys).toEqual(
      expect.arrayContaining([
        "doubao-seedream-5-0-lite",
        "doubao-seedream-5-5",
        "doubao-seedream-4-5",
      ]),
    );
  });
});

describe("collectLibtvDockEngineModels · name sort", () => {
  it("orders Nano Banana 2 before Nano Banana 3", () => {
    const providers = [
      mockProvider([
        {
          id: "gateway:kie::nano-banana-3",
          modelKey: "nano-banana-3",
          displayName: "Nano Banana 3",
          role: "IMAGE",
          description: null,
          paramsSchema: null,
          defaultParams: null,
          enabled: true,
          sortOrder: 1,
        },
        {
          id: "gateway:kie::nano-banana-2",
          modelKey: "nano-banana-2",
          displayName: "Nano Banana 2",
          role: "IMAGE",
          description: null,
          paramsSchema: null,
          defaultParams: null,
          enabled: true,
          sortOrder: 99,
        },
      ]),
    ];
    const entries = collectLibtvDockEngineModels(providers, {
      role: "IMAGE",
      allowedModelKeys: ["nano-banana-3", "nano-banana-2"],
    });
    expect(entries.map((e) => e.model.displayName)).toEqual([
      "Nano Banana 2",
      "Nano Banana 3",
    ]);
  });

  it("orders hyphenated Nano Banana 2 before Nano Banana 3", () => {
    const providers = [
      mockProvider([
        {
          id: "gateway:kie::nano-banana-3",
          modelKey: "nano-banana-3",
          displayName: "Nano Banana 3",
          role: "IMAGE",
          description: null,
          paramsSchema: null,
          defaultParams: null,
          enabled: true,
          sortOrder: 1,
        },
        {
          id: "gateway:kie::nano-banana-2",
          modelKey: "nano-banana-2",
          displayName: "nano-banana-2",
          role: "IMAGE",
          description: null,
          paramsSchema: null,
          defaultParams: null,
          enabled: true,
          sortOrder: 99,
        },
      ]),
    ];
    const entries = collectLibtvDockEngineModels(providers, {
      role: "IMAGE",
      allowedModelKeys: ["nano-banana-3", "nano-banana-2"],
    });
    expect(entries.map((e) => e.model.displayName)).toEqual([
      "nano-banana-2",
      "Nano Banana 3",
    ]);
  });
});
