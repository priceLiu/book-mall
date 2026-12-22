-- Gateway · 百炼 Qwen-Audio 3.1 文件转写（说话人分离）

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
    'cl_qwen_audio_31_asr_filetrans',
    'qwen-audio-3.1-asr-flash-filetrans',
    'Qwen Audio 3.1 ASR · 说话人分离',
    'aliyun',
    'TOKEN_IN_OUT'::"PricingBillingKind",
    '元/百万 Token',
    true,
    '百炼录音文件转写 · 开启 diarization_enabled 后按说话人返回 speaker_id',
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
  'gmr_qwen_audio_31_asr_filetrans_aliyun',
  'qwen-audio-3.1-asr-flash-filetrans',
  'aliyun',
  'qwen-audio-3.1-asr-flash-filetrans',
  'DASHSCOPE'::"GatewayProviderKind",
  true,
  0,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE EXISTS (
  SELECT 1 FROM "ModelCatalog" WHERE "canonicalKey" = 'qwen-audio-3.1-asr-flash-filetrans'
)
ON CONFLICT ("canonicalModelKey", "vendor", "modelKey") DO UPDATE SET
  "providerKind" = EXCLUDED."providerKind",
  "active" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
