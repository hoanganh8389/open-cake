// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-1/5/7 — yêu cầu đặt hàng và Kế Toán GIẢ chạy trong tiến trình: đọc tồn (đệm 60 giây) · nháp lấy giá công ty · huỷ · khách công nợ.
// [2027-01-01 02:40 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: các ca của cửa hàng giả (gửi, gửi lại, đối chiếu, sự kiện) gỡ cùng tính năng.
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const listen = (s: Server) => new Promise<string>((ok) => s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${(s.address() as { port: number }).port}`)));

describe.skipIf(!url)('luồng đơn xuyên app (open-cake ⇄ Kế Toán giả)', () => {
  let app: FastifyInstance;
  let token = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let contactId = '', itemId = '';
  let ketoanCalls = 0;
  const ke = { mode: 'ok' as 'ok' | 'down', partners: new Set<string>(), puts: [] as { code: string; body: Record<string, unknown> }[], balanceCalls: 0 };
  let ketoanServer: Server, ketoanUrl = '';

  const call = (method: 'GET' | 'POST', u: string, payload?: object) =>
    app.inject({ method, url: u, payload, headers: { authorization: `Bearer ${token}`, ...(method === 'POST' ? { 'idempotency-key': `od-${Math.random().toString(36).slice(2, 12)}` } : {}) } });

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_OKT_API_KEY = 'kt_thu';
    const dbUrl = await freshDb(url!, 'don_hang');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    sql = (q, p) => admin.query(q, p as unknown[]);
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = (await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' })).json().data.token;

    ketoanServer = createServer(async (req, res) => {
      const u = new URL(req.url!, 'http://x');
      if (u.pathname.startsWith('/api/v1/partners/')) { // [2026-11-26 12:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-2/3 — Kế Toán giả: PUT đối tượng + số dư
        const reply = (st: number, b: object) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
        if (req.headers['x-api-key'] !== 'kt_thu') return reply(401, { ok: false });
        if (ke.mode === 'down') return reply(503, { ok: false, error: { message: 'bảo trì' } });
        const code = decodeURIComponent(u.pathname.split('/')[4]!);
        if (req.method === 'PUT') { let raw = ''; for await (const c of req) raw += c; ke.puts.push({ code, body: JSON.parse(raw) }); ke.partners.add(code); return reply(200, { ok: true, data: { id: 'KT-' + code, code } }); }
        ke.balanceCalls++;
        return ke.partners.has(code)
          ? reply(200, { ok: true, data: { code, name: 'x', asOf: u.searchParams.get('asOf'), accounts: [{ accountCode: '131', accountName: 'Phải thu của khách hàng', balance: 2340000 }, { accountCode: '1388', accountName: 'Phải thu khác', balance: 150000 }] } })
          : reply(404, { ok: false, error: { message: 'không có' } });
      }
      ketoanCalls++;
      const q = new URL(req.url!, 'http://x').searchParams;
      res.writeHead(req.headers['x-api-key'] === 'kt_thu' ? 200 : 401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, meta: { asOf: '2026-11-25T10:31:02Z', tenant: 'hoa-mai' },
        data: (q.get('skus') ?? '').split(',').map((sku) => ({ item: { code: sku }, branchCode: q.get('branchCode'), uom: 'Cái', onHand: 5, pendingOut: 1, held: 0, available: 4 })) }));
    });
    ketoanUrl = await listen(ketoanServer);

    const it = await call('POST', '/api/v1/catalog/items', { sku: '101010001', name: 'Váy hoa Thu Đông — hồng', units: [{ unit: 'Cái', ratio: 1, isDefaultSale: true }], taxCode: '8', price: 390000 });
    itemId = it.json().data.itemId;
    contactId = (await call('GET', '/api/v1/contacts?page=1&pageSize=10')).json().data[0].contact.contactId;
    const tid = (await sql(`SELECT id::text AS id FROM tenants WHERE code = 'hoa-mai'`)).rows[0]!.id;
    await sql(`INSERT INTO contact_identities (identity_id, tenant_id, contact_id, channel, scope, external_id, display_name, confidence, proof, valid_from) VALUES ('ID-PHONE-THU', $1, $2, 'phone', 'global', '0909123456', null, 'proven', '{"kind":"phone"}', now())`, [tid, contactId]);
  }, 90_000);
  afterAll(async () => { await app?.close(); ketoanServer?.close(); for (const k of ['CAKE_DEV_AUTH', 'CAKE_OKT_API_KEY']) delete process.env[k]; });

  it('S010-7 đọc tồn: chưa nối Kế Toán ⇒ none; nối rồi ⇒ số Kế Toán, đệm 60 giây', async () => {
    expect((await call('GET', `/api/v1/stock?itemIds=${itemId}`)).json().data).toMatchObject({ source: 'none', rows: [] });
    await sql(`UPDATE tenant_links SET catalog_source = 'ketoan', okt_base_url = $1, connected_at = now(), branch_code = 'CN01'`, [ketoanUrl]);
    const r = (await call('GET', `/api/v1/stock?itemIds=${itemId}`)).json().data;
    expect(r).toMatchObject({ source: 'ketoan', branchCode: 'CN01', rows: [{ itemId, onHand: 5, pendingOut: 1, held: 0, available: 4 }] });
    const before = ketoanCalls;
    await call('GET', `/api/v1/stock?itemIds=${itemId}`);
    expect(ketoanCalls).toBe(before);
  });

  it('S010-1 nháp lấy giá công ty, chi nhánh theo tenant_links; huỷ nháp; yêu cầu đã huỷ không sửa được; action đơn không đòi Kế Toán', async () => {
    const d = await call('POST', '/api/v1/order-requests', { contactId, lines: [{ itemId, qty: 2 }], shipTo: { name: 'Chị Lan', phone: '0909123456', address: '12 Lê Lợi, Q.1, TP.HCM' }, payment: 'cod', shipping: 'carrier', preferredCarrier: 'GHTK' });
    expect(d.statusCode, d.body).toBe(200);
    const o = d.json().data;
    expect(o).toMatchObject({ status: 'draft', total: 780000, branchCode: 'CN01', legacyClosedAt: null, code: `YC-${o.orderRequestId.slice(-6)}`, customer: { partnerCode: '0909123456', verified: true }, lines: [{ price: 390000, uom: 'Cái', qty: 2 }] });
    const ref = `cake.order_request:${o.orderRequestId}`;
    expect((await sql(`SELECT status, org_unit_code, total::int AS total FROM business_documents WHERE doc_ref = $1`, [ref])).rows[0]).toEqual({ status: 'draft', org_unit_code: 'CN01', total: 780000 });
    expect((await call('POST', `/api/v1/order-requests/${o.orderRequestId}/cancel`, { reason: 'khách đổi ý' })).json().data.status).toBe('cancelled');
    expect((await sql(`SELECT reason FROM document_activities WHERE doc_ref = $1 AND to_status = 'cancelled'`, [ref])).rows).toEqual([{ reason: 'khách đổi ý' }]);
    const again = await call('POST', '/api/v1/order-requests', { orderRequestId: o.orderRequestId, contactId, lines: [{ itemId, qty: 1 }], shipping: 'pickup' });
    expect(again.json().error.details.reason).toBe('CAKE_ORDER_LOCKED');
  });

  it('S020-402 CAKE_KETOAN_REQUIRED chỉ còn ở cake.partner.create', async () => {
    const { ORDER_ACTIONS, PARTNER_ACTIONS } = await import('@open-cake/contracts');
    const who = [...ORDER_ACTIONS, ...PARTNER_ACTIONS].filter((a) => (a as { reasons?: readonly string[] }).reasons?.includes('CAKE_KETOAN_REQUIRED')).map((a) => a.id);
    expect(who).toEqual(['cake.partner.create']);
  });

  it('S020-427 máy chủ từ chối đổi khách của yêu cầu đã có', async () => {
    const other = (await call('GET', '/api/v1/contacts?page=1&pageSize=10')).json().data[1].contact.contactId;
    const o = (await call('POST', '/api/v1/order-requests', { contactId, lines: [{ itemId, qty: 1 }], shipping: 'pickup' })).json().data;
    const res = await call('POST', '/api/v1/order-requests', { orderRequestId: o.orderRequestId, contactId: other, lines: [{ itemId, qty: 1 }], shipping: 'pickup' });
    expect(res.statusCode, res.body).toBe(409);
    expect(res.json().error.details.reason).toBe('CAKE_ORDER_CONTACT_FIXED');
    expect((await sql(`SELECT contact_id FROM order_requests WHERE order_request_id = $1`, [o.orderRequestId])).rows[0]).toEqual({ contact_id: contactId });
  });

  it('S010-2/3 khách công nợ: chưa liên kết ⇒ đề xuất mã; tạo ⇒ PUT Kế Toán + liên kết; số dư theo tài khoản, đệm 5 phút, Đọc lại, Kế Toán sập ⇒ giữ số cũ + lỗi', async () => {
    const url = () => `/api/v1/contacts/${contactId}/partner`;
    const g0 = (await call('GET', url())).json().data;
    expect(g0).toMatchObject({ source: 'ketoan', linked: false, refCode: null, balances: null, error: null, proposed: { code: '0909123456', kind: 'phone', verified: true } });
    const made = await call('POST', url(), {});
    expect(made.statusCode).toBe(200);
    expect(ke.puts).toHaveLength(1);
    expect(ke.puts[0]).toMatchObject({ code: '0909123456', body: { kind: 'customer', phone: '0909123456' } });
    expect(JSON.stringify(ke.puts[0])).not.toContain(contactId); // không gửi contact_id ra ngoài
    expect(made.json().data).toMatchObject({ linked: true, refCode: '0909123456', error: null, balances: { total: 2490000, accounts: [{ accountCode: '131', balance: 2340000 }, { accountCode: '1388', balance: 150000 }] } });
    expect((await sql('SELECT ref_code, ref_id, push_status FROM contact_links WHERE contact_id = $1', [contactId])).rows[0]).toMatchObject({ ref_code: '0909123456', ref_id: 'KT-0909123456', push_status: 'accepted' });
    // gửi lại không tạo trùng (PUT tạo-hoặc-cập-nhật) và vẫn một dòng liên kết
    expect((await call('POST', url(), {})).statusCode).toBe(200);
    expect((await sql('SELECT count(*)::int AS n FROM contact_links WHERE contact_id = $1', [contactId])).rows[0]!.n).toBe(1);
    // đệm 5 phút: đọc lần hai không gọi lại; Đọc lại (refresh=true) thì gọi
    const calls = ke.balanceCalls;
    expect((await call('GET', url())).json().data.balances.total).toBe(2490000);
    expect(ke.balanceCalls).toBe(calls);
    await call('GET', url() + '?refresh=true');
    expect(ke.balanceCalls).toBe(calls + 1);
    // Kế Toán sập: giữ số lần đọc gần nhất + báo lỗi, không ném lỗi
    ke.mode = 'down';
    const stale = (await call('GET', url() + '?refresh=true')).json().data;
    expect(stale.error).toMatch(/Kế Toán/);
    expect(stale.balances.total).toBe(2490000);
    // tạo khi Kế Toán sập ⇒ lỗi rõ (409), liên kết cũ giữ nguyên
    expect((await call('POST', url(), {})).statusCode).toBe(409);
    ke.mode = 'ok';
  }, 30_000);


});
