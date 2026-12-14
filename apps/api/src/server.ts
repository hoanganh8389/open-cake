// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 S016-1/5 — điểm chạy API của open-cake.
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — chạy trên Universal App Runner của lõi (server-uar.ts).
// [2026-12-14 11:06 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — bỏ đường khởi động cũ (server-legacy.ts, CAKE_RUNNER) theo yêu cầu chủ dự án: chỉ còn một runtime. Cần lùi thì dùng ảnh bản trước.
import type { FastifyInstance } from 'fastify';
import { installProcessHandlers } from '@bizcity/platform/core/logger';
import type { CakeAppOptions } from './routes.js';

export { VERSION } from './routes.js';

/** Lắp API, không nghe cổng (test gọi `inject`). */
export async function buildApp(opts: CakeAppOptions = {}): Promise<FastifyInstance> {
  return (await (await import('./server-uar.js')).createCakeServer(opts)).app;
}

// Chạy trực tiếp: node --conditions=cake-dist dist/server.js
// [2026-11-25 05:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 R-STD-OBS-1 — lỗi không bắt ⇒ ghi fatal rồi thoát (R-LOG-3); dừng ⇒ gửi nốt span.
if (process.argv[1]?.endsWith('server.js')) {
  installProcessHandlers({ service: 'open-cake-api', thuMuc: 'api', dir: process.env.LOG_DIR });
  const server = await (await import('./server-uar.js')).createCakeServer();
  const stop = () => server.close();
  await server.start({ host: '0.0.0.0', port: Number(process.env.PORT ?? 8120) });
  server.app.log.info({ state: server.status().state, checks: server.status().checks }, 'open-cake đã chạy trên runner của lõi');
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => { void stop().then(() => process.exit(0), () => process.exit(1)); });
}
