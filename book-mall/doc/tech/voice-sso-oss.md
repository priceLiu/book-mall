# Voice SSO · OSS 存储

语音转写走 Book 已配置的阿里云 OSS，与图片、视频同一存储桶。对象键固定在 `voice/` 前缀下，与其他产品分开放。

产品侧标准：`voice_web/doc/存储.md`。

| 内容 | OSS Key |
|---|---|
| 录音文件 | `voice/{userId}/audio/{objectId}.{ext}` |
| 译文语音 | `voice/{userId}/audio/{objectId}.{ext}` |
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

读取当前用户的一条历史。不存在则 404。记录里带 `recognize_mode`：`single` 为单人识别，`multi` 为多人识别。还可带 `title`、`segments`（`startMs` / `endMs` / `text`）、`translation_text`、`translation_audio_url`、`translation_audio_lang`、`translation_audio_voice`。

### `DELETE /api/sso/tools/voice/records/{id}`

删除当前用户的这条历史 JSON，并删除对应的 `voice/{userId}/audio/` 录音对象。不存在则 404。

### `GET /api/sso/tools/voice/records/{id}/audio`

按当前用户读取该条历史对应的 OSS 录音，返回音频字节。Flask 播放源录音走这条，不直连公网 OSS 地址。

### `POST /api/sso/tools/voice/tts`

按译文语种和原音性别合成整段语音，写入 `voice/{userId}/audio/`。粤语男声用 `Rocky`，女声用 `Kiki`。四川话男声用 `Eric`，女声用 `Sunny`。上海话用 `Jada`，闽南语用 `Roy`，北京话用 `Dylan`；这三档若缺对应性别，用该方言现有音色。其他语种同样按男女选音色。多人译文按说话人分段换音色。请求可带 `recordId`；有记录时把 `translation_audio_url`、`translation_audio_lang` 与 `translation_audio_voice` 写回该条历史。内部按厂商字数上限分段合成，保存前合并成一个音频文件。

### `GET /api/sso/tools/voice/records/{id}/translation-audio`

按当前用户读取该条历史已保存的译文语音，返回音频字节。

### `POST /api/sso/tools/gateway/asr/transcribe`

语音转写。5 分钟内的录音可以 multipart 直接提交音频，Gateway 用 `qwen-audio-3.1-asr-flash` 识别，与 OSS 上传同时进行。更长录音仍先得到文件地址，再走 `qwen-audio-3.1-asr-flash-filetrans`。请求可带 `diarization=false`：单人识别走这条，关闭说话人分离，返回连贯正文。多人识别默认打开说话人分离。请求可带 `sourceLang`。源语言是粤语、四川话、上海话、闽南语或北京话，且未开说话人分离时，Qwen Audio 3.1 会保留方言原文。返回的 `transcript` 在识别到不同说话人时按下面格式分段：

```text
男1
第一句。

女1
第二句。

男1
第三句，还是刚才那个人。
```

同一段录音里，同一个人始终用第一次分到的标签。同性别再出现另一人时标成 `男2`、`女2`。接口是 `POST /api/sso/tools/voice/speakers`。它先用 Gateway 模型 `qwen-audio-3.1-captioner` 的说话人分段，按发言时间核对识别结果里的 `speakerId`；对得上时，识别拆开的同一个人会合并成同一个编号。打标分段对不上时，再经 Gateway 调用 `fun-asr` 并打开说话人分离，用它的声音分段再核对一次。两次都对不上时，仍沿用识别模型原来的编号。性别仍来自打标结果。性别判断失败时保留「说话人 1」「说话人 2」，同一个人回来仍用原来的说话人编号。`segments` 同时带 `speakerId`，识别到性别时再带 `gender`。
