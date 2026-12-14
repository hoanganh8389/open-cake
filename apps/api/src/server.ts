// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 S016-1/5 — điểm chạy API của open-cake.
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — chạy trên Universal App Runner của lõi (server-uar.ts). Đường cũ còn để lùi: CAKE_RUNNER=legacy (server-legacy.ts).
import type { FastifyInstance } from 'fastify';
import { installProcessHandlers } from '@bizcity/platform/core/logger';
import type { CakeAppOptions } from './routes.js';

export { VERSION } from './routes.js';

/** 'uar' (mặc định) hoặc 'legacy'. Giá trị khác ⇒ lỗi, không đoán. */
export function runnerMode(env: NodeJS.ProcessEnv = process.env): 'uar' | 'legacy' {
  const v = env.CAKE_RUNNER?.trim() || 'uar';
  if (v !== 'uar' && v !== 'legacy') throw new Error(`CAKE_RUNNER="${v}" không hợp lệ — dùng uar hoặc legacy.`);
  return v;
}

/** Lắp API, không nghe cổng (test gọi `inject`). */
export async function buildApp(opts: CakeAppOptions = {}): Promise<FastifyInstance> {
  if (runnerMode() === 'legacy') return (await import('./server-legacy.js')).buildLegacyApp(opts);
  return (await (await import('./server-uar.js')).createCakeServer(opts)).app;
}

// Chạy trực tiếp: node --conditions=cake-dist dist/server.js
// [2026-11-25 05:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 R-STD-OBS-1 — lỗi không bắt ⇒ ghi fatal rồi thoát (R-LOG-3); dừng ⇒ gửi nốt span.
if (process.argv[1]?.endsWith('server.js')) {
  installProcessHandlers({ service: 'open-cake-api', thuMuc: 'api', dir: process.env.LOG_DIR });
  const listen = { host: '0.0.0.0', port: Number(process.env.PORT ?? 8120) };
  let stop: () => Promise<void>;
  if (runnerMode() === 'legacy') stop = await (await import('./server-legacy.js')).startLegacy(listen);
  else {
    const server = await (await import('./server-uar.js')).createCakeServer();
    stop = () => server.close();
    await server.start(listen);
    server.app.log.info({ state: server.status().state, checks: server.status().checks }, 'open-cake đã chạy trên runner của lõi');
  }
  for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => { void stop().then(() => process.exit(0), () => process.exit(1)); });
}
