// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314 / S020-315 trên Postgres thật, dưới vai ứng dụng:
//   giao cho người đã ngưng / không thấy kênh ⇒ từ chối, không thêm dòng sổ · người gửi sau nhận CAKE_REPLY_COLLISION (cả tin chủ gõ trên điện thoại) · còn biến ⇒ không gửi · ai đang soạn.
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';
import { linkConnector } from './connector-key.js';

const url = process.env.TEST_DATABASE_URL;
const SECRET = 'wp-sso-bi-mat-kiem-thu-0123456789abcdef';
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const ticket = (o: Record<string, unknown>) => { const body = b64(JSON.stringify(o)); return `${body}.${b64(createHmac('sha256', SECRET).update(body).digest())}`; };
const now = () => Math.floor(Date.now() / 1000);

describe.skipIf(!url)('làm chung một hộp thư: giao hội thoại, chống trả lời trùng, ai đang soạn', () => {
  let app: FastifyInstance;
  let q: (sql: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let connServer: Server;
  let owner = '', agent = '', agentId = '', otherId = '', convId = '', zalo = '';
  const req = (method: 'GET' | 'PUT' | 'POST', u: string, token: string, payload?: object) =>
    app.inject({ method, url: u, payload, headers: { authorization: `Bearer ${token}`, ...(method === 'GET' ? {} : { 'idempotency-key': `doi-${Math.random().toString(36).slice(2, 12)}` }) } });
  const send = (token: string, text: string, seenMessageId?: string) => req('POST', '/api/v1/messages', token, { conversationId: convId, text, ...(seenMessageId ? { seenMessageId } : {}) });
  const assign = (userId: string | null, token = owner) => req('POST', `/api/v1/conversations/${convId}/assign`, token, { userId });
  const count = async (t: string) => Number((await q(`SELECT count(*)::int n FROM ${t}`)).rows[0]!.n);
  const lastId = async () => {
    const list = (await req('GET', `/api/v1/conversations/${convId}/messages?limit=50`, owner)).json().data as { messageId: string }[];
    return list.at(-1)!.messageId;
  };
  const login = async (email: string) =>
    (await app.inject({ method: 'POST', url: '/api/v1/auth/wp-sso', payload: { ticket: ticket({ email, tenant: 'hoa-mai', iat: now(), exp: now() + 120 }) } })).json().data.token as string;

  beforeAll(async () => {
    process.env.WP_SSO_SECRET = SECRET;
    process.env.CAKE_APP_ROLE = 'cake_app_kiem';
    process.env.DB_SET_ROLE = 'cake_app_kiem';
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    process.env.CAKE_PUBLIC_URL = 'https://abc.opencake.net';
    const dbUrl = await freshDb(url!, 'lam_chung');
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    q = (s, v) => admin.query(s, v as unknown[]);
    connServer = createServer((r, res) => { r.resume(); r.on('end', () => { res.writeHead(202, { 'content-type': 'application/json' }); res.end('{"ok":true}'); }); });
    await linkConnector(await new Promise<string>((ok) => connServer.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${(connServer.address() as { port: number }).port}`))));
    owner = (await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' })).json().data.token;
    await login('cham-soc@hoamai.vn');
    await q(`UPDATE users SET role = 'agent' WHERE email = 'cham-soc@hoamai.vn'`);
    agent = await login('cham-soc@hoamai.vn');
    agentId = String((await q(`SELECT id FROM users WHERE email = 'cham-soc@hoamai.vn'`)).rows[0]!.id);
    await login('ngoai-kenh@hoamai.vn');
    await q(`UPDATE users SET role = 'agent' WHERE email = 'ngoai-kenh@hoamai.vn'`);
    otherId = String((await q(`SELECT id FROM users WHERE email = 'ngoai-kenh@hoamai.vn'`)).rows[0]!.id);
    const r = (await q(`SELECT c.conversation_id, a.channel_account_id FROM conversations c JOIN channel_accounts a USING (channel_account_id)
      WHERE a.channel = 'zalo_personal' AND c.kind = 'dm' ORDER BY c.conversation_id LIMIT 1`)).rows[0]!;
    convId = String(r.conversation_id); zalo = String(r.channel_account_id);
  }, 90_000);
  afterAll(async () => { await app?.close(); connServer?.close(); delete process.env.CAKE_DEV_AUTH; delete process.env.CAKE_PUBLIC_URL; });

  it('nhân viên giao cho người không thấy kênh ⇒ CAKE_ASSIGNEE_NO_ACCESS, không thêm dòng sổ; chủ thì giao được', async () => {
    expect((await req('PUT', `/api/v1/channels/${zalo}/members`, owner, { userIds: [agentId] })).statusCode).toBe(200);
    const before = await count('touch_ledger');
    expect((await assign(otherId, agent)).json()).toMatchObject({ error: { details: { reason: 'CAKE_ASSIGNEE_NO_ACCESS' } } });
    expect(await count('touch_ledger')).toBe(before);
    expect((await assign('987654321')).statusCode).toBe(400);
    expect((await assign(otherId)).statusCode).toBe(200);
    expect((await assign(null)).statusCode).toBe(200);
  });

  it('người đã ngưng ⇒ CAKE_ASSIGNEE_INACTIVE, không thêm dòng sổ; đang làm và thấy kênh ⇒ giao được, có trong danh sách', async () => {
    expect((await req('PUT', `/api/v1/channels/${zalo}/members`, owner, { userIds: [agentId] })).statusCode).toBe(200);
    await q('UPDATE users SET is_active = false WHERE id = $1', [agentId]);
    const before = await count('touch_ledger');
    expect((await assign(agentId)).json()).toMatchObject({ error: { details: { reason: 'CAKE_ASSIGNEE_INACTIVE' } } });
    expect(await count('touch_ledger')).toBe(before);
    await q('UPDATE users SET is_active = true WHERE id = $1', [agentId]);
    agent = await login('cham-soc@hoamai.vn'); // ngưng rồi mở lại ⇒ phiên cũ hết hiệu lực
    const list = (await req('GET', `/api/v1/conversations/${convId}/assignees`, owner)).json().data as { userId: string; me: boolean }[];
    expect(list.find((x) => x.userId === agentId)).toMatchObject({ me: false });
    expect((await assign(agentId)).statusCode).toBe(200);
    expect((await assign(null)).statusCode).toBe(200);
  });

  it('hai người cùng xem một tin: người gửi sau nhận CAKE_REPLY_COLLISION và không có tin nào được ghi', async () => {
    const seen = await lastId();
    expect((await send(agent, 'Dạ em chào chị', seen)).statusCode).toBe(200);
    const before = [await count('messages'), await count('touch_ledger')];
    const r = await send(owner, 'Chị ơi em đây', seen);
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ error: { details: { reason: 'CAKE_REPLY_COLLISION' } } });
    expect([await count('messages'), await count('touch_ledger')]).toEqual(before);
    // đã xem tin mới nhất thì gửi được
    expect((await send(owner, 'Chị ơi em đây', await lastId())).statusCode).toBe(200);
  });

  it('tin gõ trên điện thoại (không có người gửi trong Cake) cũng chặn', async () => {
    const seen = await lastId();
    const m = (await send(owner, 'Chủ gõ trên máy', seen)).json().data;
    await q('UPDATE messages SET sent_by = NULL WHERE message_id = $1', [m.messageId]);
    expect((await send(owner, 'Trả lời tiếp', seen)).json()).toMatchObject({ error: { details: { reason: 'CAKE_REPLY_COLLISION' } } });
  });

  it('chữ còn biến chưa điền ⇒ CAKE_TEMPLATE_MISSING, không ghi tin', async () => {
    const before = await count('messages');
    expect((await send(owner, 'Đơn {so_don} ạ')).json()).toMatchObject({ error: { details: { reason: 'CAKE_TEMPLATE_MISSING' } } });
    expect(await count('messages')).toBe(before);
  });

  it('ai đang soạn: người khác thấy, mình không thấy mình; dừng soạn thì mất', async () => {
    const presence = async (token: string, typing: boolean) => (await req('GET', `/api/v1/conversations/${convId}/presence?typing=${typing}`, token)).json().data as { userId: string }[];
    expect(await presence(agent, true)).toEqual([]);
    expect((await presence(owner, false)).map((p) => p.userId)).toEqual([agentId]);
    await presence(agent, false);
    expect(await presence(owner, false)).toEqual([]);
  });
});
