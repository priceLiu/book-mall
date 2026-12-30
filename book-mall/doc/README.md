# AI Mall（知识工具订阅站）— 文档导航

实现任何需求前，须先阅读 **[开发约束与流程](./process/development-constraints.md)**，并对照本产品文档体系制定与勾选计划。

查全部产品名、文件夹、仓库、端口、域名： **[全部应用项目说明](./全部应用项目说明.md)**。

## 产品与业务

| 文档 | 说明 |
|------|------|
| [**全部应用项目说明.md**](./全部应用项目说明.md) | **全部产品名、文件夹、Git 仓库、端口、域名、架构图** |
| [00-overview.md](./product/00-overview.md) | 文档目的、定位、名词、文档关系 |
| [01-catalog-and-permissions.md](./product/01-catalog-and-permissions.md) | 产品分类、权限矩阵 |
| [02-users-billing-and-balance.md](./product/02-users-billing-and-balance.md) | 用户层级、订阅与余额、最低余额线、提现结算 |
| [**points-wallet-topup-spec.md**](./product/points-wallet-topup-spec.md) | **点数口径、充值入账、充送优惠券（模板/领取/核销）、meta 与对账** |
| [03-metering-llm-and-tools.md](./product/03-metering-llm-and-tools.md) | 大模型/高阶工具计量方案、水位预警（含后台） |
| [04-user-center.md](./product/04-user-center.md) | 前台用户中心 |
| [**gateway-user-guide.md**](./product/gateway-user-guide.md) | **Gateway 用户需知**（Book↔Canvas 流程、用量查看） |
| [05-admin.md](./product/05-admin.md) | 后台管理（含预警与对账） |
| [06-flows.md](./product/06-flows.md) | 核心业务流程 |
| [07-operations.md](./product/07-operations.md) | 运营与公示要求 |
| [**11-ai-tryon-cost-template-v1.0.md**](./product/11-ai-tryon-cost-template-v1.0.md) | **AI 试衣成本模板 v1.0.0**（四模型挂牌、阶梯、用量/价库、试衣间报价链接） |
| [08-independent-tools-sso.md](./product/08-independent-tools-sso.md) | 独立工具站 · 黄金会员与 SSO 边界 |
| [**09-finance-refactor-and-tool-federation.md**](./product/09-finance-refactor-and-tool-federation.md) | **财务模块重构与工具联邦**（技术草案：API 映射、序列图、Billing v1） |
| [**10-multimodal-studio-and-finance-master-plan.md**](./product/10-multimodal-studio-and-finance-master-plan.md) | **全模态工作室 + 财务重构 — 整体方案（通俗版）**：`m.ai-code8.com` 与 `book`/`tool` 分工、用户/后台/核算、落地顺序 |
| [**12-platform-app-federation.md**](./product/12-platform-app-federation.md) | **平台联邦架构**（独立部署、门户、Book SSO、Gateway、第三方接入） |
| [**13-tool-service-fee-and-wallet.md**](./product/13-tool-service-fee-and-wallet.md) | **工具技术服务费与钱包**（月费 + Gateway BYOK，退役按次扣点） |
| [**20-platform-api-member-proposal.md**](./product/20-platform-api-member-proposal.md) | **API 会员方案**（定价 · **订阅价格 / API 价格** 双页 · HTTP Key · 未实施） |
| [**21-unified-credit-formula-v2.md**](./product/21-unified-credit-formula-v2.md) | **单积分统一计价 v2**（一种积分、人人同 U₀、ppc 价差、毛利护栏） |
| [**22-quick-replica-credits-preview.md**](./product/22-quick-replica-credits-preview.md) | **快速复制 · 生成前积分预览**（Platform API + 产生钮 hint） |
| [**23-new-model-onboarding-mandatory.md**](./product/23-new-model-onboarding-mandatory.md) | **新模型接入强制规范**（Gateway 注册 · 运营中心上架 · 成本积分 · API 文档 · 禁止直连） |
| [**24-prompt-hub-open-library.md**](./product/24-prompt-hub-open-library.md) | **提示词库（Prompt Hub）** · 全平台开放查阅 + 优化器联动（草案） |
| [**25-canvas-pro2-script-structured-output.md**](./product/25-canvas-pro2-script-structured-output.md) | **画布剧本结构化（Pro2）** · JSON 围栏 + 胖/瘦结构 + Zod + MD 回退 |
| [**26-platform-traffic-analytics.md**](./product/26-platform-traffic-analytics.md) | **全站访问统计 Phase 1**（按 appKey PV/UV/IP · Book 汇聚 · 管理后台） |
| [**platform-assistant-knowledge-sources.md**](./product/platform-assistant-knowledge-sources.md) | **AI 小智知识库** 白名单维护与重建索引 checklist |
| [**14-tenant-team-design.md**](./product/14-tenant-team-design.md) | **租户/团队体系完整设计**（租户/席位/RBAC/资源共享/财务对账/使用明细/单会话；待评审） |
| [**15-team-usage-manual.md**](./product/15-team-usage-manual.md) | **团队/公司版使用手册**（开通/成员席位/公共私有库/账单对账/BYOK/FAQ） |
| [**我的AI空间.md**](./product/我的AI空间.md) | **我的 AI 空间**（个人中心跨应用 Pin、数字人/音频/视频库、合成创作台） |
| [**AI 空间功能设计文档.md**](./product/AI%20空间功能设计文档.md) | **AI 空间 · 全局资产库与自由画布**（5 整页模板、5 尺寸档位、12 挂件、公开分享页） |
| [**27-xxai-asset-library-and-publish.md**](./product/27-xxai-asset-library-and-publish.md) | **XXAI 全能工作台**：资产库、画布/电商托管、一键发布桌面端 |
| [**prompt-optimizer-platform.md**](./product/prompt-optimizer-platform.md) | **提示词优化器**（上游 Vue 接入、Gateway 断直连、工具月费） |

