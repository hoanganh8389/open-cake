// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-29 10:28 AM Johnny Chu - Chu Hoàng Anh] OB-L0 / core 0039 — POST /ingress/v1/pos-events dưới RLS ĐÓNG khi thiếu đơn vị (lõi ≥ 0.9.18), trên Postgres thật:
//   API chạy dưới vai ứng dụng (DB_SET_ROLE, không siêu người dùng); CSDL thử thay bizcity_tenant_visible bằng thân hàm của migration 0039 (đóng khi thiếu đơn vị —
//   lõi đang ghim 0.9.7 còn mở). Cổng nhận sự kiện là công khai (trước đăng nhập), đơn vị suy từ `tenant` của sự kiện.
//   Đỏ-trước: pos-events.ts đọc pos_links (FORCE RLS, 0105:71-73) trên db trần TRƯỚC khi gắn đơn vị ⇒ không ra dòng ⇒ sự kiện ký đúng cũng 401.
//   Dữ liệu (seed dev, đơn, nối cửa hàng) dựng dưới hàm của lõi đang ghim; chỉ đường nhận sự kiện chạy dưới thân hàm 0039.
//   Sau sửa: ký đúng ⇒ 200 applied (trạng thái đổi); ký sai ⇒ vẫn 401.
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const SECRET = 'bi-mat-ky-cua-hang-rls-0123456789abcdef';
const KEY = 'opb_khoaCuaHangRls0123456789';
const sign = (body: string, secret = SECRET, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
/** Thân hàm của lõi ≥ 0.9.18 (open-backend packages/platform/db/migrations/0039_platform_dong_khi_thieu_don_vi.sql). */
const FAIL_CLOSED = `CREATE OR REPLACE FUNCTION public.bizcity_tenant_visible(row_tenant bigint) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $function$
  SELECT COALESCE(current_setting('bizcity.tenant_scope', true) = 'all', false)
      OR row_tenant IS NULL
      OR COALESCE(NULLIF(current_setting('bizcity.tenant_id', true), '')::bigint = row_tenant, false)
$function$`;

describe.skipIf(!url)('cổng sự kiện cửa hàng dưới RLS đóng khi thiếu đơn vị', () => {
  let app: FastifyInstance;
  let token = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let orderRequestId = '';
  const call = (method: 'GET' | 'POST', u: string, payload?: object) =>
    app.inject({ method, url: u, payload, headers: { authorization: `Bearer ${token}`, ...(method === 'POST' ? { 'idempotency-key': `rls-${Math.random().toString(36).slice(2, 12)}` } : {}) } });
  const post = (body: object, secret = SECRET) => { const raw = JSON.stringify(body); return app.inject({ method: 'POST', url: '/ingress/v1/pos-events', payload: raw, headers: { 'content-type': 'application/json', 'bizcity-signature': sign(raw, secret) } }); };

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-rls-0123456789abcdef01';
    process.env.CAKE_APP_ROLE = 'cake_app_kiem'; // API chạy dưới vai ứng dụng ⇒ RLS có hiệu lực thật
    process.env.DB_SET_ROLE = 'cake_app_kiem';
    const dbUrl = await freshDb(url!, 'pos_rls');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    sql = (q, p) => admin.query(q, p as unknown[]);
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = (await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' })).json().data.token;

    const item = await call('POST', '/api/v1/catalog/items', { sku: '202020001', name: 'Áo thử RLS', units: [{ unit: 'Cái', ratio: 1, isDefaultSale: true }], taxCode: '8', price: 100000 });
    const contactId = (await call('GET', '/api/v1/contacts?page=1&pageSize=10')).json().data[0].contact.contactId;
    const d = await call('POST', '/api/v1/order-requests', { contactId, lines: [{ itemId: item.json().data.itemId, qty: 1 }], shipping: 'pickup' });
    expect(d.statusCode, d.body).toBe(200);
    orderRequestId = d.json().data.orderRequestId;
    await sql(`UPDATE tenant_links SET catalog_source = 'ketoan', okt_base_url = 'http://127.0.0.1:1', connected_at = now(), branch_code = 'CN01'`); // nối cửa hàng cần Kế Toán (như orders.http.test.ts)
    const set = await call('POST', '/api/v1/pos-link', { baseUrl: 'http://127.0.0.1:1', branchCode: 'CN01', key: KEY, secret: SECRET });
    expect(set.json().data, set.body).toMatchObject({ hasSecret: true });
    // Dữ liệu dựng xong dưới hàm của lõi đang ghim; từ đây CSDL đóng khi thiếu đơn vị như lõi ≥ 0.9.18 (seed-dev chưa chạy được dưới 0039 — ghi riêng trong PR).
    await sql(FAIL_CLOSED);
  }, 120_000);
  afterAll(async () => { await app?.close(); for (const k of ['CAKE_DEV_AUTH', 'CAKE_SECRET_KEY', 'CAKE_APP_ROLE', 'DB_SET_ROLE']) delete process.env[k]; });

  it('tiền đề: vai ứng dụng không thấy pos_links khi thiếu đơn vị (RLS đóng thật)', async () => {
    expect((await sql(`SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'cake_app_kiem'`)).rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
    await sql('BEGIN');
    try {
      await sql(`SET LOCAL ROLE cake_app_kiem`);
      expect((await sql(`SELECT count(*)::int AS n FROM pos_links`)).rows[0]).toEqual({ n: 0 });
      const tid = (await sql(`SELECT id::text AS id FROM tenants WHERE code = 'hoa-mai'`)).rows[0]!.id;
      await sql(`SELECT set_config('bizcity.tenant_id', $1, true)`, [tid]);
      expect((await sql(`SELECT count(*)::int AS n FROM pos_links`)).rows[0]).toEqual({ n: 1 });
    } finally { await sql('ROLLBACK'); }
  });

  it('sự kiện ký đúng ⇒ 200 applied (không phải 401); ký sai ⇒ vẫn 401', async () => {
    const ev = { id: 'evt-rls-0001', type: 'pos.order.confirmed', occurredAt: new Date().toISOString(), tenant: 'hoa-mai', data: { docRef: `cake.order_request:${orderRequestId}`, version: 1 } };
    const bad = await post(ev, 'sai-bi-mat-0123456789abcdef0123456789');
    expect(bad.statusCode).toBe(401);
    const good = await post(ev);
    expect(good.statusCode, good.body).toBe(200);
    expect(good.json().data.status).toBe('applied');
    // Trạng thái đọc bằng kết nối chủ (siêu người dùng). Đọc qua API đã đăng nhập không dùng được ở đây: kiểm phiên của lõi 0.9.7 cũng không chạy dưới thân hàm 0039 (lõi mới thay nó).
    expect((await sql(`SELECT status FROM order_requests WHERE order_request_id = $1`, [orderRequestId])).rows[0]).toEqual({ status: 'confirmed' });
  });
});
