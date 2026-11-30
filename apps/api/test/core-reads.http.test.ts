// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 10:38 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 — action đọc của lõi gắn lên API cake: bảng tuyến cho web, Bàn soi đọc được khi INSPECTOR=dev
//   (vai có devtools:read), không phiên ⇒ 401, about vẫn công khai. Phép kiểm quyền chi tiết do runAction của lõi (đã có test ở lõi).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';
import { devToken } from './http-client.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('action đọc của lõi trên API cake (about + Bàn soi)', () => {
  let app: FastifyInstance;
  let token = '';
  let truoc: string | undefined;

  beforeAll(async () => {
    truoc = process.env.INSPECTOR;
    process.env.INSPECTOR = 'dev'; // trước khi nạp lõi: bộ thu Bàn soi đọc biến lúc nạp
    process.env.CAKE_DEV_AUTH = '1';
    await freshDb(url!, 'loi_doc');
    (await import('@bizcity/platform/core/tracing')).initTracing();
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = await devToken(app);
  }, 90_000);
  afterAll(async () => {
    await app?.close(); await (await import('@bizcity/platform/core/tracing')).disableTracing();
    if (truoc === undefined) delete process.env.INSPECTOR; else process.env.INSPECTOR = truoc;
  });

  it('bảng tuyến có about + core.inspect.* (đọc), không có action ghi đặt cờ lấy mẫu', async () => {
    const r = (await app.inject({ method: 'GET', url: '/api/v1/system/core-routes' })).json().data;
    expect(r['core.meta.about']).toMatchObject({ method: 'GET', path: '/api/v1/meta/about' });
    expect(r['core.inspect.traces']).toMatchObject({ method: 'GET', path: '/api/v1/system/inspect/traces' });
    expect(r['core.inspect.trace'].path).toBe('/api/v1/system/inspect/traces/:traceId');
    expect(r['core.inspect.sample']).toBeUndefined();
  });

  it('Bàn soi: có phiên (devtools:read) ⇒ enabled, thấy lượt vừa chạy + ô Môi trường; không phiên ⇒ 401; about công khai', async () => {
    const h = { authorization: `Bearer ${token}` };
    await app.inject({ method: 'GET', url: '/api/v1/catalog/items', headers: h }); // tạo một lượt cho Bàn soi
    const r = await app.inject({ method: 'GET', url: '/api/v1/system/inspect/traces', headers: h });
    expect(r.statusCode, r.body).toBe(200);
    const d = r.json().data;
    expect(d.enabled).toBe(true);
    expect(d.mode).toBe('dev');
    expect(d.traces.length).toBeGreaterThan(0);
    expect(d.env.openSilk).toMatch(/^\d+\.\d+\.\d+/);
    const one = await app.inject({ method: 'GET', url: `/api/v1/system/inspect/traces/${d.traces[0].traceId}`, headers: h });
    expect(one.statusCode, one.body).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/v1/system/inspect/traces' })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/api/v1/meta/about' })).json().data).toEqual({ openSilk: { version: expect.any(String) } });
  });
});
