# [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 S016-6 — ảnh API (và job db-migrate dùng chung ảnh): build contracts + api, chạy node --conditions=cake-dist.
#   @bizcity/platform cài từ GitHub Release v0.2.0 (không cần token). Test tích hợp DB chạy ở CI / máy dev (cần Postgres), không chạy trong build ảnh.
# [2026-11-27 10:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-1 — pnpm (NC-002 Q-OC-6): cài theo pnpm-lock.yaml, build, rồi `pnpm deploy --prod` ra một thư mục tự đủ cho @open-cake/api
#   (phụ thuộc production + gói nội bộ đã build) — ảnh chạy không mang phụ thuộc dev, không cần symlink của workspace.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/care-kernel/package.json packages/care-kernel/
COPY packages/ui-kit/package.json packages/ui-kit/
COPY packages/action-client/package.json packages/action-client/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api
RUN pnpm run api:build
RUN pnpm --filter @open-cake/api deploy --prod /out

FROM node:22-alpine AS runtime
WORKDIR /app
# [2026-11-25 05:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 R-STD-OBS-1 — mã commit vào mọi dòng log (trường commit, R-LOG-5): docker compose build với BIZCITY_GIT_SHA=$(git rev-parse HEAD).
ARG BIZCITY_GIT_SHA=
ENV NODE_ENV=production PORT=8120 CAKE_MIGRATIONS_DIR=/app/db/migrations BIZCITY_GIT_SHA=${BIZCITY_GIT_SHA}
COPY --from=build /out apps/api
COPY db/migrations db/migrations
# [2027-01-01 02:16 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — /link là ổ khoá nối dùng chung: phải thuộc node, không thì job db-migrate không ghi được (cài mới dừng).
RUN mkdir -p /app/logs /app/data /link && chown node:node /app/logs /app/data /link
WORKDIR /app/apps/api
USER node
EXPOSE 8120
LABEL org.opencontainers.image.title="open-cake-api" \
      org.opencontainers.image.source="https://github.com/hoanganh8389/open-cake" \
      org.opencontainers.image.licenses="GPL-2.0-or-later"
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8120/api/v1/system/health || exit 1
CMD ["node", "--conditions=cake-dist", "dist/server.js"]

# [2027-01-01 02:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-540: ảnh sao lưu = mã của ảnh API + pg_dump / pg_restore 16 (cùng bản chính với dịch vụ db; client 17 ghi
#   SET transaction_timeout mà máy chủ 16 không hiểu). Ghim alpine3.22 vì alpine mới hơn không còn gói postgresql16-client. Dựng bằng `target: backup`.
#   /app/data, /backups, /connector phải thuộc node để volume mới tạo ghi được.
FROM node:22-alpine3.22 AS backup
RUN apk add --no-cache postgresql16-client
ARG BIZCITY_GIT_SHA=
ENV NODE_ENV=production CAKE_MIGRATIONS_DIR=/app/db/migrations BIZCITY_GIT_SHA=${BIZCITY_GIT_SHA}
COPY --from=runtime /app /app
RUN mkdir -p /app/logs /app/data /backups /connector && chown node:node /app/logs /app/data /backups /connector
WORKDIR /app/apps/api
USER node
HEALTHCHECK --interval=5m --timeout=30s --start-period=5m CMD node --conditions=cake-dist dist/cli/backup.js status
CMD ["node", "--conditions=cake-dist", "dist/cli/backup.js", "loop"]

# Ảnh mặc định khi không chỉ target vẫn là ảnh API.
FROM runtime
