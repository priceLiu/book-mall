# 本地开发：一键启动

在仓库**根目录**执行（需先在各子工程完成过 `pnpm install`，并配置好 `book-mall/.env.local` 等）：

```bash
pnpm install                        # 根目录 concurrently
pnpm --dir e-commerce-toolkit install   # 首次：电商工具箱依赖（dev:all 会起 :3007）
pnpm --dir book-mall install            # 主站与其它子站按需在各自目录 install
pnpm dev:all                        # book-mall 先就绪，再并行启其余子站
pnpm dev:all:stagger                # mall 先就绪，其余子站间隔 3s 错峰启动
pnpm dev:all:clean                  # 杀占用端口 + 清各子站 .next + 再 dev:all
```

若 mall / gateway 出现 `Cannot find module './NNNNN.js'`、`react-dom.preload is not a function`、`Invalid hook call` 或 `useContext` 为 null：多为 **dev 运行中执行了 `next build`** 或 HMR 损坏缓存；**禁止**在 `next.config` 里 webpack alias `react` / `react-dom`（会破坏 Next 14 SSR）。**先停 dev**，再 `pnpm dev:reset-next-caches`（或 `dev:all:clean`）后重启；**勿与 dev:all 共用同一 `.next`**。mall 未就绪时其它子站上报 `POST /api/internal/platform-traffic/hit` 可能短暂 404，mall 编译完成后即恢复。

`dev:all` 进程表见仓库根 `scripts/dev-all.mjs`；终端里电商工具箱日志前缀为 `[ecom]`。

启动顺序：**book-mall 立即启动** → `dev-all-wait-mall.mjs` 探测 `:3000` HTTP 就绪 → **默认再等待 20s** → 其余子站 `pnpm dev`（`--stagger` 时在上述基础上再间隔 3s）。poll-loop 在 mall 就绪后约 5s 启动。

可选环境变量：`DEV_ALL_STAGGER_SEC=3`（子站间隔秒）、`DEV_ALL_MALL_SETTLE_SEC=20`（mall HTTP 就绪后额外等待秒）、`DEV_ALL_POLL_SETTLE_SEC=5`（poll-loop 额外等待秒）。

全部子站 HTTP 就绪后，终端会自动打印 **就绪汇总表**（`scripts/dev-all-ready.mjs`）；也可单独运行 `node scripts/dev-all-ready.mjs` 探测当前机器上的 dev 端口。

启动后在浏览器打开 **开发导航页**（需 book-mall 已起来）：

**http://localhost:3000/dev**

可查看各子站的链接与在线状态（绿点 = 已响应），并说明 `story:poll-loop` 后台进程。该页面仅在 `NODE_ENV=development` 时存在。

**全站架构、端口、Gateway 密钥逻辑**：见 [全站架构图与配置表.md](./全站架构图与配置表.md)。

**XXAI**（独立仓库，不加入 `dev:all`）：见 [XXAI.md](./XXAI.md)。本地 `cd ai-workbench && npm run setup && npm start`。

**运维台**（独立仓库，不加入 `dev:all`）：见 [运维台.md](./运维台.md)。本地 `cd ops-console && npm install && npm start`，打开「运维台开发」窗口；本机服务默认 http://127.0.0.1:3014 。应用程序里的正式版仍用 http://127.0.0.1:3013 。

### 平台简易剪辑台 UI 包

**终端用户（线上）**：只打开浏览器使用电商 / 画布，**不需要**也**不能**在本机执行 `pnpm install`；剪辑台 JS 已打进各子站 Next **standalone** 镜像，TTS/合成走 Book API。

| 角色 | 做什么 |
|------|--------|
| **用户** | 访问已部署站点即可 |
| **CloudBase 构建** | 子目录 Dockerfile `COPY docker-shared/platform-compose-ui` → `/book-mall/platform-compose-ui`，构建阶段 `pnpm install --frozen-lockfile` + `next build`（在镜像里完成，与用户无关） |
| **仓库开发** | Monorepo 本地 `file:../book-mall/platform-compose-ui`；`pnpm dev:all` 会自动 `sync:platform-compose-ui`；发版前可跑 `pnpm sync:platform-compose-ui:check` |

