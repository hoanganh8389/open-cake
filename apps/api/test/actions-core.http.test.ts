// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 12:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — tải tệp NHỊ PHÂN qua lõi Open Silk (bộ chuyển đổi): ép đường lõi trong chính tệp test,
//   byte ⇒ chỗ giữ theo nội dung trước khi vào lõi; bằng chứng không chứa nội dung tệp; gửi lại cùng tệp + cùng khoá ⇒ replayed; bản cất byte luôn được dọn.
// [2026-12-14 10:14 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 / S019-5 — nay phủ cả đường action chung: bí mật không vào băm, khoá vai không bị che khi gửi lặp, module `cake` đã cài và khớp khai báo.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('anh qua loi')]);
const JPG2 = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('anh qua loi khac')]);

describe.skipIf(!url)('action của cake qua lõi', () => {
  let app: FastifyInstance;
  let token = '', dir = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  const up = (data: Buffer, name: string, key: string) =>
    app.inject({ method: 'POST', url: `/api/v1/files?area=chat&name=${encodeURIComponent(name)}`, payload: data, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/octet-stream', 'idempotency-key': key } });

  beforeAll(async () => {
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
  });

  it('gửi lại cùng tệp + cùng khoá ⇒ replayed; cùng khoá + tệp khác ⇒ IDEMPOTENCY_CONFLICT', async () => {
    const a = await up(JPG2, 'lan-1.jpg', 'k-cau-tep-0002');
    expect(a.statusCode, a.body).toBe(200);
    const b = await up(JPG2, 'lan-1.jpg', 'k-cau-tep-0002');
    expect(b.json().meta).toMatchObject({ replayed: true });
    expect(b.json().data.id).toBe(a.json().data.id);
    expect((await up(JPG, 'lan-1.jpg', 'k-cau-tep-0002')).json().error.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  const call = (method: 'POST' | 'PATCH', u: string, payload: object, key: string) =>
    app.inject({ method, url: u, payload, headers: { authorization: `Bearer ${token}`, 'idempotency-key': key } });

  it('gửi lặp lệnh tạo vai ⇒ khoá vai còn nguyên (lõi che mọi trường tên "key" khi lưu phản hồi)', async () => {
    const a = await call('POST', '/api/v1/roles', { label: 'Trưởng ca', baseRole: 'agent' }, 'k-vai-000001');
    expect(a.statusCode, a.body).toBe(200);
    const b = await call('POST', '/api/v1/roles', { label: 'Trưởng ca', baseRole: 'agent' }, 'k-vai-000001');
    expect(b.statusCode, b.body).toBe(200);
    expect(b.json().meta).toMatchObject({ replayed: true });
    expect(b.json().data).toEqual(a.json().data);
  });

  it('khoá API: bí mật chỉ trả một lần, không nằm trong action_requests / audit_logs', async () => {
    const a = await call('POST', '/api/v1/api-keys', { name: 'Kiểm', scopes: ['cake:read'] }, 'k-khoa-000001');
    expect(a.statusCode, a.body).toBe(200);
    const secret = a.json().data.secret as string;
    expect(secret.length).toBeGreaterThan(16);
    const b = await call('POST', '/api/v1/api-keys', { name: 'Kiểm', scopes: ['cake:read'] }, 'k-khoa-000001');
    expect(b.statusCode, b.body).toBe(200);
    expect(b.json().data.secret).not.toBe(secret);
    expect(b.json().data.key).toEqual(a.json().data.key);
    const { rows } = await sql(`SELECT response::text AS t FROM action_requests UNION ALL SELECT coalesce(after_data::text, '') FROM audit_logs`);
    expect(rows.some((r) => String(r.t).includes(secret))).toBe(false);
  });

  it('mật khẩu không vào băm: hai mật khẩu khác nhau cho cùng băm đầu vào, nội dung không nằm trong bằng chứng', async () => {
    const login = (password: string, key: string) => call('POST', '/api/v1/channels/connect/luong-1/fb-login', { action: 'start', identifier: 'shop@example.test', password }, key);
    await login('mat-khau-mot', 'k-fb-000001');
    await login('mat-khau-hai', 'k-fb-000002');
    const { rows } = await sql(`SELECT input_hash, after_data::text AS t FROM audit_logs WHERE action = 'cake.channel.fb-login' ORDER BY id`);
    expect(rows).toHaveLength(2);
    expect(rows[0]!.input_hash).toBe(rows[1]!.input_hash);
    expect(rows.map((r) => r.t).join()).not.toMatch(/mat-khau|shop@example/);
  });

  it('thiếu Idempotency-Key ở lệnh bắt buộc ⇒ 400 nói rõ cần gì', async () => {
    const r = await app.inject({ method: 'POST', url: '/api/v1/roles', payload: { label: 'Không khoá', baseRole: 'agent' }, headers: { authorization: `Bearer ${token}` } });
    expect(r.statusCode).toBe(400);
    expect(r.json().error).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.stringContaining('Idempotency-Key') });
  });

  it('module cake: đã cài ở sổ, khai báo khớp mã, cài lại không đổi gì, không tắt được', async () => {
    const { cakeModule, recordActions } = await import('../src/module.js');
    const { installModules } = await import('@bizcity/server');
    const m = cakeModule();
    expect([...(m.manifest.actions ?? [])].sort()).toEqual(m.actions.map((a) => a.id).sort()); // khai thừa action chưa có mã cũng là sai
    expect(recordActions().map((a) => a.id).sort()).toEqual(['core.record.archive', 'core.record.create', 'core.record.list', 'core.record.update']);
    const { rows: [row] } = await sql(`SELECT version, status FROM module_registry WHERE key = 'cake'`);
    expect(row).toEqual({ version: m.manifest.version, status: 'active' });
    expect(await installModules([m], { by: 'test', policy: 'production' })).toMatchObject({ unchanged: ['cake'], errors: [] });
    expect(m.required).toBe(true);
  });
});
