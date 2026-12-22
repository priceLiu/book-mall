# Voice SSO · OSS 存储

语音转写走 Book 已配置的阿里云 OSS，与图片、视频同一存储桶。对象键固定在 `voice/` 前缀下，与其他产品分开放。

产品侧标准：`voice_web/doc/存储.md`。

| 内容 | OSS Key |
|---|---|
| 录音文件 | `voice/{userId}/audio/{objectId}.{ext}` |
| 历史记录 JSON | `voice/{userId}/records/{recordId}.json` |

画布用户上传仍在 `canvas/user-upload/`，电商资源仍在 `ecom/`，一键复刻仍在 `quick-replica/`。

实现：`book-mall/lib/voice/voice-oss.ts`。

## 接口

均需 `Authorization: Bearer {tools access_token}`，并走语音工具的 Gateway 准入。

### `POST /api/sso/tools/voice/upload`

`multipart/form-data`，字段 `audio`。写入 `voice/{userId}/audio/`。

`200`：`{ code: 0, data: { fileUrl, objectKey, sizeBytes, format } }`

### `POST /api/sso/tools/voice/records`

保存或覆盖一条历史。`user_id` 以登录用户为准。写入 `voice/{userId}/records/{recordId}.json`。

### `GET /api/sso/tools/voice/records?page=&size=`

列出当前用户的历史，按 `created_at` 倒序。

### `GET /api/sso/tools/voice/records/{id}`

读取当前用户的一条历史。不存在则 404。
