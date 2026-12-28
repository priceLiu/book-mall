# 运维台 · 产品需求文档（PRD）

> **状态**：与实现对齐的权威需求。索引见 [`运维台.md`](./运维台.md)。  
> **实施**：[`运维台实施计划.md`](./运维台实施计划.md)

---

## 1. 背景与目标

Book 平台由主站与十余个子应用组成。生成失败、构建失败、厂商欠费目前分散在 Gateway 日志、生成健康、平台错误日志中，缺少统一工单、自动修复编排和手机预警。

运维台要做成与 XXAI 并列的独立本机应用，完成：

1. 登记并监控全部项目，支持随时新增。
2. 系统原因故障自动开工单，按配置调用 Agent 改同一份源码，本机完整构建通过后待确认发布。
3. 厂商或第三方余额不足时，管理台弹窗，并可通过企业微信推到管理员手机。
4. 全部动作可回看。
5. 电脑打开并运行运维台时本机侧持续工作；云端探测不依赖本机开机。

---

## 2. 角色

| 角色 | 能力 |
|---|---|
| 平台管理员 | 登录 Book 后使用管理端只读看板；在本机运维台处理工单、确认发布、配置 Agent 与 Webhook |
| 本机运维台进程 | 心跳、拉工单、调 Agent、跑构建、写日志 |
| 云端探测 | 扫描失败指纹与余额，写工单，去重推送 |
| 修复 Agent | Codex、Cursor、DeepSeek、MiniMax Code、WorkBuddy 等已接通且能改仓库的命令行 |

---

## 3. 功能需求

### 3.1 项目登记与监控

- 预置架构表内项目：`book-mall`、`tool-web`、`finance-web`、`story-web`、`canvas-web`、`gateway-web`、`prompt-optimizer-platform`、`e-commerce-toolkit`、`quick-replica-web`、`director-web`、`common-tools`、`publisher-web`、`voice_web`、`ai-workbench`。
- 每条登记含：id、名称、仓库路径、工作目录、健康检查 URL、CloudBase 服务名、类型检查命令、生产构建命令、是否允许自动修复、是否允许自动发布（默认否）。
- 管理员可新增、停用项目。停用后不再为该项目开新工单。
- 总览展示各项目最近失败次数、未关闭工单、健康检查结果。

### 3.2 云端探测与工单

- 真源：`GatewayRequestLog`、`PlatformErrorLog`、厂商余额接口。禁止另造平行失败分类。
- 错误指纹：`项目 + 来源 + failCode/code + 归一化失败原文`。
- 系统缺陷开工单条件（同时满足分类为系统，且）：同一指纹在窗口内达到次数阈值，或影响多名用户，或不属于用户侧 a/b 类。
- 同一指纹存在未关闭工单时只累加次数，不重复开单。
- 工单状态：`open` → `diagnosing` → `fixing` → `testing` → `fix_ready` → `deploying` → `resolved`；旁路 `ignored` / `failed`。

### 3.3 问题分类

| 类别 | 依据 | 动作 |
|---|---|---|
| `SYSTEM` | 平台错误、5xx、多用户同一系统失败 | 可调 Agent |
| `VENDOR_BALANCE` | `generation-balance-issue` 的厂商余额不足；余额低于阈值 | 弹窗 + 推送；禁止修代码 |
| `USER` | 用户错误 a/b（积分不足等） | 只统计 |
| `VENDOR_TRANSIENT` | c 类限流/参数、d 类排队 | 观察；持续升高可升级告警 |
| `UNKNOWN` | 无法归类 | 人工判断，默认不自动修 |

查不到余额的厂商（百炼、腾讯、火山）显示「待接入」，不得显示为 0。

### 3.4 共享 Agent 接入与修复策略

- XXAI 与运维台共用本机 `PlatformAgents/agent-connections.json` 与同一钥匙串。任一侧接通或保存密钥，另一侧立即读到同一状态。
- 接入项与 XXAI 对齐，并登记 `workbuddy`（MiniMax WorkBuddy）。新增 Agent 只改共享登记表。
- 两种接法：命令行登录、API 密钥。仅 API、没有能改文件的命令行时，只能做诊断，不能选为修复执行方。
- Claude Code 默认关闭。
- 修复策略（仅运维台，文件 `ops-repair-policy.json`）：全局默认 Agent、备用链、按项目覆盖、失败后停下或自动换家、每日调用上限、急停。
- 工单可临时改选执行方。同一仓库同一时刻只允许一家 Agent 写入。

### 3.5 自动修复、构建、换家

- 仅 `SYSTEM` 且项目允许自动修复的工单可启动修复。
- 工作区有未提交人工改动时拒绝自动修，只告警。
- 修复从最新 `main` 拉出分支 `ops/INC-<短号>`。本机构建通过后停在待确认。确认后合并回 `main` 再 push。
- 统一提示词：错误原文、相关日志摘要、禁止改鉴权/计费/密钥/已发布迁移。
- Agent 结束后由运维台自己跑构建：`book-mall` 为 `pnpm build:docker`，其余 Next 子站为 `pnpm exec next build`。不采信 Agent 口头「已测试」。
- 失败可同家重试一轮，或换家。换家只交接 diff、测试输出、未完成说明，保留已改文件。
- 急停立即停止 Agent 与发布。

