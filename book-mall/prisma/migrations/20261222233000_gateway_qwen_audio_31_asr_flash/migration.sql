-- Gateway · 百炼 Qwen-Audio 3.1 短音频转写（可直接传音频，并区分说话人）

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
    'cl_qwen_audio_31_asr_flash',
    'qwen-audio-3.1-asr-flash',
    'Qwen Audio 3.1 ASR · 说话人分离',
    'aliyun',
    'TOKEN_IN_OUT'::"PricingBillingKind",
    '元/百万 Token',
    true,
    '百炼短音频同步转写 · 5 分钟内可直接传音频 · speaker_diarization_enabled',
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
  'gmr_qwen_audio_31_asr_flash_aliyun',
  'qwen-audio-3.1-asr-flash',
  'aliyun',
  'qwen-audio-3.1-asr-flash',
  'DASHSCOPE'::"GatewayProviderKind",
  true,
  0,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE EXISTS (
  SELECT 1 FROM "ModelCatalog" WHERE "canonicalKey" = 'qwen-audio-3.1-asr-flash'
)
ON CONFLICT ("canonicalModelKey", "vendor", "modelKey") DO UPDATE SET
  "providerKind" = EXCLUDED."providerKind",
  "active" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
