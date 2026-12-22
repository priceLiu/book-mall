# Prisma 6.19+ 需要 node:sqlite（Node 22.5+，实验开关见 NODE_OPTIONS）
FROM node:22-bookworm-slim AS node-base
ENV NODE_OPTIONS="--experimental-sqlite"
WORKDIR /app

# Builder 只需 openssl（Prisma）。ffmpeg / 中文字体放到 runtime，
# 让 CloudBase BuildKit 与 next build 并行安装，缩短整段发布耗时。
FROM node-base AS builder-base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# fonts-wqy-microhei：烧录中文字幕；仅装 ffmpeg 时 libass 默认 Arial，中文会变成空心方框
FROM node-base AS runtime-base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates ffmpeg fontconfig fonts-wqy-microhei \
  && fc-cache -f \
  && rm -rf /var/lib/apt/lists/*

# CloudBase 目标目录是 book-mall/，构建上下文进不去仓库根的 shared/。
# package.json 的 file:../shared/* 在镜像里解析为 /shared/*，故把快照拷到该路径。
# 刷新快照（改 shared/ 后、发版前）：
#   node scripts/sync-docker-shared.mjs
#   或：cp -R ../shared/federated-portal-nav ../shared/platform-assistant ../shared/ecom-copy-overlay docker-shared/
FROM builder-base AS with-shared
COPY docker-shared/federated-portal-nav /shared/federated-portal-nav
COPY docker-shared/media-render-subtitle-style /shared/media-render-subtitle-style
COPY docker-shared/platform-assistant /shared/platform-assistant
COPY docker-shared/ecom-copy-overlay /shared/ecom-copy-overlay
COPY docker-shared/generation-user-facing-error /shared/generation-user-facing-error

FROM with-shared AS deps
# install 前再拷 shared 快照：绑定 deps 层缓存，避免部分构建机 with-shared 层未带入 /shared
COPY docker-shared/federated-portal-nav /shared/federated-portal-nav
COPY docker-shared/media-render-subtitle-style /shared/media-render-subtitle-style
COPY docker-shared/platform-assistant /shared/platform-assistant
COPY docker-shared/ecom-copy-overlay /shared/ecom-copy-overlay
COPY docker-shared/generation-user-facing-error /shared/generation-user-facing-error
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# postinstall 会跑 prisma generate；schema 须先于 install 拷入
COPY prisma ./prisma
COPY scripts/docker-sync-platform-assistant.mjs scripts/docker-sync-platform-assistant.mjs
RUN corepack enable && corepack prepare pnpm@11.1.3 --activate \
  && CI=true pnpm install --frozen-lockfile --ignore-scripts \
  && node scripts/docker-sync-platform-assistant.mjs \
  && pnpm exec prisma generate

# 扁平化 Prisma CLI（pnpm symlink → 实体目录），供 runner 拷贝。
# 避免 runner 阶段 `npm install -g prisma` 访问 registry.npmjs.org 在 CloudBase 构建机 ECONNRESET。
FROM deps AS prisma-cli
RUN set -eux; \
  PKG="$(find node_modules/.pnpm -maxdepth 1 -type d -name 'prisma@*' | head -1)/node_modules"; \
  test -d "$PKG/prisma"; \
  mkdir -p /opt/prisma-cli/node_modules; \
  cp -rL "$PKG/prisma" /opt/prisma-cli/node_modules/prisma; \
  cp -rL "$PKG/@prisma" /opt/prisma-cli/node_modules/@prisma

FROM with-shared AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=deps /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY . .
RUN mkdir -p public
ENV NEXT_TELEMETRY_DISABLED=1
# CloudBase 构建机内存偏小：限制 Next 并行 worker，并抬高 Node 堆上限，避免 OOM 导致 create_build_image 无日志失败
ENV NODE_OPTIONS="--experimental-sqlite --max-old-space-size=4096"
ENV NEXT_BUILD_WORKERS=1
# --no-lint：类型检查仍跑；ESLint 放到本地/CI，避免 CloudBase 整段发布卡在约 10 分钟超时
RUN corepack enable && corepack prepare pnpm@11.1.3 --activate \
  && pnpm exec next build --no-lint

FROM runtime-base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN groupadd --gid 1001 nodejs \
  && useradd --uid 1001 --gid nodejs --shell /bin/bash nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/content/ai-legal ./content/ai-legal
# 与 deps 阶段 lockfile 解析版本一致；不经过 npm registry
COPY --from=prisma-cli --chown=nextjs:nodejs /opt/prisma-cli/node_modules/prisma ./node_modules/prisma
COPY --from=prisma-cli --chown=nextjs:nodejs /opt/prisma-cli/node_modules/@prisma ./node_modules/@prisma
COPY --chown=nextjs:nodejs certs/wechat_pay_pub_key.pem ./certs/wechat_pay_pub_key.pem

COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh && chown nextjs:nodejs docker-entrypoint.sh

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

ENTRYPOINT ["./docker-entrypoint.sh"]
