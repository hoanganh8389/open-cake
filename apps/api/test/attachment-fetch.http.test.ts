// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:58 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-202/203: tệp của tin đến được ghi, tải về kho, URL nguồn không ra khỏi máy chủ; nguồn nội bộ bị chặn.
import { createServer, type Server } from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { ActionClient } from '@open-cake/action-client';
import { freshDb } from './fresh-db.js';
import { linkConnector } from './connector-key.js';
import { clientFor, devToken } from './http-client.js';
import { fetchRemoteFile, isInternalAddress } from '../src/storage/remote-fetch.js';
import { sniffInbound } from '../src/storage/inbound-sniff.js';

const url = process.env.TEST_DATABASE_URL;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

describe('tải tệp từ nguồn không tin được', () => {
  const opts = { maxBytes: 100, timeoutMs: 2000 };
  it('chặn http, địa chỉ nội bộ, tên phân giải ra nội bộ', async () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1']) expect(isInternalAddress(ip)).toBe(true);
    expect(isInternalAddress('93.184.216.34')).toBe(false);
    for (const u of ['http://example.com/a', 'https://127.0.0.1/a', 'https://[::1]/a', 'https://localhost/a', 'file:///etc/passwd']) await expect(fetchRemoteFile(u, opts)).rejects.toMatchObject({ permanent: true });
  });
  it('nhận video / âm thanh / GIF ở đường nhận; tệp chạy được vẫn bị chặn', () => {
    expect(sniffInbound(Buffer.from('\x00\x00\x00\x20ftypisom0000', 'latin1'), 'a')).toMatchObject({ contentType: 'video/mp4' });
    expect(sniffInbound(Buffer.from('#!AMR\n123', 'latin1'), 'a')).toMatchObject({ contentType: 'audio/amr' });
    expect(() => sniffInbound(Buffer.from('MZ\x90\x00', 'latin1'), 'a.mp4')).toThrow();
  });
});

describe.skipIf(!url)('tệp của tin đến trên Postgres', () => {
  let tenantId = '';
  const SSO = 'wp-sso-bi-mat-kiem-thu-0123456789abcdef';
  let app: FastifyInstance;
  let c: ActionClient;
  let cdn: Server;
  let origin = '';
  const LINK = { key: '', secret: '' };
  const seen: (string | undefined)[] = [];
  let sign: (secret: string, body: string) => string;
  let run: () => Promise<number>;

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.WP_SSO_SECRET = SSO;
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), 'cake-att-'));
    cdn = createServer((req, res) => {
      seen.push(req.headers.authorization);
      if (req.url === '/a.png') { res.end(PNG); return; }
      res.statusCode = 404; res.end();
    });
    await new Promise<void>((r) => cdn.listen(0, '127.0.0.1', r));
    origin = `http://127.0.0.1:${(cdn.address() as AddressInfo).port}`;
    await freshDb(url!, 'attach');
    tenantId = await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    Object.assign(LINK, await linkConnector(origin));
    ({ signTouch: sign } = await import('../src/care/ingress.js'));
    ({ fetchPendingAttachments: run } = await import('../src/care/attachment-fetch.js'));
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    c = await clientFor(app, await devToken(app));
  }, 600_000);
  afterAll(async () => { await app?.close(); cdn?.close(); });

  it('ảnh tải về kho; tệp hỏng báo failed; URL nguồn không bao giờ ra ngoài', async () => {
    const body = JSON.stringify({
      contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000A001', type: 'message.received', occurredAt: new Date().toISOString(), source: 'cell:kiem-thu',
      docKey: 'zalo_personal|7350219485123001001|u_555|m_1', version: 1, channel: 'zalo_personal', channelAccount: { externalAccountId: '7350219485123001001', kind: 'personal' },
      thread: { externalThreadId: 'u_555', kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: '555', displayName: 'Khách Gửi Ảnh', avatarRef: null }, direction: 'inbound',
      content: { type: 'image', text: null, attachments: [{ type: 'image', ref: `${origin}/a.png`, ttlSeconds: 60 }, { type: 'file', ref: `${origin}/mat.pdf` }] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
    });
    const r = await app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: { 'content-type': 'application/json', authorization: `Bearer ${LINK.key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': sign(LINK.secret, body) } });
    expect(r.statusCode).toBe(200);
    const { conversationList, messageList } = await import('@open-cake/contracts');
    const conv = (await c.call(conversationList, { filter: 'all', limit: 50 })).data.find((v) => v.title === 'Khách Gửi Ảnh')!;
    const atts = async () => (await c.call(messageList, { conversationId: conv.conversationId, limit: 10 })).data[0]!.attachments;
    expect((await atts()).map((a) => [a.ref, a.state])).toEqual([['', 'pending'], ['', 'pending']]);
    expect(await run()).toBe(2);
    const [img, bad] = await atts();
    expect(img).toMatchObject({ ref: expect.stringMatching(/^file:/), mime: 'image/png', size: PNG.length });
    expect(bad).toMatchObject({ ref: '', state: 'failed' });
    expect(seen.every((h) => h === `Bearer ${LINK.key}`)).toBe(true);
    expect(await run()).toBe(0);

    // [2027-01-01 11:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-204: đường dẫn xem theo phạm vi hội thoại; tải lại; tải lên nhị phân qua HTTP.
    const { fileLinkGet, fileRetry, fileUpload } = await import('@open-cake/contracts');
    const fileId = img!.ref.slice(5);
    const link = (await c.call(fileLinkGet, { fileId })).data;
    expect(link).toMatchObject({ url: expect.stringMatching(/^\/files\/v1\//), contentType: 'image/png' });
    expect((await app.inject({ method: 'GET', url: link.url })).rawPayload.equals(PNG)).toBe(true);

    const b64 = (x: Buffer | string) => Buffer.from(x).toString('base64url');
    const body64 = b64(JSON.stringify({ email: 'cham-soc@hoamai.vn', tenant: 'hoa-mai', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 120 }));
    const sso = () => app.inject({ method: 'POST', url: '/api/v1/auth/wp-sso', payload: { ticket: `${body64}.${b64(createHmac('sha256', SSO).update(body64).digest())}` } });
    await sso();
    const { db } = await import('@bizcity/platform/db/client');
    const { sql } = await import('kysely');
    // [2027-01-01 12:28 PM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: gắn đơn vị khi sửa thẳng CSDL (RLS đóng).
    await (await import('../src/with-tenant.js')).withTenant(tenantId, () => sql`UPDATE users SET role = 'agent' WHERE email = 'cham-soc@hoamai.vn'`.execute(db));
    const login = await sso();
    const agent = await clientFor(app, login.json().data.token as string);
    await expect(agent.call(fileLinkGet, { fileId })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect((await app.inject({ method: 'GET', url: `/api/v1/files/${fileId}`, headers: { authorization: `Bearer ${login.json().data.token}` } })).statusCode).toBe(404);

    const up = (await c.call(fileUpload, { area: 'chat', name: 'gui.png', data: new Uint8Array(Buffer.concat([PNG, Buffer.from('x')])) })).data;
    expect(up).toMatchObject({ contentType: 'image/png', size: PNG.length + 1 });
    expect((await c.call(fileLinkGet, { fileId: up.fileId })).data.name).toBe('gui.png');

    const msgId = (await c.call(messageList, { conversationId: conv.conversationId, limit: 10 })).data[0]!.messageId;
    await c.call(fileRetry, { messageId: msgId, index: 1 });
    expect((await atts())[1]).toMatchObject({ state: 'pending' });
    expect(await run()).toBe(1);
    expect((await atts())[1]).toMatchObject({ state: 'failed' });
  });
});
