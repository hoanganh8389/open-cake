// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — đường khởi động CŨ (Fastify tự dựng, ba setInterval), giữ song song để lùi: CAKE_RUNNER=legacy. Xoá tệp này khi bản chạy thật đã ổn trên runner.
// [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 S016-1/5 — API của open-cake trên @bizcity/platform: request-context + phong bì lỗi của nền, health / ready (cổng lược đồ R-SITE-9).
import Fastify, { type FastifyInstance } from 'fastify';
import { authPlugin } from '@bizcity/platform/core/auth';
import { registerErrorHandler } from '@bizcity/platform/core/http';
import { registerRequestContext } from '@bizcity/platform/core/request-context';
import { pendingMigrations } from '@bizcity/platform/db/migrate';
import { initTracing, shutdownTracing } from '@bizcity/platform/core/tracing';
import { pool } from '@bizcity/platform/db/client';
import { registerCakeAuthz } from './auth/authz.js';
import { mountCoreReads } from './core-reads.js';
import { cakeLoops } from './loops.js';
import { MIGRATION_SOURCES } from './migrate.js';
import { cakeLoggerOptions, genReqId, registerObservability } from './observability.js';
import { mountCakeRoutes, VERSION, type CakeAppOptions } from './routes.js';

export async function buildLegacyApp(opts: CakeAppOptions = {}): Promise<FastifyInstance> {
  // [2026-11-25 05:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 R-STD-OBS-1 — logger pino của nền (service/version/commit, che REDACT_PATHS, errFp; LOG_DIR ⇒ tệp theo ngày 30 ngày);
  //   nhận X-Request-Id của bên gọi; một dòng "xong yêu cầu" do observability.ts ghi (tắt log yêu cầu mặc định của Fastify).
  const app = Fastify({ logger: opts.logger === false ? false : cakeLoggerOptions(VERSION), genReqId, disableRequestLogging: true });
  registerRequestContext(app);
  registerObservability(app, VERSION);
  registerErrorHandler(app);
  // [2026-11-24 09:07 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 — mọi /api/v1/* cần phiên (JWT) hoặc khoá API (authPlugin của nền), trừ route khai public; quyền + vai của Cake khai trước khi nhận yêu cầu.
  registerCakeAuthz();
  await app.register(authPlugin);
  app.get('/api/v1/system/health', { config: { public: true } }, async () => ({ ok: true, data: { app: 'open-cake', version: VERSION } }));
  app.get('/api/v1/system/health/ready', { config: { public: true } }, async (_req, reply) => {
    const pending = await pendingMigrations(pool, { sources: MIGRATION_SOURCES });
    if (pending.length) return reply.code(503).send({ ok: false, error: { code: 'NOT_READY', message: 'Còn migration chưa áp — chạy db-migrate.', details: { pending } } });
    return { ok: true, data: { schema: 'ready' } };
  });
  // [2026-11-30 05:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B3 — GET /api/v1/meta/about = action core.meta.about CỦA LÕI (R-UX-13): chân trang web đọc số phiên bản
  //   Open Silk thật đang chạy, không app nào tự ghép chuỗi. Route public ⇒ lõi trả phần công khai { openSilk: { version } }.
  //   Tự đăng ký (không mountActions): Fastify của cake không có bộ kiểm schema zod của lõi; action vẫn chạy bằng runAction của lõi.
  // [2026-11-30 10:36 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 — about + Bàn soi (core.inspect.*) gắn chung qua mountCoreReads; bảng tuyến cho action-client của web
  mountCoreReads(app);
  mountCakeRoutes(app, opts);
  return app;
}

/** Nghe cổng + ba vòng nền bằng setInterval (như trước). Trả hàm dừng. */
export async function startLegacy(listen: { host: string; port: number }): Promise<() => Promise<void>> {
  initTracing();
  const app = await buildLegacyApp();
  const timers = cakeLoops({ lease: false }).map((l) => setInterval(() => { l.run(() => {}).catch((e) => app.log.warn({ err: e }, `${l.name} lỗi`)); }, l.everyMs));
  await app.listen(listen);
  return async () => { timers.forEach(clearInterval); await app.close(); await shutdownTracing(); };
}
