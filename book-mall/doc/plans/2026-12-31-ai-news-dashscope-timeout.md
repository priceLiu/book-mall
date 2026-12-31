# 需求开发计划：热闻百炼超时修复

- **创建日期**：2026-12-31
- **负责人**：ops repair
- **关联产品文档**：`doc/product/platform-assistant-ai-news-and-canvas-portal.md` §2
- **关联逻辑文档**：`doc/logic/platform-assistant-ai-news-timeout.md`

## 背景与目标

运维工单「百炼/DashScope API 连接超时」对应每日热闻生成。默认 Chat 超时 180s 会掐断偏慢的 `qwen3.5-27b`；公网自调用还可能被 nginx 504。超时窗口拉长后，Qwen3.5 默认思考仍可能让非流式 `content` 为空。目标是让热闻在合理等待窗口内写出正文，失败或空结果时走 flash 兜底。

## 任务清单（实施时勾选）

- [x] 已阅读 `doc/README.md` 及关联产品分册
- [x] 无数据库结构变更
- [x] 已在 `doc/logic/` 补充超时与兜底契约
- [x] 热闻 max_tokens 提到 8000，走 10 分钟上游超时
- [x] 非流式平台 Chat 改进程内 Gateway
- [x] 超时 / 502 / 504 走兜底模型
- [x] 生成 Route 与 Chat Route `maxDuration=600`
- [x] 上游超时重试重建 AbortSignal
- [x] 热闻关闭 Qwen3.5 思考，空 `content` 走兜底
- [x] 自测 / 验收标准达成

## 验收标准

1. 热闻请求 `max_tokens>=8000`，`resolveUpstreamChatTimeoutMs` ≥ 600s。
2. 主模型连接超时或 504 时会尝试兜底模型。
3. 热闻请求关闭思考；仅 reasoning、无 content 时视为空并兜底。
4. 相关单测通过。

## 备注

INC-sadgq2m3 已合入超时窗口修复。INC-nnpf780y 继续处理同一热闻链路：保留超时修复，并补上思考导致的空正文。本次未发布。
