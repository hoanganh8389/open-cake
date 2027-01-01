// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-214: tin của số CHƯA ghi vào Cake bị hoãn (503), ghi số xong gửi lại đúng thân đó thì vào đúng một lần. Không có TEST_DATABASE_URL ⇒ bỏ qua.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';
import { linkConnector } from './connector-key.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('cổng nhận: số chưa ghi ⇒ hoãn, không mất tin', () => {
  let app: FastifyInstance;
  const LINK = { key: '', secret: '' };
  let sign: (secret: string, body: string) => string;
  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    await freshDb(url!, 'ingress_hoan');
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    Object.assign(LINK, await linkConnector('http://127.0.0.1:9'));
    ({ signTouch: sign } = await import('../src/care/ingress.js'));
    app = await (await import('../src/server.js')).buildApp({ logger: false });
  }, 90_000);
  afterAll(async () => { await app?.close(); });

  it('503 khi số chưa ghi; sau khi ghi số, phát lại ⇒ accepted một lần rồi unchanged', async () => {
    const uid = '7350219485123005555';
    const body = JSON.stringify({
      contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000H001', type: 'message.received', occurredAt: new Date().toISOString(), source: 'cell:kiem-thu',
      docKey: `zalo_personal|${uid}|u_1|m_1`, version: 1, channel: 'zalo_personal', channelAccount: { externalAccountId: uid, kind: 'personal' },
      thread: { externalThreadId: 'u_1', kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: '1', displayName: 'Khách', avatarRef: null }, direction: 'inbound',
      content: { type: 'text', text: 'Quét xong nhắn ngay', attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
    });
    const post = () => app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: { 'content-type': 'application/json', authorization: `Bearer ${LINK.key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': sign(LINK.secret, body) } });
    expect((await post()).statusCode).toBe(503);

    const { db } = await import('@bizcity/platform/db/client');
    const { sql } = await import('kysely');
    const { withTenant } = await import('../src/with-tenant.js');
    const { rows: [t] } = await sql<{ id: string }>`SELECT id::text AS id FROM tenants WHERE code = 'hoa-mai'`.execute(db);
    await withTenant(t!.id, async () => db.insertInto('channel_accounts').values({ channel_account_id: '01JDAB0000000000000000ACC1', tenant_id: t!.id, channel: 'zalo_personal', kind: 'personal', external_account_id: uid, label: 'Số mới', status: 'connected' } as never).execute());

    expect((await post()).json().data.status).toBe('accepted');
    expect((await post()).json().data.status).toBe('unchanged');
  });
});