- 源码：`book-mall/platform-compose-ui`（`@private/platform-compose-ui`）
- **Tailwind**：`e-commerce-toolkit` / `canvas-web` 的 `tailwind.config.ts` 须 `content` 包含该包（否则剪辑浮层类名不进 CSS，只会看到遮罩）
- 说明：[平台简易剪辑台.md](./平台简易剪辑台.md)

## 端口与服务

| 工程 | 端口 | 地址 |
|------|------|------|
| book-mall（主站 / API / DB） | 3000 | http://localhost:3000 |
| tool-web（工具站） | 3001 | http://localhost:3001 |
| finance-web（财务） | 3002 | http://localhost:3002 |
| story-web（漫剧） | 3003 | http://localhost:3003 |
| canvas-web（画布） | 3004 | http://localhost:3004 |
| gateway-web（Gateway BYOK） | 3005 | http://localhost:3005 |
| prompt-optimizer-platform（提示词优化器） | 3006 | http://localhost:3006 |
| e-commerce-toolkit（电商工具箱） | 3007 | http://localhost:3007 |
| quick-replica-web（快速复制） | 3008 | http://localhost:3008 |
| director-web（3D导演台） | 3009 | http://localhost:3009 |
| common-tools（常用工具） | 3010 | http://localhost:3010 |
| publisher-web（一键发布） | 3011 | http://localhost:3011 |
| voice_web 前端 / 后端（语音转写，独立仓库） | 5173 / 3012 | http://localhost:5173 |
| ai-workbench（XXAI 正式版，桌面应用） | 3119 | 应用程序「XXAI」 |
| ai-workbench（XXAI 开发，独立仓库） | 3129 | 不走 `dev:all`；`cd ai-workbench && npm start`，打开「XXAI Dev」 |
| ops-console（运维台正式版，桌面应用） | 3013 | 应用程序「运维台」 |
| ops-console（运维台开发，独立仓库） | 3014 | 不走 `dev:all`；`cd ops-console && npm start` |

### 电商工具箱 · 穿搭动作迁移 Studio

- 路由：**http://localhost:3007/ecom/outfit-video**（旧 `/ecom/video/outfit` 301 重定向）
- Platform API：`book-mall/app/api/sso/tools/ecom/outfit-video/*`
- 技术契约：`book-mall/doc/ecom/video-workflow-template-spec.md`（`ecom-video-workflow/v1` · 模板 `outfit-v1`）

### 电商工具箱 · 图片编辑

- 路由：**http://localhost:3007/ecom/image-editor**（侧栏「图片处理」分组 · 裁剪 / 抠图 / 调色 / AI 消除）
- 复用 Platform API：`/api/sso/tools/ecom/image-processing/{models,edit}` · 局部裁剪为前端 Canvas

### 电商工具箱 · 图片分层 Studio

- 路由：**http://localhost:3007/ecom/image-layer**（营销侧栏 · Seedream 5.0 Pro）
- Platform API：`book-mall/app/api/sso/tools/ecom/image-layer/{upload,decompose,edit}`
- 产品 SSOT：`docs/图片分层.md` · POC：`book-mall/scripts/poc-seedream-image-layer.ts`

### 电商工具箱 · 营销海报制作

- 路由：**http://localhost:3007/brand/poster**（品牌侧栏 · 傻瓜/专业 · 图字分离 · `StoryboardModelPickerDialog`）
- Platform API：`book-mall/app/api/sso/tools/ecom/poster/*`（projects、auto-plan、generate、compose、batch-generate、export ZIP、festivals）
- Gateway `clientPage`：`ecom/<userId>/<projectId>/ecom-toolkit__poster__generate`（生图经 `generateEcomImage` + `workspaceId=projectId`）
- 程序排版：共用 `POST /api/sso/tools/ecom/copy-overlay/compose` 与 `@private/ecom-copy-overlay`
- 若改 `shared/ecom-copy-overlay` 后页面 **500 / Cannot find module `./layer-ops`**：仓库根执行 `pnpm sync:ecom-copy-overlay`（`dev:all` 已自动跑），并 **重启 :3007**
- 若 **Build Error · `docker-shared/global-asset-library/index.ts` 不存在**：真源在 `e-commerce-toolkit/docker-shared/global-asset-library/`；执行 `pnpm sync:global-asset-library` 同步到 canvas-web / book-mall，并重启 :3007
- 若 **`/api/tools-session` 500 · `MODULE_NOT_FOUND`**（常伴随旧 `.next` 缓存）：仓库根执行 **`pnpm ecom:dev-reset`**，再重启 `:3007`
- 产品 SSOT：`docs/AI 海报.md`

