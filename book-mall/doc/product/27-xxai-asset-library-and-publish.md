# XXAI 全能工作台 · 资产库与一键发布 · 需求说明

> **状态**：需求已定稿（2026-12-30 产品确认）  
> **关联**：[12-platform-app-federation.md](./12-platform-app-federation.md) · [AI 空间功能设计文档.md](./AI%20空间功能设计文档.md) · [unified-asset-library-pick.md](../tech/unified-asset-library-pick.md) · [docs/一键发布平台.md](../../../docs/一键发布平台.md) · [docs/publish-handoff.md](../../../docs/publish-handoff.md) · [docs/XXAI.md](../../../docs/XXAI.md)

## 1. 背景与定位

用户在本机用 **XXAI（AI 工作台）** 完成视频制作，并在同一桌面里进入 **画布、电商** 等云端制作能力；成片与作品经 **Book 资产库** 汇聚后，由 **一键发布桌面端** 发到自媒体平台。

| 产品 | 仓库 | 定位 |
|------|------|------|
| **XXAI** | `priceLiu/ai-workbench`（独立） | **桌面总台**：本机剪辑/录屏、资产库、模块导航；托管打开画布与电商；唤起发布台 |
| **画布** | Monorepo `canvas-web` | 云端节点工作流与出图/出视频；**只维护这一套** Web 代码 |
| **电商工具箱** | Monorepo `e-commerce-toolkit` | 云端电商制作；**只维护这一套** Web 代码 |
| **一键发布桌面端** | Monorepo `publisher-desktop` | **唯一主发布台**：账号矩阵、预填草稿、平台执行 |
| **一键发布门户 / 扩展** | `publisher-web` / `publisher-extension` | 注册登录、下载桌面端、无桌面时的网页降级 |
| **Book** | `book-mall` | 身份、月费、OSS、资产聚合、`jobTicket` |

**硬约束**：各产品 **不合并仓库、不合并进程**；画布/电商源码 **不搬进** XXAI；发帖脚本 **不写进** XXAI；数据真源在 Book。

## 2. 目标

| # | 目标 |
|---|------|
| G1 | XXAI 是 **全能桌面工作台**：视频制作 + 进入画布/电商 + 资产库 + 一键发布 |
| G2 | 画布、电商以 **桌面壳托管同一套已部署 Web 应用** 接入 XXAI（Tab 视图 + Book SSO），浏览器仍可单独打开同一套 |
| G3 | 资产库读写经 Book Platform API；画布、电商、XXAI 入库作品共用同一 OSS 真源 |
| G4 | **一键发布主路径是 `publisher-desktop`**；XXAI / 画布 / 电商用同一份 `PublishHandoff` 唤起发布台 |
| G5 | 首期打通 **小红书** 图文/视频（桌面端 `publisher-sync-core` 执行） |
| G6 | 未登录 Book、未装发布桌面端时：本机剪辑仍可用；云能力与发布给出明确降级提示 |

## 3. 非目标

- 不把 `canvas-web` / `e-commerce-toolkit` 源码复制或 submodule 进 `ai-workbench`。
- 不在 XXAI 本机 React 页里用 iframe 嵌套云端 Next 应用（SSO、Cookie、路由会冲突）。
- 不把 `publisher-desktop` 或 `publisher-extension` 并进 XXAI 进程。
- 不在 XXAI 内复制各平台 DOM 发帖脚本。
- 不要求 XXAI 直连 Book PostgreSQL。
- 不把画布/电商改成「只能桌面、停掉 Web 门户」。

## 4. 画布、电商如何接入 XXAI（已定）

采用 **桌面壳托管**，用户感觉在工作台里干活，代码仍只在原应用维护。

### 4.1 接入方式

1. XXAI 首页/模块栏增加 **画布**、**电商工具箱**，与剪辑、资产库、一键发布并列。
2. 点击后 XXAI 打开 **独立 Electron 窗口**，加载现有 origin：
   - 本地：画布 `http://localhost:3004`，电商 `http://localhost:3007`
   - 生产：`https://canvas.ai-code8.com`，`https://ecom.ai-code8.com`
3. 登录走现有 Book SSO：`/api/sso/tools/re-enter?app=canvas` 或 `app=e-commerce`，窗口内落该应用的 `tools_token`。
4. 窗口只允许白名单 origin（本机对应端口 + 生产域名 + Book 登录域）；其余导航拒绝或改走系统浏览器。
5. 画布/电商产出写入 Book 资产库；XXAI 选用同一 OSS URL 做剪辑或发布。
6. 画布/电商内的「一键发布」同样构造 `PublishHandoff`，唤起 **publisher-desktop**。

### 4.2 为何只维护一套

| 能力 | 唯一代码位置 |
|------|----------------|
| 画布功能与 UI | `canvas-web` |
| 电商功能与 UI | `e-commerce-toolkit` |
| 本机剪辑与桌面壳 | `ai-workbench` |
| 发布台 UI 与平台执行 | `publisher-desktop` + `shared/publisher-sync-core` |
| 账号、OSS、资产、准入 | Book |

未安装 XXAI 的用户继续用浏览器打开画布/电商，不另做第二套界面。

