// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:40 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-209/210: máy kết nối báo ngắt ⇒ màn thấy trạng thái, gửi bị chặn, có thông báo; khả năng khai quyết định gửi tệp;
//   đăng nhập lại bằng tài khoản khác bị từ chối, tài khoản cũ giữ nguyên.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { ActionClient } from '@open-cake/action-client';
import { freshDb } from './fresh-db.js';
import { linkConnector } from './connector-key.js';
import { clientFor, devToken } from './http-client.js';

const url = process.env.TEST_DATABASE_URL;
const ACC = '7350219485123001001';

describe.skipIf(!url)('trạng thái và khả năng tài khoản kênh', () => {
  let app: FastifyInstance;
  let c: ActionClient;
  let connector: Server;
  let uid = ACC;
  let tenantId = '';
  const LINK = { key: '', secret: '' };
  let sign: (secret: string, body: string) => string;

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    connector = createServer((_req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ accounts: [{ id: 'acc-1', label: 'Số shop', zaloUid: uid, running: true }] })); });
    await new Promise<void>((r) => connector.listen(0, '127.0.0.1', r));
    await freshDb(url!, 'trang_thai');
    tenantId = await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    Object.assign(LINK, await linkConnector(`http://127.0.0.1:${(connector.address() as AddressInfo).port}`));
    ({ signTouch: sign } = await import('../src/care/ingress.js'));
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    c = await clientFor(app, await devToken(app));
  }, 600_000);
  afterAll(async () => { await app?.close(); connector?.close(); });

  const report = async (n: number, status: string, observedAt: string, capabilities?: object) => {
    const body = JSON.stringify({
      contract: 'bizcity_touch@1', eventId: `01JDAB000000000000000ST0${n}`, type: 'account.status', occurredAt: observedAt, source: 'cell:kiem-thu', docKey: `zalo_personal|${ACC}|_|status-${n}`, version: 1,
      channel: 'zalo_personal', channelAccount: { externalAccountId: ACC, kind: 'personal' }, thread: { externalThreadId: '_', kind: 'dm', anchor: null }, sender: null, direction: 'inbound',
      content: { type: 'none', text: null, attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
      account: { status, observedAt, reason: status === 'connected' ? null : 'Phiên hết hạn', ...(capabilities ? { capabilities } : {}) },
    });
    const r = await app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: { 'content-type': 'application/json', authorization: `Bearer ${LINK.key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': sign(LINK.secret, body) } });
    expect(r.statusCode).toBe(200);
  };

  it('ngắt ⇒ thấy ở danh sách kênh, gửi bị chặn, có thông báo; khai khả năng ⇒ đổi theo', async () => {
    const C = await import('@open-cake/contracts');
    const zalo = async () => (await c.call(C.channelList, {})).data.find((a) => a.channel === 'zalo_personal')!;
    expect((await zalo()).capabilities!.operations['message.send']!.limits!.attachments).toEqual([]);
    await report(1, 'auth_required', new Date().toISOString(), { operations: { 'message.send': { limits: { attachments: ['image'] } } } });
    expect(await zalo()).toMatchObject({ status: 'auth_required', statusReason: 'Phiên hết hạn', capabilities: { operations: { 'message.send': { limits: { attachments: ['image'] } } } } });
    await report(2, 'connected', '2020-01-01T00:00:00Z');
    expect((await zalo()).status).toBe('auth_required');
    const id = (await zalo()).channelAccountId;
    const conv = (await c.call(C.conversationList, { channelAccountId: id, filter: 'all', limit: 1 })).data[0]!;
    await expect(c.call(C.messageSend, { conversationId: conv.conversationId, text: 'chào', attachments: [] })).rejects.toMatchObject({ reason: 'CAKE_CHANNEL_NOT_CONNECTED' });
    const { db } = await import('@bizcity/platform/db/client');
    const { sql } = await import('kysely');
    // [2027-01-01 12:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: đọc thẳng CSDL ngoài yêu cầu phải gắn đơn vị, nếu không RLS đóng trả 0 dòng.
    const { withTenant } = await import('../src/with-tenant.js');
    const { rows } = await withTenant(tenantId, () => sql<{ title: string }>`SELECT title FROM notifications WHERE source = 'cake.channel'`.execute(db));
    expect(rows).toHaveLength(1);
  });

  it('đăng nhập lại: đúng tài khoản ⇒ nối lại; tài khoản khác ⇒ từ chối, giữ tài khoản cũ', async () => {
    const C = await import('@open-cake/contracts');
    const done = (await c.call(C.channelConnectFinish, { flowId: 'acc-1' })).data;
    uid = '7350219485123007777';
    await expect(c.call(C.channelConnectFinish, { flowId: 'acc-1' })).rejects.toThrow(/tài khoản khác/);
    const accs = (await c.call(C.channelList, {})).data.filter((a) => a.channel === 'zalo_personal');
    expect(accs.map((a) => [a.channelAccountId, a.externalAccountId, a.status])).toEqual([[done.channelAccountId, ACC, 'connected']]);
  });
});
