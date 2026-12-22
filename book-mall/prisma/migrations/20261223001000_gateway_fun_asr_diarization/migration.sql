-- Gateway · 百炼 Fun-ASR 文件转写（说话人分离，供语音转写核对同一个人）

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
    'cl_fun_asr',
    'fun-asr',
    'Fun-ASR',
    'aliyun',
    'TOKEN_IN_OUT'::"PricingBillingKind",
    '元/秒',
    true,
    '百炼录音文件转写 · 开启 diarization_enabled 后按说话人返回 speaker_id，供识别与打标对不上时核对',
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
  'gmr_fun_asr_aliyun',
  'fun-asr',
  'aliyun',
  'fun-asr',
  'DASHSCOPE'::"GatewayProviderKind",
  true,
  0,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE EXISTS (
  SELECT 1 FROM "ModelCatalog" WHERE "canonicalKey" = 'fun-asr'
)
ON CONFLICT ("canonicalModelKey", "vendor", "modelKey") DO UPDATE SET
  "providerKind" = EXCLUDED."providerKind",
  "active" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
