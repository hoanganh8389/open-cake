// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 12:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — tải tệp NHỊ PHÂN qua lõi Open Silk (bộ chuyển đổi): ép đường lõi trong chính tệp test,
//   byte ⇒ chỗ giữ theo nội dung trước khi vào lõi; bằng chứng không chứa nội dung tệp; gửi lại cùng tệp + cùng khoá ⇒ replayed; bản cất byte luôn được dọn.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('anh qua loi')]);
const JPG2 = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('anh qua loi khac')]);

describe.skipIf(!url)('bộ chuyển đổi: tải tệp nhị phân qua lõi', () => {
  let app: FastifyInstance;
  let token = '', dir = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let truoc: string | undefined;
  const up = (data: Buffer, name: string, key: string) =>
    app.inject({ method: 'POST', url: `/api/v1/files?area=chat&name=${encodeURIComponent(name)}`, payload: data, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/octet-stream', 'idempotency-key': key } });

  beforeAll(async () => {
    truoc = process.env.CAKE_CORE_RUNTIME;
    process.env.CAKE_CORE_RUNTIME = 'cake.message.send'; // nhóm chứa cake.file.upload đi qua lõi
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    dir = mkdtempSync(path.join(tmpdir(), 'cake-core-files-'));
    process.env.DATA_DIR = dir;
    delete process.env.STORAGE_DRIVER;
    const dbUrl = await freshDb(url!, 'cau_tep');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    sql = (q, p) => admin.query(q, p as unknown[]);
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = (await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' })).json().data.token;
  }, 90_000);
  afterAll(async () => {
    await app?.close(); rmSync(dir, { recursive: true, force: true }); delete process.env.DATA_DIR;
    if (truoc === undefined) delete process.env.CAKE_CORE_RUNTIME; else process.env.CAKE_CORE_RUNTIME = truoc;
  });

  it('đi qua lõi thật; bằng chứng chỉ có chỗ giữ, không có nội dung tệp', async () => {
    const r = await up(JPG, 'qua-loi.jpg', 'k-cau-tep-0001');
    expect(r.statusCode, r.body).toBe(200);
    const { rows: [ev] } = await sql(`SELECT action, object_type, after_data::text AS after FROM audit_logs WHERE idempotency_key = 'k-cau-tep-0001'`);
    expect(ev!.action).toBe('cake.file.upload');
    expect(ev!.object_type).toBe('cake.message.send');
    // [2026-11-30 06:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — lệnh ghi đưa lõi chỗ giữ của CẢ đầu vào ⇒ bằng chứng chỉ có băm (không byte, không tên tệp)
    expect(JSON.parse(String(ev!.after))).toEqual({ input: { ref: expect.stringMatching(/^in:sha256:[0-9a-f]{64}$/) } });
    expect(String(ev!.after)).not.toContain('anh qua loi');
    expect(String(ev!.after)).not.toContain('qua-loi.jpg');
    const { inputStashSize } = await import('../src/core-bridge.js');
    expect(inputStashSize()).toBe(0); // bản cất đã dọn
  });

  it('gửi lại cùng tệp + cùng khoá ⇒ replayed; cùng khoá + tệp khác ⇒ IDEMPOTENCY_CONFLICT; lỗi cũng dọn bản cất', async () => {
    const a = await up(JPG2, 'lan-1.jpg', 'k-cau-tep-0002');
    expect(a.statusCode, a.body).toBe(200);
    const b = await up(JPG2, 'lan-1.jpg', 'k-cau-tep-0002');
    expect(b.json().meta).toMatchObject({ replayed: true });
    expect(b.json().data.id).toBe(a.json().data.id);
    expect((await up(JPG, 'lan-1.jpg', 'k-cau-tep-0002')).json().error.code).toBe('IDEMPOTENCY_CONFLICT');
    const { inputStashSize } = await import('../src/core-bridge.js');
    expect(inputStashSize()).toBe(0);
  });
});
