// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:05 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-411/413: đơn bán trên máy chủ thật: trục chứng từ, dấu chạm, sự kiện, gửi lại cùng khoá.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createMockClient } from '@open-cake/action-client';
import { freshDb } from './fresh-db.js';
import { clientFor, devToken } from './http-client.js';
import { salesScenario } from './sales.scenario.js';

const url = process.env.TEST_DATABASE_URL;

describe('đơn bán — bộ giả lập', () => {
  it('S020-419 cùng kịch bản trên bộ giả lập', async () => {
    const mock = createMockClient();
    await salesScenario(mock, mock.store.contacts[1]!.contactId!, mock.store.catalog.items[0]!.itemId);
  });
});

describe.skipIf(!url)('đơn bán — máy chủ', () => {
  let app: FastifyInstance;
  let token = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let contactId = '', itemId = '';
  const call = (method: 'GET' | 'POST', u: string, payload?: object, key = `sa-${Math.random().toString(36).slice(2, 12)}`) =>
    app.inject({ method, url: u, payload, headers: { authorization: `Bearer ${token}`, ...(method === 'POST' ? { 'idempotency-key': key } : {}) } });

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    const dbUrl = await freshDb(url!, 'don_ban');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    sql = (q, p) => admin.query(q, p as unknown[]);
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = await devToken(app);
    const made = await call('POST', '/api/v1/catalog/items', { sku: '101010001', name: 'Váy hoa Thu Đông — hồng', units: [{ unit: 'Cái', ratio: 1, isDefaultSale: true }], taxCode: '8', price: 390000 });
    itemId = made.json().data.itemId;
    contactId = (await call('GET', '/api/v1/contacts?page=1&pageSize=10')).json().data[0].contact.contactId;
  }, 120_000);
  afterAll(async () => { await app?.close(); delete process.env.CAKE_DEV_AUTH; });

  it('S020-413…419 cùng kịch bản trên máy chủ', async () => {
    const { first } = await salesScenario(await clientFor(app, token), contactId, itemId);
    const ref = `cake.order:${first}`;
    const head = (await sql(`SELECT status, doc_no FROM business_documents WHERE doc_ref = $1`, [ref])).rows[0]!;
    expect(head.doc_no).toMatch(/^DH-/);
    const links = (await sql(`SELECT DISTINCT role FROM document_links WHERE to_ref = $1 ORDER BY role`, [ref])).rows.map((r) => r.role);
    expect(links).toEqual(['reverses', 'settles']);
    const verbs = (await sql(`SELECT count(*)::int AS n FROM touch_events WHERE source = 'system:don-hang' AND doc_key LIKE $1 || '%'`, [ref])).rows[0]!.n;
    expect(verbs).toBeGreaterThan(3);
  }, 120_000);

  it('S020-414 gửi lại cùng khoá ⇒ một phiếu thu, một đơn; khách ghép vẫn thấy đơn', async () => {
    const body = { contactId, lines: [{ itemId, qty: 1 }], fulfilment: 'pickup', channelCode: 'STORE' };
    const a = await call('POST', '/api/v1/orders', body, 'same-order-key');
    const b = await call('POST', '/api/v1/orders', body, 'same-order-key');
    expect(b.json().data.orderId).toBe(a.json().data.orderId);
    const id = a.json().data.orderId as string;
    await call('POST', `/api/v1/orders/${id}/confirm`, {});
    const pay = { orderId: id, amount: 100000, method: 'TM' };
    await call('POST', '/api/v1/receipts', pay, 'same-pay-key');
    const again = await call('POST', '/api/v1/receipts', pay, 'same-pay-key');
    expect(again.json().data.paid).toBe(100000);
    expect((await sql(`SELECT count(*)::int AS n FROM sales_receipts WHERE order_id = $1`, [id])).rows[0]!.n).toBe(1);
    const other = (await call('GET', '/api/v1/contacts?page=1&pageSize=10')).json().data[1].contact.contactId;
    await sql(`UPDATE contacts SET merged_into = $1, status = 'merged' WHERE contact_id = $2`, [other, contactId]);
    const list = (await call('GET', `/api/v1/orders?contactId=${other}`)).json().data as { orderId: string }[];
    expect(list.map((o) => o.orderId)).toContain(id);
  });
});