### 电商工具箱 · IP 母版 Studio

- 路由：**http://localhost:3007/brand/ip**（品牌侧栏 · 四步无解锁）
- Platform API：`book-mall/app/api/sso/tools/ecom/ip-master/*`
- 产品 SSOT：`book-mall/doc/ecom/ip-master-requirements.md`（真源 PRD：`docs/IP母版PRD.md`）
- **用户使用说明**：`docs/电商品牌创作-使用说明.md`（手办 / VI / 母版 / 海报）
- 下游：手办 / 品牌 VI 参考区「从母版库导入」→ `/library?tab=ip-master-library`

**手动验收（发布前）**

1. VI 第 7 步拼版成功后中栏立即出图（不依赖 refetch）。
2. VI 第 8 步在 hero/emoji/merch 齐时助手可「进入第 8 步」（无需第 7 步 ready）。
3. IP 母版：四种输入模式 +「生成结构化模板」→ 校对 → 保存进母版库 / 工作流草稿 `ip-master`（Studio 无右侧助手，见 `docs/电商品牌创作-使用说明.md` §3）。
4. 手办载入母版后 hero 生图请求体含母版约束块。

## 漫剧：带上 KIE 轮询

本地没有公网回调时，生成任务靠 poll worker 拉结果。在 `dev:all` 基础上多加一条 poll-loop：

```bash
pnpm dev:all:story
```

等价于 8 个子站 `pnpm dev`（含 **e-commerce-toolkit :3007**）+ `story` / `canvas` / `gateway` 三条 poll-loop。

## 数据库连接（DB-Resilience-R1 · Phase C）

`dev:all` + 三条 poll-loop 会**同时**连同一 `DATABASE_URL`。腾讯云 CDB **直连**时务必限制每进程连接数，否则易出现 `Can't reach database server` / `Server has closed the connection`（P1001）。

### 本地开发怎么连库

| 变量 | 用途 |
|------|------|
| `DATABASE_URL` | **运行时**（book-mall / poll-loop / Prisma Client）— 走连接池端口或直连 CDB |
| `DIRECT_DATABASE_URL` | **仅** Prisma CLI `migrate deploy`；防火墙常拦直连 → 迁移改用 `pnpm db:apply-pending` |

**网络（禁止 VPN）**：本地开发 **不得** 通过 VPN 连库或访问 OSS/厂商 API。数据库使用 `DATABASE_URL` **公网连接池**；不可达时查白名单、`db:ping`、连接池预算（见 `.cursor/rules/no-vpn-networking.mdc`）。

`pnpm dev:all` 启动时会 TCP 探测远程库并黄色提示；随时可自检：

```bash
pnpm --dir book-mall db:ping
```

**推荐**在 `book-mall/.env.local` 的 `DATABASE_URL` query 追加（直连 CDB 时可省略 `connection_limit`，代码默认注入 30；经 PgBouncer 建议显式 `15`）：

```
pool_timeout=30&connect_timeout=15
```

| 场景 | 建议 |
|------|------|
| 全量 `pnpm dev:all` | book-mall **不再**硬编码 `PRISMA_CONNECTION_LIMIT=12`；直连默认 30/进程，PgBouncer 默认 15 |
| 仍频繁 P2024 | `pnpm dev:all:nopoll` 或重启 dev:all；勿在 URL 设过小 `connection_limit`（如 10） |
| Book 页 `PrismaPoolBusyError` | 连接池闸门默认**关闭**；勿设 `PRISMA_DB_GATE=1` 除非刻意压测。改代码后须 **重启 dev:all**（Prisma Client 缓存在 globalThis） |
| 连接预算自检 | `GET http://localhost:3000/api/dev/health` → `database.budget`（mall + 3×poll 估算 vs 推荐上限） |
| 对账排队任务 | `pnpm --dir book-mall canvas:queued-reconcile` |
| 洗误标 Gateway log | `pnpm --dir book-mall gateway:repair-insufficient-mislabel -- --apply` |

