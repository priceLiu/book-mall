# XXAI

> **状态**：独立桌面项目。本机剪辑与录屏可启动。定位已定为 **AI 浏览器工作台**（单窗口 Tab + 对话栏 + 托管画布/电商 + 资产库 + 唤起一键发布桌面端）。Book SSO、画布/电商托管、发布桌面端主路径已按计划落地。
> **管理入口**：Book [`/admin/pending-features`](http://localhost:3000/admin/pending-features) → **待处理**  
> **独立仓库**：`priceLiu/ai-workbench`（本地目录 `ai-workbench/`，父仓库 `.gitignore` 忽略）  
> **功能说明**：[`ai-workbench/doc/功能说明.md`](../ai-workbench/doc/功能说明.md) · [`对话门户`](../ai-workbench/doc/对话门户.md)  
> **部署说明**：[`ai-workbench/doc/部署说明.md`](../ai-workbench/doc/部署说明.md)  
> **升级机制**：[`ai-workbench/doc/升级机制.md`](../ai-workbench/doc/升级机制.md)  
> **需求 / 计划**：[`27-xxai-asset-library-and-publish.md`](../book-mall/doc/product/27-xxai-asset-library-and-publish.md) · [`28-xxai-workbench-canvas-ecom-autoupdate.md`](../book-mall/doc/product/28-xxai-workbench-canvas-ecom-autoupdate.md) · [`xxai-publish-integration-rollout.md`](../book-mall/doc/plans/xxai-publish-integration-rollout.md) · [`xxai-workbench-integration-rollout.md`](../book-mall/doc/plans/xxai-workbench-integration-rollout.md)

---

## 1. 目标

XXAI 是用户本机的 **AI 浏览器工作台**：

- 打开 XXAI 后进入一个窗口：顶部 Tab，旁边是对话栏。窗口分左侧内容、中间对话、外侧历史。对话就是原来的门户对话，历史可单独收起，也可放到左边或右边。对话可以直接调用各应用已登记的功能。原来的 AI 工作台保留自有功能，在 Tab 里打开。
- 本机完成通用剪辑、录屏运镜与出片。
- 打开 XXAI 时可登录 Book。登录页嵌在 XXAI 窗口内，不打开系统浏览器，也不留下 loopback 回调页。登录后资产库、画布、电商和一键发布共用这次登录。桌面端会静默续签，不会因为短时 tools JWT 在约 10 分钟后掉线。
- 在 Tab 视图中打开 **同一套** 画布（`canvas-web`）与电商工具箱（`e-commerce-toolkit`），不另做一套 UI。打开过程显示深色过渡动画，页面就绪后再进入。系统浏览器仍可单独打开同一套。
- 「一键发布」唤起 **`publisher-desktop`**，经 [`PublishHandoff`](./publish-handoff.md) 预填草稿。从 XXAI 打开后关闭一键发布，会回到 XXAI；单独打开的一键发布关闭后不唤起工作台。
- 云端模型走 Book 关联的 Gateway；安装包支持自动检查、自动下载校验，确认后重启完成更新。

画布、电商、发布桌面端与 XXAI **分仓或分进程**；账号与素材真源在 Book。

## 2. 硬约束

| 项 | 约定 |
|---|---|
| 仓库 | 与 `private_website` 分开；本地放在本工作区；提交到 `priceLiu/ai-workbench` |
| 产品名 | XXAI |
| 运行 | 桌面应用。正式版 `127.0.0.1:3119`，开发版 `127.0.0.1:3129` |
| 画布 / 电商 | 桌面壳托管已部署 Web 应用；禁止把源码搬进 XXAI |
| 一键发布 | 主路径 `publisher-desktop`；工作台已登录则直接打开；未安装则提示下载或自动安装；`publisher-web` 只负责登录/下载/降级 |
| 更新 | 先读 OSS `desktop/xxai/` 公开清单，GitHub 清单作备用 |
| 登录 / 模型 | Book SSO `app=workbench`；生成类能力经 Gateway，禁止厂商直连 |
| 存储 | 工程与素材默认在本机用户目录 `XXAI`；云入库 OSS 前缀 `workbench/`；安装包 `desktop/xxai/`（每版覆盖） |

## 3. 本地启动

```bash
cd ai-workbench
# 需要 Node.js 24.15+ 的 24.x
npm run setup
npm start
```

`npm start` 打开 **XXAI Dev**（`127.0.0.1:3129`，数据目录 `XXAI Dev`），可与应用程序里的正式版 **XXAI**（`127.0.0.1:3119`）同时运行。

联调云能力时另起 Book `:3000`；测托管时起画布 `:3004`、电商 `:3007`；测发布时起 `publisher-desktop`。

## 3.1 Book 下载安装包

每版覆盖同一 OSS 对象，Book「下载工作台」URL 不改。Agent 规则：`.cursor/rules/xxai-desktop-oss-overwrite.mdc`（覆盖完成后必须回复用户）。

| 平台 | 对象 | 构建 |
|---|---|---|
| Mac Apple 芯片 | `desktop/xxai/XXAI-mac-arm64.dmg` | 本机 `npm run build:installer` |
| Windows x64 | `desktop/xxai/XXAI-Setup-x64.exe` | **必须在 Windows 64 位**上 `npm run build:installer`；或修好 GitHub Actions 账单后跑 `desktop-release.yml` |

```sh
cd book-mall
pnpm exec dotenv -e .env.local -- tsx scripts/publish-xxai-desktop.ts --mac ../ai-workbench/release/XXAI-*-mac-arm64.dmg
# Windows 包打好后再覆盖：
# pnpm exec dotenv -e .env.local -- tsx scripts/publish-xxai-desktop.ts --win ../ai-workbench/release/windows/XXAI-Setup-*-x64.exe
```

Mac 不能交叉编译 Windows 安装器。GitHub Actions 目前因账号账单限额无法跑 `windows-2025`。

## 4. 待处理

| 编号 | 事项 | 状态 |
|---|---|---|
| AW-100 | 独立项目与文档 | 本期完成 |
| AW-101 | 切断作者回传并改自有升级源 | 本期完成 |
| AW-102 | 自有 GitHub 仓库与首个 Release | Book 下载走 OSS 固定地址覆盖更新；Mac arm64 已发；Windows 需在 Win 机或修复 Actions 账单后补 |
| AW-103 | Book SSO `app=workbench` 与首页登录 | 已落地：loopback `/workbench-open` |
| AW-104 | Gateway 模型接入（禁止厂商直连） | 已落地：设置页读取 `app=workbench` 模型；调用走 Book Gateway |
| AW-105 | 资产库读写与成片入库 `workbench/` | 已落地：统一选用器，可插入通用剪辑工程 |
| AW-106 | 桌面壳托管画布、电商窗口 | 已落地：登录后续开、独立 session、聚焦时重新 re-enter。2027-01-01 起改为单窗口 Tab 托管 |
| AW-107 | 一键发布改唤起 `publisher-desktop` | 已落地：loopback / 自定义协议；网页门户仅降级 |

## 5. 变更记录

| 日期 | 变更 |
|---|---|
| 2027-01-01 | 标题栏空白处可拖动窗口；Tab 不再占满标题栏。检查更新改读 OSS 公开清单 |
| 2027-01-01 | 画布、电商与 Book 登录窗同步 Book 登录；在电商登录后打开画布不必再登一次 |
| 2027-01-01 | 开发版改为 XXAI Dev，端口 3129，可与正式版同时打开；标题栏空白处可拖动窗口 |
| 2027-01-01 | 标题栏放 Tab 与搜索；对话和历史收到顶栏，收起后主区铺满 |
| 2027-01-01 | 对话改为三区：左内容、中对话标签、右历史；停止会停掉 Agent 命令，并支持撤回和语音输入 |
| 2027-01-01 | XXAI 改为 AI 浏览器：单窗口顶部 Tab，对话栏可左右放置、可收起；画布/电商在 Tab 托管，独立打开方式保留 |
| 2026-12-31 | Book「下载工作台」改为 OSS 固定地址 `desktop/xxai/XXAI-mac-arm64.dmg`，之后每版覆盖 |
| 2026-12-31 | 画布、电商打开时显示过渡动画，避免白屏 |
| 2026-12-31 | 首页改为对话门户；对话可调用各应用功能 |
| 2026-12-31 | 托管窗口加固、资产库选用插入工程、Gateway `app=workbench`、安装包自动下载更新 |
| 2026-12-30 | 从 XXAI 打开的一键发布，关闭后回到工作台；单独打开则不唤起 |
| 2026-12-30 | Book 登录改在 XXAI 窗口内完成，不再打开系统浏览器回调页 |
| 2026-12-30 | 定位改为全能桌面工作台；画布/电商托管接入；发布主路径改为桌面端 |
| 2026-12-28 | 产品名由「AI 工作台」改为 XXAI；Dock、进程与窗口显示 XXAI |
| 2026-12-26 | 建立独立项目；工作区可见；更新改走自有 GitHub |
