// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-14 09:42 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — open-cake trên Universal App Runner (Postgres thật): nghe cổng, sẵn sàng, vòng nền chạy trong runtime của lõi; đóng thì chờ lượt đang chạy xong.
// [2027-01-01 02:40 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: hai vòng đơn hàng (và ca nhường lượt của chúng) gỡ cùng đường Open POS.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ServerHandle } from '@bizcity/server';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const sleep = (ms: number) => new Promise((ok) => { setTimeout(ok, ms); });
const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await sleep(50); return ok(); };

describe.skipIf(!url)('UAR-05A open-cake trên runner của lõi', () => {
  let server: ServerHandle;
  let base = '';
  let slowDone = false;
  const runs = { retryChannelCommands: 0 };

  beforeAll(async () => {
    await freshDb(url!, 'runner');
    const { cakeLoops } = await import('../src/loops.js');
    const { createCakeServer } = await import('../src/server-uar.js');
    const jobs = { fetchPendingAttachments: async () => 0, retryChannelCommands: async () => { runs.retryChannelCommands++; slowDone = false; await sleep(400); slowDone = true; } };
    const { pool } = await import('@bizcity/platform/db/client');
    expect((await pool.query('SELECT current_database() AS db')).rows[0].db).toMatch(/test/); // không bao giờ chạy vòng nền trên CSDL thật
    server = await createCakeServer({ logger: false, loops: cakeLoops({ jobs }).map((l) => ({ ...l, everyMs: 100 })) });
    await server.start({ host: '127.0.0.1', port: 0 });
    base = `http://127.0.0.1:${(server.app.server.address() as { port: number }).port}`;
  }, 60_000);
  afterAll(async () => { await server?.close(); });

  it('vòng nền thật: đúng tên và chu kỳ', async () => {
    const { cakeLoops } = await import('../src/loops.js');
    expect(cakeLoops().map((l) => [l.name, l.everyMs])).toEqual([['cake.channel-command-retry', 15_000], ['cake.attachment-fetch', 5_000]]);
  });

  it('nghe cổng, sẵn sàng; health giữ app + version; bảng tuyến cho web còn nguyên khuôn', async () => {
    const ready = await fetch(`${base}/api/v1/system/health/ready`);
    expect(ready.status).toBe(200);
    expect((await ready.json() as { data: object }).data).toMatchObject({ app: 'open-cake', checks: { database: 'pass', schema: 'pass' } });
    expect((await (await fetch(`${base}/api/v1/system/health`)).json() as { data: object }).data).toMatchObject({ app: 'open-cake', version: '0.1.0', status: 'up' });
    const routes = (await (await fetch(`${base}/api/v1/system/core-routes`)).json() as { data: object }).data;
    expect(routes).toHaveProperty(['core.meta.about']);
  });

  it('đóng ⇒ chờ lượt đang chạy xong, không chạy thêm', async () => {
    expect(await until(() => runs.retryChannelCommands >= 1 && !slowDone)).toBe(true); // đang giữa một lượt
    await server.close();
    expect(slowDone).toBe(true);
    const n = { ...runs };
    await sleep(300);
    expect(runs).toEqual(n);
    expect(server.status().state).toBe('STOPPED');
  });
});