poll-loop 子进程已在 `package.json` 设 `PRISMA_CONNECTION_LIMIT=1`（3 个 worker：story / canvas / gateway）。dev:all 估算总连接 = mall 进程 limit + 3×1；详见 health API `database.budget`。生产 PgBouncer / 连接预算见 `deploy/tencent/pgbouncer/README.md`。

### 页面并发风暴 · 本地提速（2026-09）

| 现象 | 做法 |
|------|------|
| 首次打开 canvas / 电商分镜极慢（20–170s） | **一次性**落库 Gateway 模型注册表：`pnpm --dir book-mall tsx scripts/seed-gateway-model-registry.ts --confirm`（勿依赖请求热路径全量 sync） |
| DB 连接池打满 / P2024 | `pnpm dev:all:nopoll`（或根目录 `--no-poll`）减少 poll-loop；见上表连接预算 |
| canvas 同页多次 `/api/tools-session` | 已合并：`CanvasShellSessionProvider` + `?lite=1` 心跳 + inflight 去重 |
| 我的画布 SSR 后重复拉列表 | SSR `initialPage` 首屏展示，2.5s 后再后台 revalidate |
| 电商分镜冷启动 models + project 并发 | 走 `storyboard/boot` 合并 API；models 缓存 stale-while-revalidate |
| 电商工具箱整页无样式（链接挤一团、侧栏像纯 HTML） | 多为 `/_next/static/css/app/layout.css` **404**（`.next` 与 dev 编译不同步或 EMFILE）。停 `dev:all` → `rm -rf e-commerce-toolkit/.next` → 再启；浏览器硬刷新。仍复现：`ulimit -n 10240` 或 `WATCHPACK_POLLING=true`（`dev:all` 已默认） |

**连接池饱和时的产品行为（2026-08）**：Prisma 重试耗尽 → 统一 `DbUnavailableError`；RSC 有 `app/error.tsx` + account 布局降级；SSO/auth API → 503 `SYSTEM_BUSY`（非 500 红屏）。

Release 全文：`docs/releases/2026-06-db-resilience-r1.md`。

## 说明

- `Ctrl+C` 会结束全部子进程（`concurrently -k`）。
- 本命令**不会**启动 PostgreSQL；请确保 `book-mall/.env.local` 里 `DATABASE_URL` 可用。
- 各工程 `.env.local` 仍按 `deploy.md` §1 配置（`TOOLS_PUBLIC_ORIGIN`、`NEXT_PUBLIC_BOOK_MALL_URL` 等须与上表端口一致）。

---

## 提示词优化器 · 构建要求

与 canvas-web / story-web 一样，**生产环境靠 CloudBase `git push` 自动构建**；本地开发与 CI 须遵守下列约定。

### 目录

| 路径 | 说明 |
|------|------|
| `prompt-optimizer-platform/` | Next 平台壳（SSO、BFF、`middleware`） |
| `prompt-optimizer-platform/prompt-optimizer/` | 上游 Vue vendor（git subtree，**必须在平台目录内**） |

vendor 不可放在仓库根目录：CloudBase **目标目录**为 `prompt-optimizer-platform` 时，构建上下文无法访问同级文件夹。

### 不要提交的内容

`prompt-optimizer-platform/.gitignore` 已忽略：

- `public/assets/`、`public/index.html`、`public/config.js`、`public/favicon.ico`

这些由 Docker 多阶段构建或本地 `pnpm build:prompt-vendor` 生成，**不要** `git add` 进仓库。

### 本地首次 / vendor 变更后

`:3006` 默认只起 Next 壳；要看完整 Vue UI 需先构建 vendor：

```bash
# 上游要求 Node ^22（与 Dockerfile 一致）
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"

cd prompt-optimizer-platform/prompt-optimizer
pnpm install
cd ../..
pnpm build:prompt-vendor
```

根目录快捷命令：

```bash
pnpm build:prompt-vendor       # 构建 vendor 并拷贝到 public/
pnpm build:prompt-vendor:copy  # 仅拷贝已有 packages/web/dist（跳过 build）
```

本地构建时的环境变量（脚本默认）：

