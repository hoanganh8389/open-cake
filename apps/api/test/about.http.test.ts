// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 05:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B3 — GET /api/v1/meta/about chạy action core.meta.about của lõi Open Silk:
//   chưa đăng nhập ⇒ chỉ số phiên bản lõi (không lộ app / commit); đã đăng nhập ⇒ thêm app; số phiên bản = gói @bizcity/platform đang chạy thật.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';
import { devToken } from './http-client.js';

const url = process.env.TEST_DATABASE_URL;
// gói chỉ mở "./*" ⇒ đi từ dist/core/about.js lên package.json của chính gói lõi đang dùng
const coreDir = path.resolve(path.dirname(createRequire(import.meta.url).resolve('@bizcity/platform/core/about')), '..', '..');
const coreVersion = (JSON.parse(readFileSync(path.join(coreDir, 'package.json'), 'utf8')) as { version: string }).version;

describe.skipIf(!url)('chân trang: phiên bản Open Silk từ lõi', () => {
  let app: FastifyInstance;
  let token = '';

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    await freshDb(url!, 've_ban');
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = await devToken(app);
  }, 60_000);
  afterAll(async () => { await app?.close(); });

  it('chưa đăng nhập ⇒ chỉ { openSilk: { version } } đúng gói lõi đang chạy', async () => {
    const r = await app.inject({ method: 'GET', url: '/api/v1/meta/about' });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data).toEqual({ openSilk: { version: coreVersion } });
  });

  // Route public: lõi không xác thực ⇒ có phiên vẫn chỉ phần công khai (lõi 0.7.1; phần đầy đủ cần lõi xác thực tuỳ chọn trên route public — đã báo).
  it('có phiên vẫn trả đúng số phiên bản, không lộ thêm', async () => {
    const r = await app.inject({ method: 'GET', url: '/api/v1/meta/about', headers: { authorization: `Bearer ${token}` } });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.openSilk).toEqual({ version: coreVersion });
  });
});
