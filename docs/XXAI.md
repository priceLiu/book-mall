# XXAI

> **状态**：独立桌面项目已放入 Book 工作区。本期完成本地可启动、自有名称、切断作者回传、自有 GitHub 升级通道。Book 登录、Gateway、首页入口尚未接入。  
> **管理入口**：Book [`/admin/pending-features`](http://localhost:3000/admin/pending-features) → **待处理**  
> **独立仓库**：`priceLiu/ai-workbench`（本地目录 `ai-workbench/`，父仓库 `.gitignore` 忽略）  
> **功能说明**：[`ai-workbench/doc/功能说明.md`](../ai-workbench/doc/功能说明.md)  
> **部署说明**：[`ai-workbench/doc/部署说明.md`](../ai-workbench/doc/部署说明.md)  
> **升级机制**：[`ai-workbench/doc/升级机制.md`](../ai-workbench/doc/升级机制.md)

---

## 1. 目标

在 Book 工作区内可见、仓库独立的本地视频工作台。用户在本机完成通用剪辑和录屏运镜。后续再接入 Book 账号、Gateway 模型和素材。

## 2. 硬约束

| 项 | 约定 |
|---|---|
| 仓库 | 与 `private_website` 分开；本地放在本工作区 |
| 产品名 | XXAI |
| 运行 | 桌面应用，本机 `127.0.0.1`，本期无新 HTTP 端口 |
| 更新 | 只访问 `priceLiu/ai-workbench` 的 GitHub 清单与 Release |
| 登录 / 模型 | 本期不做 Book SSO、不做 Gateway；后续禁止厂商直连 |
| 存储 | 工程与素材默认在本机用户目录 `XXAI`；若仍有旧目录 `AI 工作台` 且尚未生成 `XXAI`，启动时会迁过去 |

## 3. 本地启动

```bash
cd ai-workbench
# 需要 Node.js 24.15+ 的 24.x
npm run setup
npm start
```

## 4. 待处理

| 编号 | 事项 | 状态 |
|---|---|---|
| AW-100 | 独立项目与文档 | 本期完成 |
| AW-101 | 切断作者回传并改自有升级源 | 本期完成 |
| AW-102 | 自有 GitHub 仓库与首个 Release | 仓库已建：https://github.com/priceLiu/ai-workbench ；Actions 工作流待具备 `workflow` 权限后推送；首个安装包 Release 待发 |
| AW-103 | Book 首页入口与 SSO `app=workbench` | 待处理 |
| AW-104 | Gateway 模型接入（禁止厂商直连） | 待处理 |
| AW-105 | 与 Book 素材/账号后续整合 | 待处理 |

## 5. 变更记录

| 日期 | 变更 |
|---|---|
| 2026-12-28 | 产品名由「AI 工作台」改为 XXAI；Dock、进程与窗口显示 XXAI |
| 2026-12-26 | 建立独立项目；工作区可见；更新改走自有 GitHub |
