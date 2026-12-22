-- Gateway · 百炼 Qwen-Audio 3.1 音频打标（说话人性别）

INSERT INTO "ModelCatalog" (
  "id",
  "canonicalKey",
  "displayName",
  "vendor",
  "billingKind",
  "unitLabel",
  "active",
  "note",
  "requestKind",
  "role",
  "mediaKind",
  "appTags",
  "gatewayPublished",
  "createdAt",
  "updatedAt"
)
VALUES
  (
    'cl_qwen_audio_31_captioner',
    'qwen-audio-3.1-captioner',
    'Qwen Audio 3.1 Captioner',
    'aliyun',
    'TOKEN_IN_OUT'::"PricingBillingKind",
    '元/百万 Token',
    true,
    '百炼音频打标 · 返回说话人性别描述，供语音转写标注男声女声',
    'OTHER'::"GatewayRequestKind",
    'LLM'::"CanvasModelRole",
    'TEXT_LLM'::"ModelMediaKind",
    ARRAY['canvas', 'book-mall']::TEXT[],
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("canonicalKey") DO UPDATE SET
  "displayName" = EXCLUDED."displayName",
  "note" = EXCLUDED."note",
  "requestKind" = EXCLUDED."requestKind",
  "gatewayPublished" = true,
  "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "GatewayModelRoute" (
  "id",
  "canonicalModelKey",
  "vendor",
  "modelKey",
  "providerKind",
  "active",
  "sortOrder",
  "createdAt",
  "updatedAt"
)
SELECT
  'gmr_qwen_audio_31_captioner_aliyun',
  'qwen-audio-3.1-captioner',
  'aliyun',
  'qwen-audio-3.1-captioner',
  'DASHSCOPE'::"GatewayProviderKind",
  true,
  0,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE EXISTS (
  SELECT 1 FROM "ModelCatalog" WHERE "canonicalKey" = 'qwen-audio-3.1-captioner'
)
ON CONFLICT ("canonicalModelKey", "vendor", "modelKey") DO UPDATE SET
  "providerKind" = EXCLUDED."providerKind",
  "active" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
