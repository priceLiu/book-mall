# XXAI 全能工作台 · 画布 / 电商 / Book / 自动更新 · 需求说明

> **状态**：需求已定稿（2026-12-31 产品确认）  
> **前序需求**：[27-xxai-asset-library-and-publish.md](./27-xxai-asset-library-and-publish.md)  
> **实施计划**：[xxai-workbench-integration-rollout.md](../plans/xxai-workbench-integration-rollout.md)  
> **关联**：[docs/XXAI.md](../../../docs/XXAI.md) · [docs/publish-handoff.md](../../../docs/publish-handoff.md) · [12-platform-app-federation.md](./12-platform-app-federation.md) · [gateway-user-guide.md](./gateway-user-guide.md)

## 1. 背景

2026-12-30 已定稿：XXAI 是桌面总台；画布、电商托管同一套 Web；Book 提供登录、资产与准入；一键发布主路径是 `publisher-desktop`。2027-01-01 起 XXAI 改为 AI 浏览器：单窗口 Tab 托管画布、电商，系统浏览器仍可单独打开。

## 2. 产品定位（保持不变）

| 产品 | 仓库 | 本轮职责 |
|------|------|----------|
| **XXAI** | `priceLiu/ai-workbench` | AI 浏览器工作台：单窗口 Tab、对话栏、本机剪辑、Book 登录、资产库、托管画布/电商、唤起发布、自动更新 |
| **画布** | Monorepo `canvas-web` | 只维护这一套 Web；XXAI 用 Tab 打开，系统浏览器仍可单独打开 |
| **电商工具箱** | Monorepo `e-commerce-toolkit` | 只维护这一套 Web；XXAI 用 Tab 打开，系统浏览器仍可单独打开 |
| **Book** | `book-mall` | 身份、SSO、资产、Gateway 关联、月费；不把 Book 主站整站嵌进 XXAI |
| **一键发布桌面端** | `publisher-desktop` | 独立进程；可单独打开 |

硬约束：

- 不合并仓库、不合并进程。
- 不把 `canvas-web` / `e-commerce-toolkit` 源码搬进 XXAI。
- 不在 XXAI 本机页用 iframe 嵌套云端 Next 应用。
- 不把 `publisher-desktop` 并进 XXAI。
- 浏览器仍可单独打开画布、电商、一键发布。
- 账号与素材真源在 Book；XXAI 不直连 PostgreSQL。
- 生成类能力经 Gateway；禁止为 XXAI 新增厂商直连 Key。
- 本机命令行智能体（Codex、Claude Code 等）仍由用户自己配置，用于本机出片；这与云端 Gateway 模型调用分开。

## 3. 目标

| # | 目标 |
|---|------|
| G1 | 打开 XXAI 即可登录 Book；登录页嵌在应用内；会话静默续签 |
| G2 | XXAI 内以 Tab 打开画布、电商，登录态正确，可完成制作；系统浏览器仍可单独打开 |
| G3 | 资产库可浏览、选用，并把素材插入通用剪辑工程 |
| G4 | 画布 / 电商 / XXAI 成片都能经同一 `PublishHandoff` 进入发布桌面端 |
| G5 | XXAI 云端模型调用走 Book 用户关联的同一把 `sk-gw` 与 Gateway |
| G6 | XXAI 安装包支持自动检查、自动下载校验；安装前请用户确认重启 |
| G7 | 交付可本地运行的版本，画布与电商已集成，供全面测试 |

## 4. 非目标

- 不把 Book 课程商城、管理后台整站做进 XXAI。
- 不新做第二套画布或电商 UI。
- 不自动向线上小红书发帖。
- 不在未确认的情况下强制重启正在剪辑或导出的工作台。
- 源码运行的开发实例不走安装包覆盖更新。

## 5. 功能需求

### 5.1 Book 登录

- 打开 XXAI 时可登录；未登录仍可本机剪辑。
- 登录页嵌在 XXAI 窗口内，不打开系统浏览器，不留下 loopback 回调页。
- 登录后资产库、画布、电商、一键发布共用这次登录。
- 短时 tools JWT 过期前静默续签。
- 打开画布、电商、资产库、发布前，若未登录则先走应用内登录。

### 5.2 画布 / 电商托管窗口