协作需求草案：[**v1.1**](./v1.1)（独立 AI 工具集成 · 试衣间等）。

财务规则总则（**强制**）：

- [**finance-rule-v1.0**](./finance/finance-rule-v1.0.md) — 价格 / 扣费 / 钱包 / 快照 / 财务页面 全流程**唯一规则源**（任何与本文冲突的代码与文档须修复）
- [财务总宪（v0）：价格基线 / 公式 / 偏差登记](./finance/00-pricing-source-of-truth.md)

版本里程碑（大块迭代）：

- [**v2.0 — 订阅中心 · 工具套件 · 课程占位**](./releases/v2.0-tools-subscription-courses.md)
- [**2026-05-16 — 订阅套餐版本谱系（停旧发新 · 价不可改）**](./releases/2026-05-16-subscription-plan-lineage.md)
- [**2026-05-16 — 按秒计费（WalletHold）+ 模型校准（ModelCatalog / ModelAlias）**](./releases/2026-05-16-per-second-billing-and-model-calibration.md)
- [**2026-05-18 — 价格基线重对齐 / 公示统一 / 全用户明细 / 误扣修正**](./releases/2026-05-18-pricing-baseline-realign-and-disclosure.md)
- [**2026-05-19 — AI 试衣成本计算模板 v1.0.0**](./releases/2026-05-19-ai-tryon-cost-template-v1.0.md)（草稿 · 见 [产品需求](./product/11-ai-tryon-cost-template-v1.0.md)）
- [**2026-06-06 — 火山方舟 Gateway 全量补齐**](./releases/2026-06-06-volcengine-gateway-full.md)

## 技术与环境

| 文档 | 说明 |
|------|------|
| [stack-and-environment.md](./tech/stack-and-environment.md) | Neon、Vercel、支付、SSO 摘要、样式与环境变量约定 |
| [tools-sso-environment.md](./tech/tools-sso-environment.md) | 独立工具站 SSO：环境变量、`issue` / `exchange` / `introspect` API |
| [platform-api-v1.md](./tech/platform-api-v1.md) | **Platform API v1**（SSO / Gateway / 错误码 / 第三方接入） |
| [gateway-volcengine-architecture.md](./tech/gateway-volcengine-architecture.md) | **火山方舟 Gateway**（KIE 隔离、apiFamily、地域/baseUrl、人像库） |
| [model-api.md](./model-api.md) | 火山 Seedance 2.0 · Gateway 实现对照表 |

若外部协作方只接受单文件入口，可使用根目录 **[product.md](./product.md)**（索引）。

| 文档 | 说明 |
|------|------|
| [development-constraints.md](./process/development-constraints.md) | 开发前读文档、计划勾选、归类写入 |
| [**2026-platform-unification-rollout.md**](./plans/2026-platform-unification-rollout.md) | **平台统一改造实施计划**（SSO、Gateway 财务、Canvas/Story 迁移） |
| [**2026-06-08-gateway-multi-credential-and-tenant-rollout.md**](./plans/2026-06-08-gateway-multi-credential-and-tenant-rollout.md) | **待开发** · Gateway 多凭证 + 租户/子账号/计费/Redis/资产（Sprint 0 + 五轨道） |
| [**2026-platform-prelaunch-checklist.md**](./plans/2026-platform-prelaunch-checklist.md) | **上线前验收清单**（按 book / tool / canvas / story / gateway 分项） |
| [**2026-prompt-optimizer-platform-rollout.md**](./plans/2026-prompt-optimizer-platform-rollout.md) | **提示词优化器平台接入**（vendor + Gateway + 薄壳） |
| [**2026-phase-d-service-fee-billing.md**](./plans/2026-phase-d-service-fee-billing.md) | **Phase D 技术服务费**（任务勾选与验收） |
| [**xxai-publish-integration-rollout.md**](./plans/xxai-publish-integration-rollout.md) | **XXAI 工作台实施计划**（SSO、资产库、画布/电商托管、发布桌面端） |
| [mock-payment-checkout.md](./process/mock-payment-checkout.md) | 模拟收银（过渡）：订阅 + 钱包充值、假二维码、`ALLOW_MOCK_PAYMENT` 与安全说明 |
| [real-payment-integration.md](./process/real-payment-integration.md) | **正式接入支付**（支付宝扫码等）：异步通知、幂等、合规要点 |
| [2026-05-11-tools-sso-gold-member.md](./plans/2026-05-11-tools-sso-gold-member.md) | v1.1 工具站 SSO + 黄金会员 — 计划与进度 |
| [**2026-finance-billing-rollout.md**](./plans/2026-finance-billing-rollout.md) | **财务 / Billing 演进分阶段清单**（与 09 架构草案配套） |
| [schema-changelog.md](./database/schema-changelog.md) | 数据库结构变更登记 |
| [logic/README.md](./logic/README.md) | 功能逻辑类文档存放约定 |
| [tools-sso-session.md](./logic/tools-sso-session.md) | 工具站 SSO 时序、失败分支与实现清单 |
| [tool-monthly-service-fee.md](./logic/tool-monthly-service-fee.md) | **工具按月技术服务费**（课程 vs 工具、扣款、Gateway） |

## 模板

| 文档 | 说明 |
|------|------|
| [feature-plan-template.md](./templates/feature-plan-template.md) | 需求开发计划与进度勾选模板 |
