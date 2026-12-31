// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:32 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: migration 0117 trên dữ liệu của đường Open POS ở mọi trạng thái cũ, rồi đọc lại qua API:
//   chi nhánh đang hiệu lực không đổi · yêu cầu đã gửi được đóng, giữ pos_ref trong lịch sử · nháp giữ nguyên · chạy lại migration không nhân đôi.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { OrderRequest } from '@open-cake/contracts';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const MIGRATION = join(dirname(fileURLToPath(import.meta.url)), '../../../db/migrations/0117_close_pos_orders.sql');
const OLD = ['draft/none', 'pending/queued', 'pending/sent', 'confirmed/sent', 'shipped/sent', 'delivered/sent', 'returned/sent', 'rejected/sent', 'expired/sent', 'cancelled/none'];
const ID = (n: number) => `01CHEC${String(n).padStart(20, '0')}`;

describe.skipIf(!url)('S020-401 đóng yêu cầu của đường Open POS', () => {
  let app: FastifyInstance;
  let token = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let contactId = '';
  const get = async (u: string) => (await app.inject({ method: 'GET', url: u, headers: { authorization: `Bearer ${token}` } }));
  const migrate = () => sql(`BEGIN; ${readFileSync(MIGRATION, 'utf8')} COMMIT`);

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    const dbUrl = await freshDb(url!, 'legacy_orders');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    sql = (q, p) => admin.query(q, p as unknown[]);
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = (await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' })).json().data.token;
    contactId = (await get('/api/v1/contacts?page=1&pageSize=10')).json().data[0].contact.contactId;
    const tid = (await sql(`SELECT id::text AS id FROM tenants WHERE code = 'hoa-mai'`)).rows[0]!.id;
    await sql(`UPDATE tenant_links SET catalog_source = 'ketoan', okt_base_url = 'http://127.0.0.1:1', connected_at = now(), branch_code = 'CN02'`);
    await sql(`INSERT INTO pos_links (tenant_id, base_url, key_sealed, key_prefix, secret_sealed, branch_code, updated_by) VALUES ($1, 'http://shop.test', 'v1:a', 'opb_x', 'v1:b', 'CN01', 'user:1')`, [tid]);
    for (const [n, s] of OLD.entries()) {
      const [status, send] = s.split('/');
      await sql(`INSERT INTO order_requests (tenant_id, order_request_id, contact_id, status, send_state, customer, lines, payment, shipping, total, pos_ref, created_by)
        VALUES ($1, $2, $3, $4, $5, '{"name":"Khách thử","phone":null,"partnerCode":"CAKE-x","verified":false}', '[]', 'cod', 'pickup', 100, $6, 'user:1')`,
        [tid, ID(n), contactId, status, send, send === 'sent' ? `pos.order_request:${n}` : null]);
    }
    await migrate();
    await migrate(); // chạy lại an toàn
  }, 120_000);
  afterAll(async () => { await app?.close(); delete process.env.CAKE_DEV_AUTH; });

  // [2027-01-01 02:43 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: cổng và lệnh của đường cũ không còn.
  it('S020-402 nhận sự kiện cửa hàng, kết nối cửa hàng và gửi đơn đều trả 404', async () => {
    const post = (u: string) => app.inject({ method: 'POST', url: u, payload: {}, headers: { authorization: `Bearer ${token}`, 'idempotency-key': 'gone-0001abcd' } });
    expect((await post('/ingress/v1/pos-events')).statusCode).toBe(404);
    expect((await post('/api/v1/pos-link')).statusCode).toBe(404);
    expect((await post(`/api/v1/order-requests/${ID(1)}/send`)).statusCode).toBe(404);
  });

  it('chi nhánh đang hiệu lực (của kết nối cửa hàng) được chép sang tenant_links, giá trị cũ còn tra được', async () => {
    expect((await sql(`SELECT branch_code, branch_code_before_pos_removal FROM tenant_links`)).rows).toEqual([{ branch_code: 'CN01', branch_code_before_pos_removal: 'CN02' }]);
  });

  it('mọi trạng thái cũ: status không đổi, chỉ nháp còn mở; lịch sử đủ pos_ref, không nhân đôi', async () => {
    const list = (await get(`/api/v1/order-requests?contactId=${contactId}`)).json().data as OrderRequest[];
    expect(list).toHaveLength(OLD.length);
    for (const [n, s] of OLD.entries()) {
      const [status, send] = s.split('/');
      const o = list.find((x) => x.orderRequestId === ID(n))!;
      expect([o.status, o.sendState, !!o.legacyClosedAt], s).toEqual([status, send, status !== 'draft']);
      const closed = o.events.filter((e) => e.type === 'cake.legacy-closed');
      expect(closed, s).toHaveLength(status === 'draft' ? 0 : 1);
      if (send === 'sent') expect(closed[0]!.data.posRef).toBe(`pos.order_request:${n}`);
    }
  });

  it('danh sách cần kiểm với cửa hàng = các yêu cầu đóng khi đang chờ (không cần contactId)', async () => {
    const res = await get('/api/v1/order-requests?legacyPending=true');
    expect(res.statusCode, res.body).toBe(200);
    expect((res.json().data as OrderRequest[]).map((o) => o.orderRequestId).sort()).toEqual([ID(1), ID(2)]);
  });
});
