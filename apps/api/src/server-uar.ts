// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — open-cake trên Universal App Runner của lõi (`createServer`, @bizcity/server), theo open-silk docs/uar/AT-26-OPEN-CAKE-TREN-RUNNER.md §3.
//   Lõi lo: Fastify, log, ngữ cảnh, lỗi, X-Request-Id / traceparent / metrics, xác thực, health / readiness, core.meta.* + Bàn soi, vòng nền, thứ tự đóng.
//   App gắn phần riêng qua `extend` (routes.ts).
// [2026-12-14 10:12 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 / S019-5 — action chạy bằng runAction của lõi, CRM là module `cake`. Route REST của action vẫn do action-routes.ts gắn, không dùng mountActions:
//   hợp đồng của cake có 501 cho action chưa làm, query chữ ép theo schema, thân nhị phân và meta `replayed`; đổi phần đó là đổi API, không phải đổi lõi.
import { createServer, type AppLoop, type ServerHandle } from '@bizcity/server';
import { unknownActionPermissions } from '@bizcity/platform/core/actions';
import { cakeLoops } from './loops.js';
import { APP_MIGRATIONS } from './migrate.js';
import { cakeModule, recordActions } from './module.js';
import { cakeLoggerOptions } from './observability.js';
import { APP_ID, mountCakeRoutes, VERSION, type CakeAppOptions } from './routes.js';

export async function createCakeServer(opts: CakeAppOptions & { loops?: readonly AppLoop[] } = {}): Promise<ServerHandle> {
  const modules = [cakeModule()]; // khai quyền + vai trước khi nhận yêu cầu
  const server = await createServer({
    service: 'open-cake-api', version: VERSION,
    logger: opts.logger === false ? false : cakeLoggerOptions(VERSION), // giữ phần che dữ liệu riêng CAKE_PII
    modules, actions: recordActions(), migrations: APP_MIGRATIONS,
    healthInfo: () => ({ app: APP_ID, version: VERSION }),
    events: true, loops: opts.loops ?? cakeLoops(), // chỉ chạy sau start(); test dùng inject không kích vòng nền
    extend: (app) => { mountCakeRoutes(app, opts); },
  });
  const unknown = unknownActionPermissions();
  if (unknown.length) {
    await server.close();
    throw new Error(`Action khai quyền chưa đăng ký: ${unknown.map((x) => `${x.action} → ${x.permission}`).join(', ')}`);
  }
  return server;
}