### 3.6 发布门禁

- 构建成功后工单进入 `fix_ready`，界面展示 diff 与构建日志。
- 默认须管理员确认后才 `git push`。CloudBase 按现网 `git push` 构建。
- 发布失败进入 `failed`，提示回滚到上一提交，不自动死循环重试。
- 无人值守发布默认关闭（OC-111）。

### 3.7 余额预警与推送

- 复用 `GET /api/admin/platform-vendor-balances` 与余额失败计数。
- 低于阈值：管理台/运维台黄条。欠费或持续失败：弹窗 + 企业微信（若已配置 Webhook）。同一厂商 30 分钟内不重复轰炸。
- 恢复后可推送「已恢复」。
- 管理小程序需独立 AppID，本期不做（OC-110）。

### 3.8 工作日志

- 日志按一次处理任务记录完整工作步骤，而不是只留零散动作名。
- 每条工单至少记录：处理什么问题、如何开始、开始时间、结束时间、改了哪些文件、何时提交、提交哈希、类型检查、本机构建、部署 push、CloudBase 发布是否成功。
- 本机完整记录落在 `~/Library/Application Support/运维台/work-logs/`；Book `OpsActionLog` 保留摘要与步骤详情。
- 工单详情与运维台「工作日志」页展示从发现到发布的时间线。
- 密钥、Cookie、完整厂商 Key 不得写入日志。

### 3.9 本机常驻

- 以桌面窗口启动，关闭窗口后托盘常驻；本机服务监听 `127.0.0.1:3013`，周期性心跳上报 Book。
- 默认打开后按间隔自动监测。空闲时自动处理系统工单；修复、待发布或部署进行中只监测、不并行改同一仓库。
- 「立即探测」只跑一轮监测，不自动改代码。
- 管理端显示本机是否在线（心跳超时视为离线）。
- 电脑关闭：云端探测与推送继续；自动修复暂停，开机后按队列继续。
- 单实例：同一数据目录不允许两个修复进程同时写同一仓库。

### 3.10 Book 管理端

- `/admin/ops-console` 只读：心跳、未关闭工单数、余额红灯、最近动作。
- 操作（修复、发布、改配置）在本机运维台完成。
- 待处理清单登记 OC-100 起条目。

---

## 4. 功能设计

### 4.1 架构

- 云端：book-mall 管理员 API + 定时探测 + 企业微信。
- 本机：`ops-console` 桌面应用（Electron 窗口 + 托盘），内嵌本机服务与科技风界面。
- 共享：`platform-agent-kit`。
- 发布：现有 Git + CloudBase。

### 4.2 共享配置

| 文件 | 位置 | 写者 |
|---|---|---|
| `agent-connections.json` | `PlatformAgents/` | XXAI 设置页、运维台设置页 |
| 钥匙串 | 系统 | 同上 |
| `ops-repair-policy.json` | `PlatformAgents/` | 仅运维台 |
| `ops-console-settings.json` | `PlatformAgents/` | 运维台（Book 地址、Webhook、本机 token） |

迁移：旧 `XXAI/agent-connections.json` 在新文件不存在时复制；旧文件改名为备份保留。钥匙串按新文件路径重新 scope；能读到的旧密钥写入新 scope。

并发：写文件时加锁并递增 `revision`。

### 4.3 界面信息架构（运维台）

1. 总览  
2. 工单  
3. 余额  
4. 项目  
5. 工作日志  
6. 设置：共享 Agent 接入、修复策略、Book 连接、Webhook、急停  

确认、提示使用页面内对话框，不使用 `window.alert` / `confirm` / `prompt`。

### 4.4 修复 Agent 适配

统一接口：`probe` / `run` / `stop`。  
首期可实际拉起：Codex（`codex exec`）、Cursor（`agent`/`cursor-agent`）。其余已登记项可探测安装与登录；未实机验证改仓库前，卡片可显示已接通，但「可选为修复执行方」关闭。

### 4.5 安全

- 管理员 API 须 Book 管理员会话或 Cron Secret。
- 运维台调 Book 时使用本机保存的管理员 Cookie 或专用 token，不把 Book 数据库暴露给本机。
- Agent 工作目录限制在登记的项目路径。
- 禁止 Agent 直接 `git push`。

### 4.6 非目标

- 不替代 Gateway 日志页与生成健康页。
- 不用业务 Gateway 模型改仓库。
- 不把运维台并进 XXAI 出片流程。

---

## 5. 验收要点

1. 两侧修改同一 Agent 配置后状态一致。  
2. 系统类失败指纹能生成工单。  
3. 余额不足只预警。  
4. 修复、测试、换家、发布均有日志。  
5. 未确认不得 push。  
6. 急停有效。  
