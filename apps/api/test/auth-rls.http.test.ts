// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-102: đăng nhập (vé WordPress, dev-login) dưới RLS đóng khi thiếu đơn vị. Cổng công khai chưa có đơn vị trong ngữ cảnh ⇒
//   đọc / tạo / cập nhật `users` phải gắn đơn vị của vé. Không có TEST_DATABASE_URL ⇒ bỏ qua.
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { closeRls, freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const SECRET = 'wp-sso-bi-mat-kiem-thu-rls-0123456789abcdef';
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const ticket = (email: string, name: string) => {
  const iat = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ email, name, tenant: 'hoa-mai', iat, exp: iat + 120 }));
  return `${body}.${b64(createHmac('sha256', SECRET).update(body).digest())}`;
};

describe.skipIf(!url)('đăng nhập dưới RLS đóng', () => {
  let app: FastifyInstance;
  let q: (sql: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let end: () => Promise<void>;
  const sso = (email: string, name: string) => app.inject({ method: 'POST', url: '/api/v1/auth/wp-sso', payload: { ticket: ticket(email, name) } });

  beforeAll(async () => {
    process.env.WP_SSO_SECRET = SECRET;
    process.env.CAKE_DEV_AUTH = '1';
    const dbUrl = await freshDb(url!, 'dang_nhap_rls');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    q = (s, v) => admin.query(s, v as unknown[]); end = () => admin.end();
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    expect((await sso('cu@hoamai.vn', 'Người cũ')).statusCode).toBe(200); // người cũ: tạo dưới hàm mở
    await closeRls(dbUrl);
  }, 90_000);
  afterAll(async () => { await app?.close(); await end?.(); delete process.env.CAKE_DEV_AUTH; delete process.env.WP_SSO_SECRET; });

  it('người cũ nhận phiên, không bị tạo trùng; tên cập nhật theo vé', async () => {
    const r = await sso('cu@hoamai.vn', 'Người cũ đổi tên');
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.token).toEqual(expect.any(String));
    expect((await q(`SELECT full_name, last_login_at IS NOT NULL AS seen FROM users WHERE email = 'cu@hoamai.vn'`)).rows).toEqual([{ full_name: 'Người cũ đổi tên', seen: true }]);
  });

  it('người mới được tạo đúng đơn vị và nhận phiên; dev-login cũng vậy', async () => {
    const r = await sso('moi@hoamai.vn', 'Người mới');
    expect(r.statusCode, r.body).toBe(200);
    expect((await q(`SELECT u.role, t.code FROM users u JOIN tenants t ON t.id = u.tenant_id WHERE u.email = 'moi@hoamai.vn'`)).rows).toEqual([{ role: 'viewer', code: 'hoa-mai' }]);
    const d = await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' });
    expect(d.statusCode, d.body).toBe(200);
  });
});
