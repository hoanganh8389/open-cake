// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — open-cake trên Universal App Runner của lõi (`createServer`, @bizcity/server), theo open-silk docs/uar/AT-26-OPEN-CAKE-TREN-RUNNER.md §3.
//   Lõi lo: Fastify, log, ngữ cảnh, lỗi, X-Request-Id / traceparent / metrics, xác thực, health / readiness, core.meta.* + Bàn soi, vòng nền, thứ tự đóng.
//   App gắn phần riêng qua `extend` (routes.ts). Route action vẫn do runtime.ts của cake gắn; chuyển sang mountActions của lõi là bước sau (AT-26 §4.4).
import { createServer, type AppLoop, type ServerHandle } from '@bizcity/server';
import { registerCakeAuthz } from './auth/authz.js';
import { cakeLoops } from './loops.js';
import { CAKE_MIGRATIONS_DIR } from './migrate.js';
import { cakeLoggerOptions } from './observability.js';
import { APP_ID, mountCakeRoutes, VERSION, type CakeAppOptions } from './routes.js';

export async function createCakeServer(opts: CakeAppOptions & { loops?: readonly AppLoop[] } = {}): Promise<ServerHandle> {
  registerCakeAuthz(); // quyền + vai khai trước khi nhận yêu cầu
  return createServer({
    service: 'open-cake-api', version: VERSION,
    logger: opts.logger === false ? false : cakeLoggerOptions(VERSION), // giữ phần che dữ liệu riêng CAKE_PII
    migrations: [{ name: 'cake', dir: CAKE_MIGRATIONS_DIR }],
    healthInfo: () => ({ app: APP_ID, version: VERSION }),
    events: true, loops: opts.loops ?? cakeLoops(), // chỉ chạy sau start(); test dùng inject không kích vòng nền
    extend: (app) => { mountCakeRoutes(app, opts); },
  });
}