## 5. 资产库需求

### 5.1 真源

- **存储**：阿里云 OSS + 各业务库表（电商资产、画布、AI 空间、工具站库、XXAI 入库成片）。
- **聚合读**：AI 空间资产库 API / 统一资产库选用（`global-asset-library`）。
- **原则**：保存与选用分离（见 unified-asset-library-pick）。
- **XXAI 入库前缀**：`workbench/{userId}/`（与 `canvas/`、`ecom/` 隔离）。

### 5.2 XXAI 内表现

| 模块 | 需求 |
|------|------|
| 浏览 | 图/视频、来源筛选；语义对齐 `UnifiedAssetLibraryDialog` |
| 选用 | 插入通用剪辑 / 录屏工程（复制到工程 `media/` 或引用稳定 OSS URL） |
| 入库 | 通用剪辑交付版、录屏导出、外部导入 → Book（`workbench/` + AI 空间视频库登记） |
| 未登录 | 说明页；可选只读本机工程 `media/`（不算云资产库） |

### 5.3 依赖

- **AW-103**：Book SSO `app=workbench`、Platform Token（桌面 loopback callback）。
- **AW-105**：OSS 前缀与资产登记对齐。
- `AssetLibraryApp` 增加 `workbench` 客户端。

## 6. 一键发布需求

### 6.1 发布台

- **主路径**：`publisher-desktop`。XXAI 点「一键发布」→ 启动或聚焦发布桌面端，并带入 `PublishHandoff`。
- **门户 `publisher-web`**：注册、登录回传桌面端、下载安装包、月费说明；**不是** XXAI 的默认发布出口。
- **扩展**：仅作「只用网页、未装桌面端」的降级；与桌面端平台登录态不互通。

### 6.2 内容组装

`PublishHandoff`（见 [publish-handoff.md](../../../docs/publish-handoff.md)）：

- `title` / `content` / `tags`
- `assets[]`：`kind` + `ossUrl`（发布台可 fetch）；可选 `libraryItemId`
- `source`：`workbench` | `ecom` | `canvas` | `publisher-web` | `import`

正式发布前，本机临时 URL 须先经 Book 暂存为 OSS URL。

### 6.3 来源

| 来源 | 行为 |
|------|------|
| 资产库 | XXAI 或发布台选用条目 → 填入草稿 |
| 外部导入 | 上传 Book OSS → 可选入库 → 发布 |
| XXAI 成片 | 当前版本视频/封面 + 文案 → handoff 唤起发布桌面端 |
| 画布 / 电商 | 作品 OSS URL + 文案 → 同一 handoff → 发布桌面端 |

### 6.4 执行

- Book `POST /api/sso/tools/publisher/jobs` 签发短时 `jobTicket`。
- `publisher-desktop` 用账号矩阵分区执行 `publisher-sync-core`。
- `social-publisher` 准入（管理员或已开通月费）。
- 发布不扣积分。

## 7. 用户主路径

1. 打开 XXAI；未登录也可本机剪辑。
2. 登录 Book 后：资产库、画布窗口、电商窗口、发布可用。
3. 画布出图 / 电商出片 → 入库或一键发布。
4. XXAI 成片 → 入库或一键发布 → **发布桌面端**。
5. 发布桌面端选账号、确认内容、发出去；结果回显到发布台（可选回写 Book）。

## 8. 验收标准（分期）

### Phase 0 — 已完成的联调底子（须按定稿改出口）

- [x] `PublishHandoff` 编解码
- [x] `publisher-web` 可解析 `?handoff=`（保留为降级）
- [x] XXAI 有一键发布入口与工程栏交接（主路径已改为桌面端）

### Phase 1 — 定稿文档与契约

- [x] 本需求、计划、handoff 契约、XXAI / 一键发布说明与架构表口径一致

### Phase 2 — Book SSO 与资产库

- [x] AW-103：`app=workbench`、loopback callback、XXAI 登录
- [x] XXAI `/library` 挂载统一资产库（Bearer）
- [x] 成片保存到 `workbench/` 并登记 AI 空间

### Phase 3 — 画布 / 电商托管进 XXAI

- [x] XXAI 模块入口 + 独立窗口打开画布、电商
- [x] 窗口内 SSO 与 origin 白名单
- [x] 画布/电商「一键发布」走同一 handoff

### Phase 4 — 发布桌面端主路径 + 小红书 V1

- [x] `publisher-desktop` 接收 handoff 并预填
- [x] XXAI 唤起发布桌面端（未安装则提示下载）
- [x] 发布前素材暂存 OSS
- [ ] 小红书图文 + 视频 E2E（全面测试阶段，需测试账号）

### Phase 5 — 生产与体验

- [x] 发布结果回显；可选 Book 任务记录
- [x] 桌面端安装包与 Book 下载页
- [x] 生产域名与画布/电商托管白名单

## 9. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-12-30 | 初稿（网页门户 + 扩展） |
| 2026-12-30 | **定稿**：XXAI 为全能桌面总台；画布/电商桌面壳托管同一套 Web；一键发布主路径改为 `publisher-desktop` |
| 2026-12-31 | 验收勾选与实现同步；后续收口见 28 号需求 |
