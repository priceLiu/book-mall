# XXAI 全能工作台 · 画布 / 电商 / Gateway / 自动更新 · 实施计划

> 需求：[28-xxai-workbench-canvas-ecom-autoupdate.md](../product/28-xxai-workbench-canvas-ecom-autoupdate.md)  
> 前序计划：[xxai-publish-integration-rollout.md](./xxai-publish-integration-rollout.md)  
> 状态：按本计划全量实施，含代码。完成后交全面测试。

## 0. 仓库与提交

| 产物 | 仓库 |
|------|------|
| 需求、计划、Gateway `app=workbench`、文档、待处理 | `priceLiu/book-mall` |
| XXAI 壳、托管窗口、资产库、Gateway 客户端、自动更新 | `priceLiu/ai-workbench` |

禁止在 `private_website` 根目录提交 `ai-workbench/` 文件。未要求时不主动 commit / push。

## 1. 架构（实施时不得偏离）

```
XXAI 桌面总台
  ├── 本机剪辑 / 录屏
  ├── Book 登录（应用内窗口，静默续签）
  ├── 资产库 ←→ Book Platform API / OSS
  ├── Gateway ←→ Book sk-gw（app=workbench）
  ├── 独立窗口托管 canvas-web
  ├── 独立窗口托管 e-commerce-toolkit
  ├── PublishHandoff → publisher-desktop
  └── 自动更新 ←→ GitHub Release 清单
```

## 2. Phase A — 文档

| # | 任务 | 验收 |
|---|------|------|
| A.1 | 写需求 28 | 本文档体系可引用 |
| A.2 | 写本计划 | 任务可执行 |
| A.3 | 更新 `docs/XXAI.md`、功能说明、资产库说明、升级机制、全部应用说明、27 号验收勾选 | 口径一致 |
| A.4 | 待处理 AW-103/105/106/107 完成；AW-104/102 本轮完成后改状态 | 与实现一致 |

## 3. Phase B — 托管窗口

| # | 任务 | 仓库 | 要点 |
|---|------|------|------|
| B.1 | 打开前 Book 登录 | ai-workbench | `HostedAppPage` 先 `ensureBookLogin()` |
| B.2 | 独立 partition | ai-workbench | `persist:xxai-canvas` / `persist:xxai-ecom` |
| B.3 | 聚焦时重新 re-enter | ai-workbench | 已开窗口再次打开时重走 SSO |
| B.4 | 安装包默认生产域名 | ai-workbench | 打包运行默认 canvas/ecom/book 生产域 |
| B.5 | 窗口内发布走本机桥 | ai-workbench | 已有 `publisher-desktop:` 拦截，回归 handoff |

## 4. Phase C — 资产库选用

| # | 任务 | 要点 |
|---|------|------|
| C.1 | 挂载 `GlobalAssetLibraryProvider` | `app=workbench`，`hideProjectSection` |
| C.2 | `/library` 走统一选用器 | 浏览 + 选用 |
| C.3 | 服务端按 URL 入库工程 media | 避免渲染进程 CORS |
| C.4 | 通用剪辑「从资产库添加」 | 插入当前工程 |

## 5. Phase D — Gateway

| # | 任务 | 仓库 | 要点 |
|---|------|------|------|
| D.1 | registry 接受 `app=workbench` | Monorepo | 无独立货架时回退到已上架 LLM |
| D.2 | XXAI Gateway 客户端 | ai-workbench | Bearer tools JWT 调 Book Gateway |
| D.3 | 设置页展示关联与模型 | ai-workbench | 未登录 / 未关联有说明 |
| D.4 | 禁止新增厂商 Key | 两仓 | 不改 `.env.local` 厂商密钥 |

本机 CLI Agent 仍用于出片，不在本轮改成 Gateway。

## 6. Phase E — 发布闭环

| # | 任务 | 要点 |
|---|------|------|
| E.1 | 保持 XXAI → desktop loopback | 已落地，回归 |
| E.2 | 托管窗口 handoff | 画布/电商协议由 XXAI 解析并 POST `/handoff` |
| E.3 | 真机小红书发出 | 全面测试阶段、需测试账号；本轮不自动发帖 |

## 7. Phase F — 自动更新

| # | 任务 | 要点 |
|---|------|------|
| F.1 | 发现新版本后自动下载校验 | 复用现有 `update-start` |
| F.2 | 准备完成后提示重启 | 不强制打断剪辑 |
| F.3 | 文档写明自动更新 | 升级机制 |
| F.4 | 首个 GitHub Release | 需发布权限；代码与清单流程先就绪。未发 Release 时检查失败按离线处理 |

## 8. 本地联调

1. Book `:3000`
2. 画布 `:3004`、电商 `:3007`
3. `publisher-desktop`
4. XXAI `npm start`（Node 24）

## 9. 全面测试清单（交付后）

- 登录 / 续签 / 退出
- 打开画布、电商，制作后资产库可见
- 资产选用插入剪辑
- 三端一键发布预填
- Gateway 模型列表
- 自动更新（有 Release 时）
- 单独打开一键发布，关闭后不唤起 XXAI

## 10. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-12-31 | 初版：文档、托管窗口、资产选用、Gateway、发布回归、自动更新，全量实施 |