- `VITE_PLATFORM_GATEWAY=1`
- `VITE_GATEWAY_WEB_ORIGIN=http://localhost:3005`

### 生产 / CloudBase 部署

与 canvas、story 相同：**新建云托管服务**，Monorepo 子目录填 `prompt-optimizer-platform`，端口 **3006**，域名 `prompt.ai-code8.com`。

`Dockerfile` 会自动：

1. 在镜像内 `pnpm build:core && build:ui && build:web`（`VITE_GATEWAY_WEB_ORIGIN=https://gateway.ai-code8.com`）
2. 拷贝 `dist` → `public/`，再 `next build` standalone

环境变量见 `deploy/tencent/prompt-optimizer-platform.env.example`；book-mall 须配置 `PROMPT_OPTIMIZER_PUBLIC_ORIGIN` 且 `TOOLS_SSO_*` 与各子站一致。

详细说明：[docs/prompt-optimizer.md](./prompt-optimizer.md)、[deploy/tencent/README.md](../deploy/tencent/README.md)。

Agent 约束见 `.cursor/rules/prompt-optimizer-platform-build.mdc`。

## canvas-web · 门户路由（:3004）

| 路由 | 说明 |
|------|------|
| `/` | 首页：精选工作流（Featured）+ 社区模板（Templates） |
| `/projects` | 我的画布列表 |
| `/assets` | 项目资产（子导航） |
| `/characters` | 角色库（子导航） |
| `/scripts` | 脚本包列表（子导航） |
| `/storyboards` | 分镜产出（子导航） |
| `/guides/project-assets` | 资产指南（子导航） |
| `/canvas/[id]` | 画布编辑（组顶栏/工具栏可分享工作流） |

功能需求详见 `canvas-web/docs/canvas-portal-product-requirements.md`。

### Canvas 任务完成同步（可选 env）

| 变量 | 默认 | 说明 |
|------|------|------|
| `CANVAS_ACTIVE_OPPORTUNISTIC_POLL_MS` | 3000 | 用户正在看画布时，读路径 opportunistic poll 最短间隔 |
| `CANVAS_IDLE_OPPORTUNISTIC_POLL_MS` | 8000 | 非活跃项目 opportunistic poll 最短间隔 |

详见 [`canvas-web/docs/canvas-task-completion-sync.md`](../canvas-web/docs/canvas-task-completion-sync.md)。

## QuickReplica · MiniMax 音色同步

MiniMax 系统音色与试听 MP3 经离线脚本写入 OSS，并生成 `book-mall/content/quick-replica/minimax-voice-catalog.json` 供 Platform API 分页读取。

**运行时无需** `.env.local` 的 `MINIMAX_API_KEY`：Book / QuickReplica **不直连** MiniMax，只经 Gateway；凭证在 `docs/minimax.md` 首行 `api-key:`，执行一次：

```bash
cd book-mall
pnpm qr:bind-minimax-gateway   # 读 minimax.md → 写入所有 ADMIN 的 Gateway 凭证池并绑定 sk-gw
pnpm gateway:seed-registry     # 模型注册表（已含 5 个 MiniMax modelKey）
```

Gateway 路由：`POST /api/gw/v1/minimax/tts`、`/voices/query`、`/voice-convert`、`/music/generate` 等。接口说明见 [docs/minimax.md](./minimax.md)（**不含** API Key）。

## QuickReplica · 浏览 gallery 静态快照

首页 feed、分类模板列表、kind 浏览数据经 `StaticPageSnapshot`（`pageKey=quick-replica-gallery`）预生成，减少进入分类时的 DB 查询风暴。

```bash
cd book-mall
pnpm qr:gallery-snapshot-generate   # 写入当日快照；Admin → 静态资源管理 → QuickReplica 可手动触发
```

- 公开读：`GET /api/public/static-snapshots/quick-replica-gallery`（Book）
- QuickReplica BFF：`GET /api/gallery-snapshot`（同域代理）
- 平台 API `scope=all` / `homeFeed=1` / `kinds` 优先读快照，再合并用户自有模板（小查询）
- Cron：与其它静态页快照一并走 `runAllStaticSnapshotGenerations`（Admin 静态资源管理 / 内部 generate 路由）

发布/上下架模板后建议重新生成快照，或等 Cron 刷新。