- 首页与模块栏打开独立 Electron 窗口。
- 打开前走 Book `re-enter?app=canvas` 或 `app=e-commerce`。
- 再次聚焦已开窗口时，按需重新 `re-enter`，避免登录过期。
- 画布、电商使用各自 session partition，避免串登录态。
- 窗口只允许白名单 origin：本机端口、生产域名、Book 登录域。
- 打开过程显示深色过渡动画，画布或电商页面就绪后再进入，避免白屏。
- 本地默认 `localhost:3004` / `:3007` / `:3000`；安装包默认生产域名 `canvas.ai-code8.com`、`ecom.ai-code8.com`、`book.ai-code8.com`。可用环境变量覆盖。
- 窗口内「一键发布」由 XXAI 本机桥接唤起 `publisher-desktop`，并投递 handoff。

### 5.3 资产库

- `/library` 使用已同步的统一资产库，不另做第二套选用器。
- 无「本项目」Tab。
- 可按作品浏览画布、电商、XXAI 入库素材。
- 选用后可插入当前通用剪辑工程 `media/`。
- 未登录只说明，不假装已有云资产。
- 成片入库仍走 `workbench/{userId}/`。

### 5.4 一键发布

- 主路径仍是 `publisher-desktop`。
- XXAI 已登录则同步账号到发布桌面端。
- 从 XXAI 打开后关闭发布台，回到 XXAI；单独打开的发布台关闭后不唤起工作台。
- 回到 XXAI 时沿用已有 Book 登录。
- 未安装则提示下载；macOS 可自动安装。
- 画布、电商在 XXAI 窗口内点发布，须预填草稿。

### 5.5 Gateway

- XXAI 使用 Book 用户关联的那一把 `sk-gw`，不另发工作台专用 Key。
- 模型列表：`GET /api/sso/tools/gateway/models/registry?app=workbench`。
- 对话调用：`POST /api/sso/tools/gateway/chat`，`clientPage` 以 `workbench/` 开头。
- 未登录或未关联 Gateway 时给出明确说明。
- 禁止在 XXAI 业务代码或 `.env` 新增厂商 API Key。
- 设置中展示 Gateway 关联状态与可用模型；本机 Agent 命令行配置保持原样。

### 5.6 自动更新

- 只访问 `priceLiu/ai-workbench` 的 GitHub 清单与 Release。
- 启动时和每天自动检查一次，可关闭。
- 发现新版本后，后台下载安装包并核对 SHA-256 与大小。
- 准备完成后提示用户保存工作并重启安装；剪辑、导出、生成进行中不强制退出。
- 用户可稍后提醒、跳过这一版。
- 检查失败按离线处理，软件继续可用。
- Mac 更新失败回到旧版；Windows 静默装到原位置后打开新版。
- 请求不附带安装编号，不上传工程和个人信息。

## 6. 用户主路径

1. 打开 XXAI，可先本机剪辑。
2. 登录 Book。
3. 打开画布出图，或打开电商制作；作品进入 Book 资产库。
4. 在 XXAI 资产库选用素材，插入剪辑工程。
5. 成片入库或一键发布到桌面端。
6. 安装包用户收到新版本后自动下载，确认后重启完成更新。

## 7. 验收标准

- [ ] 需求本文、实施计划、`docs/XXAI.md`、功能说明口径一致
- [ ] XXAI 登录 Book 后，打开画布、电商窗口且登录有效
- [ ] 再次打开已存在的画布/电商窗口时登录仍有效
- [ ] 资产库可选用，并能把图片或视频插入通用剪辑工程
- [ ] 从 XXAI 打开画布或电商后，窗口内一键发布能进入发布桌面端
- [ ] 设置页能看到 Gateway 关联状态与 `workbench` 模型列表；未登录或未关联时有说明
- [ ] 安装包发现新版本后自动下载校验，确认后可完成更新
- [ ] 本地 `npm start` 可运行；画布 `:3004`、电商 `:3007`、Book `:3000` 联调可打开对应窗口
- [ ] 全面测试由产品执行；本轮不自动向线上小红书发帖

## 8. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-12-31 | 画布、电商打开时显示过渡动画，避免白屏 |
| 2026-12-31 | 定稿：在 27 号需求之上，补齐托管窗口、资产选用、Gateway、自动更新，交付可运行集成版 |
