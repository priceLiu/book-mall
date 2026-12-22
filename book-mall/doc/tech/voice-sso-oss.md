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

### `POST /api/sso/tools/gateway/asr/transcribe`

语音转写。5 分钟内的录音可以 multipart 直接提交音频，Gateway 用 `qwen-audio-3.1-asr-flash` 识别，与 OSS 上传同时进行。更长录音仍先得到文件地址，再走 `qwen-audio-3.1-asr-flash-filetrans`。两个模型都会打开说话人分离。返回的 `transcript` 在识别到不同说话人时按下面格式分段：

```text
男1
第一句。

女1
第二句。

男1
第三句，还是刚才那个人。
```

同一段录音里，同一个人始终用第一次分到的标签。同性别再出现另一人时标成 `男2`、`女2`。性别来自 Gateway 模型 `qwen-audio-3.1-captioner`，接口是 `POST /api/sso/tools/voice/speakers`。打标失败时仍保留「说话人 1」「说话人 2」，同一个人回来仍用原来的说话人编号。`segments` 同时带 `speakerId`，识别到性别时再带 `gender`。
