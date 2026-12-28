# KIE 2026-12 模型接入（全模态 · 画布 + 电商）

> **状态**：已接入 Gateway、画布与电商（积分发布以运营中心为准）  
> **范围**：平台代付 KIE。全部模态进 Gateway，并上架画布与电商。  
> **清单**：对齐 [23-new-model-onboarding-mandatory.md](./23-new-model-onboarding-mandatory.md) §3 / §4.3。  
> **余额**：KIE 已在驾驶舱余额管理中，本批不新增厂商行。

Gateway 入口：异步任务 `POST /api/gw/v1/jobs/createTask`（KIE `POST /api/v1/jobs/createTask`）。GPT 6.3 Astra 走 `POST /api/gw/v1/chat/completions` → KIE `/codex/v1/responses`。轮询 `GET /api/v1/jobs/recordInfo`。计费单位见下表；积分按 `unified-credit-formula` 从成本发布。

## 视频

| 用户选模 | 上游 model | 模态 | 计费 | 画布 | 电商 |
|---|---|---|---|---|---|
| `bytedance/seedance-2` | 同左 | 文生 / 首帧 / 首尾帧 / 多参考图视频音频（互斥） | 秒 | pro2-video / sbv1-video | ecom-storyboard-video |
| `bytedance/seedance-2-5` | 同左 | 同上 | 秒 | 同上 | 同上 |
| `kling-4.0` | `kling-4.0/reference-to-video` 或 `kling-4.0/keyframe-to-video` | 文生、参考图/视频/元素/音色、首/中/尾帧 | 秒 | 同上 | 同上 |
| `kling-4.0-flash` | `kling-4.0/flash-reference-to-video` 或 `kling-4.0/flash-keyframe-to-video` | 文生、参考、首帧（无尾帧） | 秒 | 同上 | 同上 |
| `kling-4.5-preview` | `kling-4.5-preview/{text,image,reference,draft}-to-video` | 文生、首帧、首尾帧、多图参考、草稿转 1080p | 秒 | 同上 | 同上 |
| `happywan/video` | 同左 | 文生、首尾帧、多参考、编辑、延长 | 秒 | 同上 | 同上 |
| `happywan/video-prime` | 同左 | 同上，另含 4K / HDR | 秒 | 同上 | 同上 |
| `muse/video-2-0` | 同左 | 文生、图生、多模态参考、续拍 | 秒 | 同上 | 同上 |

首帧字段与 `reference_*` 不得同时提交。

## 图片

| 用户选模 | 上游 model | 模态 | 计费 | 画布 | 电商 |
|---|---|---|---|---|---|
| `nano-banana-3` | 同左 | 文生图、图生图、视频参考、蒙版编辑 | 张 | pro2-image / sbv1-image | ecom-storyboard-image、ecom-image-processing |
| `nano-banana-3-layer-decomposition` | 同左 | 图层拆分 | 张 | 同上 | 同上 |
| `gpt-image-2-6-flare` | `gpt-image-2-6/flare-{text,image}-to-image` | 文生图 / 图生图 | 张 | 同上 | 同上 |
| `gpt-image-2-6-sunburst` | `gpt-image-2-6/sunburst-{text,image}-to-image` | 文生图 / 图生图 | 张 | 同上 | 同上 |
| `gpt-image-2-6-economy` | `gpt-image-2-6/economy-{text,image}-to-image` | 文生图 / 图生图 | 张 | 同上 | 同上 |
| `muse/image-2-0` | 同左 | 文生图、单图编辑、最多 10 图合成 | 张 | 同上 | 同上 |

有参考图时 GPT Image 2.6 走对应 `image-to-image`。

## 文本

| 用户选模 | 上游 | 模态 | 计费 | 画布 | 电商 |
|---|---|---|---|---|---|
| `gpt-6-3-astra` | `gpt-6-3-astra` | 文本 / 图像 / 文件输入，文本输出 | 千 Token | pro2-llm | ecom-storyboard-chat |

不得把 Astra 映射成 GPT-6.1 Sol。

## 音乐

旧键 `suno/generate` 兼容映射到 `ai-music-api/generate`（默认 `V6`）。全部走 jobs createTask。

| 用户选模 | 能力 | 计费 | 画布 | 电商 |
|---|---|---|---|---|
| `ai-music-api/generate` | 生成（`V6` `V6_MINI` `V6_WILD` `V6_1` `V6_1_WILD`） | 次 | 文本节点音乐预设 | `/ecom/music` |
| `ai-music-api/extend` | 延续 | 次 | 同上 | 同上 |
| `ai-music-api/upload-and-cover-audio` | 翻唱 | 次 | 同上 | 同上 |
| `ai-music-api/upload-and-extend-audio` | 上传后延续 | 次 | 同上 | 同上 |
| `ai-music-api/add-vocals` | 加人人声 | 次 | 同上 | 同上 |
| `ai-music-api/add-instrumental` | 加人伴奏 | 次 | 同上 | 同上 |
| `ai-music-api/mashup` | 混音 | 次 | 同上 | 同上 |
| `ai-music-api/replace-section` | 替换片段 | 次 | 同上 | 同上 |
| `ai-music-api/separate-vocals` | 分轨 | 次 | 同上 | 同上 |
| `ai-music-api/generate-midi-from-audio` | MIDI | 次 | 同上 | 同上 |
| `ai-music-api/convert-to-wav-format` | 转 WAV | 次 | 同上 | 同上 |

## 请求示例（经 Gateway）

```http
POST /api/gw/v1/jobs/createTask
Authorization: Bearer sk-gw-...
Content-Type: application/json

{
  "providerKind": "KIE",
  "modelKey": "bytedance/seedance-2-5",
  "input": { "prompt": "海边日落", "duration": 5, "resolution": "720p" }
}
```
