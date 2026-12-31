# AI 小智热闻 · Gateway 超时与兜底

产品入口：[platform-assistant-ai-news-and-canvas-portal.md](../product/platform-assistant-ai-news-and-canvas-portal.md)。

## 现象

`platform-assistant/ai-news-generate` 调用百炼 `qwen3.5-27b` 时，Gateway 日志失败文案为「百炼/DashScope API 连接超时，请稍后重试。」；`durationMs` 贴近 **180000**。成功样本常见 60–160 秒，默认 `UPSTREAM_CHAT_TIMEOUT_MS=180000` 不够覆盖偶发慢响应。

另：非流式热闻若经 `NEXTAUTH_URL` 公网自调用 `/api/gw/v1/chat/completions`，nginx 可能在约 60 秒返回 **504**，此时厂商侧请求仍可能已成功。

另：`qwen3.5-27b` / `qwen3.5-flash` 为混合思考模型，默认 `enable_thinking=true`。热闻走非流式 Chat；思考占满输出额度时 Gateway 仍记成功（completion tokens 可达 6k+），但 `message.content` 为空，业务侧报「热闻生成结果为空」。思考内容在 `reasoning_content`，不能当热闻正文。

## 契约

1. 热闻 `max_tokens` 取 `ASSISTANT_NEWS_MAX_TOKENS`（**8000**），触发 `resolveUpstreamChatTimeoutMs` 的 STORY 超时（默认 10 分钟）。
2. `platformChatCompletion` **进程内**调用 `runGatewayV1ChatCompletions`，不经公网 HTTP 自调用。
3. 主模型超时、502、504 或余额不足时，按配置兜底链换下一模型（默认 `qwen3.5-flash`）。
4. Cron / 管理端生成 Route `maxDuration=600`，与 STORY 超时对齐。
5. 上游瞬时超时重试时须重建 `AbortSignal.timeout`，禁止复用已 abort 的 signal。
6. 热闻请求带 `enable_thinking: false`，只取 `message.content`；HTTP 200 但正文为空时继续兜底链。

## 非目标

不改鉴权、计费、厂商密钥与 `.env`。用户侧导览流式对话仍走原 HTTP 出口。
