# XXAI 全能工作台 · 资产库 / 画布电商托管 / 一键发布桌面端 · 实施计划

> 需求：[27-xxai-asset-library-and-publish.md](../product/27-xxai-asset-library-and-publish.md)  
> 契约：[docs/publish-handoff.md](../../../docs/publish-handoff.md)  
> 状态：需求已定稿，按本计划实施。未勾选项为待做。

## 0. 仓库与提交（强制）

| 产物 | 仓库 | 提交 |
|------|------|------|
| 需求、计划、Book SSO/OSS API、`shared/*`、画布/电商入口、`publisher-desktop` | `priceLiu/book-mall`（Monorepo 根即 `private_website`） | 一次或多次 commit |
| XXAI 壳、模块入口、资产库页、唤起发布台、handoff 副本 | `priceLiu/ai-workbench` | **独立 commit / push** |

禁止在 `private_website` 根目录提交 `ai-workbench/` 文件。

## 1. 架构定稿（实施时不得偏离）

```
XXAI 桌面总台
  ├── 本机剪辑 / 录屏
  ├── 资产库 ←→ Book Platform API / OSS
  ├── 独立窗口托管 canvas-web（:3004 / canvas.ai-code8.com）
  ├── 独立窗口托管 e-commerce-toolkit（:3007 / ecom.ai-code8.com）
  └── PublishHandoff → publisher-desktop（主发布台）

publisher-web     注册 / 登录回传 / 下载 / 网页降级
publisher-extension  仅网页降级执行器
Book              身份、月费、OSS、jobTicket
```

- 画布、电商 **只改原应用**；XXAI 只做入口、窗口、SSO、白名单。
- 发布 **主路径桌面端**；网页+扩展为降级。

## 2. Phase 0 — 已落地、须改口的底子

| 任务 | 路径 | 状态 |
|------|------|------|
| PublishHandoff 类型与编解码 | `shared/publisher-client/publish-handoff.ts` | 完成 |
| publisher-web `?handoff=` 预填 | `publisher-web/app/publish/page.tsx` | 完成（降级保留） |
| XXAI handoff 库与发布入口 | `ai-workbench/lib/publish-handoff.ts`、首页/`/publish`/工程栏 | 完成（出口待改桌面端） |
| Electron 允许本机 Book/门户 HTTP | `ai-workbench/desktop/navigation.cjs` | 完成（后续扩画布/电商/发布协议） |

## 3. Phase 1 — 文档定稿

| # | 任务 | 验收 |
|---|------|------|
| 1.1 | 更新需求 27 | 完成 |
| 1.2 | 更新本计划 | 完成 |
| 1.3 | 更新 `docs/publish-handoff.md` | 完成 |
| 1.4 | 更新 `docs/XXAI.md`、`docs/一键发布平台.md`、架构表、全部应用说明 | 完成 |
| 1.5 | 更新 `ai-workbench/doc/资产库与一键发布.md` | 完成 |

## 4. Phase 2 — Book SSO 与资产库

依赖：Book `:3000` 可登录。

| # | 任务 | 仓库 | 要点 | 验收 |
|---|------|------|------|------|
| 2.1 | `app=workbench` | Monorepo | `parsePlatformSsoApp`、`getWorkbenchOrigin`、re-enter | Book 已登录可签发 workbench code |
| 2.2 | loopback callback 白名单 | Monorepo | 仅 `http://127.0.0.1:<port>/auth/sso/callback` | 非法 redirect_uri 拒绝 |
| 2.3 | XXAI SSO 回调与 token 存储 | ai-workbench | 本机 `/auth/sso/callback` 换票；token 存桌面安全存储或本机 API | 登录后 introspect 成功 |
| 2.4 | 同步 GALD 到 ai-workbench | Monorepo 脚本 | `sync-global-asset-library.mjs` 含 `ai-workbench`；`AssetLibraryApp` 含 `workbench` | `--check` 无 drift |
| 2.5 | XXAI 资产库 API 客户端 | ai-workbench | Bearer 调 catalog / ai-space assets；无「本项目」Tab | 登录后能列出云资产 |
| 2.6 | `/library` 挂载选用器 | ai-workbench | 浏览 + 选用插入工程 | 选中图/视频进入当前工程或给出明确下一步 |
| 2.7 | 入库 API | Monorepo | `POST /api/sso/tools/workbench/deliverables`；OSS `workbench/{userId}/`；登记 `ai_space_video` | 成片出现在 AI 空间/资产库 |
| 2.8 | XXAI「保存到资产库」 | ai-workbench | 工程栏上传当前版本视频+封面 | 未登录提示登录；成功 toast |

**Phase 2 验收**：登录 XXAI → 打开资产库看到画布/电商已有作品 → 将当前成片入库 → 资产库能看到该条。

## 5. Phase 3 — 画布 / 电商托管进 XXAI

