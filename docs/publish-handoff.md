# 一键发布交接契约（PublishHandoff）

> 状态：契约字段已定；**主传递目标为 `publisher-desktop`**（2026-12-30 定稿）  
> 需求：[book-mall/doc/product/27-xxai-asset-library-and-publish.md](../book-mall/doc/product/27-xxai-asset-library-and-publish.md)  
> 计划：[book-mall/doc/plans/xxai-publish-integration-rollout.md](../book-mall/doc/plans/xxai-publish-integration-rollout.md)

## 1. 目的

**XXAI**、**画布**、**电商** 与 **一键发布桌面端** 保持独立进程与仓库（XXAI 独立仓，其余在 Monorepo）。各方只组装草稿，**不把发帖逻辑写入制作进程**。发布执行在 `publisher-desktop`（`publisher-sync-core`）。

`publisher-web` 的 `?handoff=` 仅作 **未安装桌面端时的降级**。

## 2. PublishHandoff

```ts
type PublishHandoffAsset = {
  /** Book 资产库条目 */
  libraryItemId?: string;
  sourceType?: string;
  kind: "image" | "video";
  ossUrl: string;
  title?: string;
};

type PublishHandoff = {
  v: 1;
  title?: string;
  content: string;
  assets: PublishHandoffAsset[];
  tags?: string[];
  /** 来源应用，便于审计 */
  source?: "workbench" | "ecom" | "canvas" | "publisher-web" | "import";
};
```

权威实现：

- Monorepo：`shared/publisher-client/publish-handoff.ts`
- XXAI 独立仓：`ai-workbench/lib/publish-handoff.ts`（字段须与上表同步）

## 3. 传递方式

### 3.1 主路径（桌面端）

1. 来源应用编码 `PublishHandoff`。
2. 唤起 `publisher-desktop`：
   - XXAI 优先本机 loopback：`POST /focus` 打开窗口，`POST /from-workbench` 标记这次由工作台打开，`POST /handoff` 投递草稿。从工作台打开的一键发布关闭后回到 XXAI；单独打开则不唤起。若 XXAI 已登录 Book 而桌面端尚未持有客户端凭证，再经 Book `/api/sso/client/bootstrap` 签发 DESKTOP 会话并 `POST /auth`。开发机上未打包 Electron 的 `publisher-desktop://` 可能被其它同 bundle id 的 Electron 抢走，不能作为 XXAI 主路径。
   - 浏览器里的画布 / 电商仍可用自定义协议：`publisher-desktop://publish?handoff={base64url(JSON)}`。未打包启动时须把 `process.execPath` 与应用目录一并登记。
   - 桌面端启动后把端口写入用户目录 `handoff-bridge.json`。
3. 桌面端预填标题、正文、图、视频，用户确认后申请 `jobTicket` 并执行。

未安装桌面端：XXAI 提示下载安装；macOS 可自动下载 Book 安装包并装到用户「应用程序」。不静默改走其它出口。

### 3.2 降级（网页 + 扩展）

`{PUBLISHER_WEB_ORIGIN}/publish?handoff={base64url(JSON)}`

仅当用户明确选择网页发布，或未装桌面端且产品提供降级入口时使用。扩展从 **publisher-web origin** 收 `postMessage`。

### 3.3 素材 URL

正式发布前，`ossUrl` 须为发布台可 `fetch` 的 **https OSS**（或 Book 暂存后的 OSS）。本机 XXAI `GENERAL_API` 文件 URL 只允许同机调试，发布前走 `POST /api/sso/tools/publisher/stage-media`。

## 4. 内容来源

| 来源 | `source` | 说明 |
|------|----------|------|
| XXAI 成片 / 资产库 | `workbench` | 入库后的 OSS 或暂存后的 URL |
| 画布作品 | `canvas` | 画布 OSS |
| 电商素材 | `ecom` | 电商 OSS |
| 外部导入 | `import` | 先上传 Book OSS |
| 发布门户自建 | `publisher-web` | 降级网页 |

## 5. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-12-30 | 初版：网页 `/publish?handoff=` |
| 2026-12-30 | 定稿：主路径改为 `publisher-desktop` 协议/loopback；网页为降级 |
| 2026-12-30 | XXAI 打开桌面端改为 loopback `/focus` 与本机启动，避免自定义协议被其它 Electron 抢走 |