| # | 任务 | 仓库 | 要点 | 验收 |
|---|------|------|------|------|
| 3.1 | 模块登记 | ai-workbench | `WORKSPACE_MODULES` 增加画布、电商；首页入口 | 首页可点进 |
| 3.2 | 托管窗口 | ai-workbench | Electron `BrowserWindow` 加载画布/电商 origin；可配置本地/生产 | 窗口内可操作原应用 |
| 3.3 | origin 白名单 | ai-workbench | 仅画布、电商、Book 登录域；其它外链系统浏览器 | 恶意跳转被拦 |
| 3.4 | 窗口内 SSO | ai-workbench + Book | 打开前走 `re-enter?app=canvas\|e-commerce` | 已登录 Book 时窗口内已是登录态 |
| 3.5 | 环境配置 | ai-workbench | `XXAI_CANVAS_ORIGIN` / `XXAI_ECOM_ORIGIN`，默认本地端口 | 改 env 可切生产域 |
| 3.6 | 画布一键发布 | Monorepo canvas-web | 作品页构造 handoff，`source: canvas`，唤起 desktop | 发布台预填画布素材 |
| 3.7 | 电商一键发布 | Monorepo ecom | 现有发布入口改为 handoff → desktop；网页对话框降级 | 发布台预填电商素材 |

**Phase 3 验收**：XXAI 内打开画布完成一次出图并在资产库可见；打开电商同理；两边点一键发布都进入发布桌面端。

## 6. Phase 4 — 发布桌面端主路径 + 小红书 V1

| # | 任务 | 仓库 | 要点 | 验收 |
|---|------|------|------|------|
| 4.1 | handoff 投递契约 | Monorepo | 自定义协议 `publisher-desktop://publish?handoff=`；超长改本机 loopback 或短时 draft id | 文档与实现一致 |
| 4.2 | desktop 接收并预填 | publisher-desktop | 解析 handoff，填标题/正文/图/视频，进入发布编辑 | 从 XXAI 点发布后桌面端已预填 |
| 4.3 | XXAI 唤起 desktop | ai-workbench | 优先协议；未安装则提示 Book 下载页 | 未安装不静默失败 |
| 4.4 | 素材暂存 OSS | Monorepo | `POST /api/sso/tools/publisher/stage-media`；desktop 发布前把非 OSS URL 换成 OSS | 扩展/桌面能 fetch 成片 |
| 4.5 | desktop 申请 jobTicket | publisher-desktop | 用已存 client token 调 Book jobs API | 未开通 social-publisher 有明确错误 |
| 4.6 | 小红书图文 | sync-core + desktop | 账号分区已登录创作者中心 | 测试账号发出一条图文 |
| 4.7 | 小红书视频 | 同上 | 视频 URL 为 OSS | 测试账号发出一条视频 |
| 4.8 | 发布台资产库选用 | publisher-desktop | 登录后从 Book 资产库选素材填入草稿 | 不经过 XXAI 也能从库发布 |

**Phase 4 验收**：XXAI 成片 → 发布桌面端 → 小红书视频发出；画布/电商素材同样可发。网页 `:3011` 仅作降级抽测。

## 7. Phase 5 — 生产与体验

| # | 任务 | 验收 |
|---|------|------|
| 5.1 | 发布结果回显 | desktop 展示成功/失败；可选 POST Book 落库 |
| 5.2 | 安装包与下载页 | Book `/publisher/download` 含 desktop 版本号 |
| 5.3 | 生产白名单 | XXAI 生产包允许 canvas/ecom/publish 生产域与协议 |
| 5.4 | `publish.ai-code8.com` SSL | 门户可访问（登录/下载，非 XXAI 主发布） |
| 5.5 | 文档收口 | 一键发布平台、XXAI、架构表与现网一致 |

## 8. 建议实施顺序

1. Phase 1 文档（本轮）  
2. Phase 2 SSO + 资产库（云能力前提）  
3. Phase 4.1–4.5 发布桌面端接通（先改 XXAI 出口，避免继续走网页）  
4. Phase 3 画布/电商托管  
5. Phase 4.6–4.8 小红书 E2E  
6. Phase 5 生产  

Phase 3 与 4.1–4.5 可并行，但 **XXAI 一键发布必须先改到 desktop**，再扩画布/电商发布按钮。

## 9. 本地联调清单

1. Book `:3000`  
2. canvas-web `:3004`、e-commerce-toolkit `:3007`（测托管时）  
3. `publisher-desktop`（`pnpm --dir publisher-desktop dev`）  
4. XXAI `npm start`  
5. 测试账号已开通 `social-publisher`；小红书账号已在桌面端分区登录  

网页 `:3011` + 扩展仅在测降级时启动。

## 10. 风险

- 画布/电商托管窗口的 Cookie 与 SSO：必须走 re-enter，禁止只 load 裸 origin 指望「碰巧已登录」。
- handoff 放进自定义协议 URL 可能超长：预留短时 draft id。
- 本机 XXAI 文件 URL 不能作为正式发布素材，必须先入 OSS。
- 小红书 DOM 变更：桌面端与 sync-core 同版本回归。
- 两套仓库提交遗漏：Monorepo 与 ai-workbench 必须分别 push。

## 11. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-12-30 | 初版（网页门户主路径） |
| 2026-12-30 | 定稿重写：桌面总台、画布/电商托管、发布桌面端主路径、五期计划 |
