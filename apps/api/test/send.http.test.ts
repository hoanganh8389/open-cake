// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3/S006-6 — tin ra kênh trên Postgres thật với máy kết nối GIẢ trong tiến trình:
//   gửi ⇒ lệnh bizcity_channel_command@1 đúng khuôn, ký, Idempotency-Key = khoá lệnh · delivery.updated (commandKey) qua cổng nhận ⇒ "đã gửi", không thêm dòng sổ ·
//   máy kết nối sập ⇒ queued, gửi lại CÙNG khoá · máy kết nối từ chối ⇒ "lỗi" · quá 10 phút ⇒ "chưa rõ đã gửi", không tự gửi khoá mới · chưa kết nối / chưa có máy kết nối ⇒ chặn · gửi thử ⇒ tested_at.
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';
import { linkConnector } from './connector-key.js';

const url = process.env.TEST_DATABASE_URL;
const LINK = { key: '', secret: '' }; // khoá nối + bí mật của máy kết nối, cấp ở beforeAll
const listen = (s: Server) => new Promise<string>((ok) => s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${(s.address() as { port: number }).port}`)));

describe.skipIf(!url)('tin ra kênh qua máy kết nối (open-cake ⇄ máy kết nối giả)', () => {
  let app: FastifyInstance;
  let token = '';
  let sql: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let retry: () => Promise<number>;
  let sign: (secret: string, body: string) => string;
  let parseCmd: (v: unknown) => unknown;
  const conn = { mode: 'ok' as 'ok' | 'down' | 'reject', got: [] as { body: Record<string, unknown>; key: string; auth: string; sigOk: boolean; path: string }[] };
  let connServer: Server;
  let conv = { id: '', thread: '', account: '', accountId: '' };
  let dataDir = '';

  const call = (method: 'GET' | 'POST', u: string, payload?: object) =>
    app.inject({ method, url: u, payload, headers: { authorization: `Bearer ${token}`, ...(method === 'POST' ? { 'idempotency-key': `s-${Math.random().toString(36).slice(2, 12)}` } : {}) } });
  const send = (text: string) => call('POST', '/api/v1/messages', { conversationId: conv.id, text });
  const msg = async (id: string) => (await sql('SELECT delivery, external_message_id, sent_by FROM messages WHERE message_id = $1', [id])).rows[0]!;
  const cmd = async (messageId: string) => (await sql('SELECT command_key, state, attempts FROM channel_commands WHERE message_id = $1', [messageId])).rows[0]!;

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_CONNECTOR_ATTACHMENTS = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    process.env.CAKE_PUBLIC_URL = 'https://abc.opencake.net';
    dataDir = mkdtempSync(path.join(tmpdir(), 'cake-send-files-'));
    process.env.DATA_DIR = dataDir;
    delete process.env.STORAGE_DRIVER;
    const dbUrl = await freshDb(url!, 'gui_tin');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    sql = (q, p) => admin.query(q, p as unknown[]);
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    ({ signTouch: sign } = await import('../src/care/ingress.js'));
    ({ retryChannelCommands: retry } = await import('../src/care/send.js'));
    const { ChannelCommandSchema } = await import('@open-cake/contracts');
    parseCmd = (v) => ChannelCommandSchema.parse(v);
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    token = (await app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' })).json().data.token;

    connServer = createServer(async (req, res) => {
      let raw = ''; for await (const c of req) raw += c;
      const out = (s: number, b: object) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
      if (conn.mode === 'down') return out(503, { ok: false, error: { code: 'NOT_READY', message: 'đang bảo trì' } });
      const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(String(req.headers['x-bizcity-signature'] ?? ''));
      conn.got.push({ body: JSON.parse(raw), key: String(req.headers['idempotency-key']), auth: String(req.headers.authorization), path: req.url!,
        sigOk: !!m && createHmac('sha256', LINK.secret).update(`${m[1]}.${raw}`).digest('hex') === m[2] });
      if (conn.mode === 'reject') return out(422, { ok: false, error: { code: 'CELL_ACCOUNT_GONE', message: 'Cell không còn tài khoản này' } });
      return out(202, { ok: true, data: { accepted: true } });
    });
    Object.assign(LINK, await linkConnector(await listen(connServer)));

    const r = (await sql(`SELECT c.conversation_id, c.external_thread_id, a.external_account_id, a.channel_account_id FROM conversations c JOIN channel_accounts a USING (channel_account_id)
      WHERE a.channel = 'zalo_personal' AND c.kind = 'dm' ORDER BY c.conversation_id LIMIT 1`)).rows[0]!;
    conv = { id: String(r.conversation_id), thread: String(r.external_thread_id), account: String(r.external_account_id), accountId: String(r.channel_account_id) };
  }, 90_000);
  afterAll(async () => { await app?.close(); connServer?.close(); rmSync(dataDir, { recursive: true, force: true }); delete process.env.CAKE_PUBLIC_URL; delete process.env.DATA_DIR; delete process.env.CAKE_CONNECTOR_ATTACHMENTS; });

  it('gửi ⇒ máy kết nối nhận lệnh đúng khuôn (ký, khoá nối, Idempotency-Key = khoá lệnh); delivery.updated ⇒ "đã gửi" + mã thật, không thêm dòng sổ', async () => {
    conn.mode = 'ok'; conn.got = [];
    const r = await send('Dạ còn size M ạ');
    expect(r.statusCode).toBe(200);
    const m = r.json().data;
    expect(m).toMatchObject({ direction: 'out', text: 'Dạ còn size M ạ', delivery: 'accepted' });
    expect(conn.got).toHaveLength(1);
    const g = conn.got[0]!;
    expect(parseCmd(g.body)).toMatchObject({ operation: 'message.send', channel: 'zalo_personal', target: { externalThreadId: conv.thread }, channelAccount: { cellRef: 'cell:dev-gia-lap' } });
    expect(g).toMatchObject({ path: '/channel/v1/commands', auth: `Bearer ${LINK.key}`, sigOk: true, key: g.body.idempotencyKey });
    expect(await cmd(m.messageId)).toMatchObject({ state: 'accepted', attempts: 1, command_key: g.body.idempotencyKey });
    expect(await msg(m.messageId)).toMatchObject({ external_message_id: g.body.idempotencyKey, sent_by: expect.any(String) });

    const touchesBefore = (await sql('SELECT count(*)::int n FROM touch_ledger')).rows[0]!.n;
    const body = JSON.stringify({
      contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000D001', type: 'delivery.updated', occurredAt: new Date().toISOString(), source: 'cell:kiem-thu',
      docKey: `zalo_personal|${conv.account}|${conv.thread}|m_out_1`, version: 2, channel: 'zalo_personal', channelAccount: { externalAccountId: conv.account, kind: 'personal' },
      thread: { externalThreadId: conv.thread, kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: conv.account, displayName: 'Shop', avatarRef: null }, direction: 'outbound',
      content: { type: 'none', text: null, attachments: [] }, hints: { commandKey: g.body.idempotencyKey }, encryption: { e2ee: false, decryptedOnCell: false },
      delivery: { status: 'delivered', externalMessageId: 'm_out_1' }, history: { backfill: false, cursor: null },
    });
    const ing = await app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: { 'content-type': 'application/json', authorization: `Bearer ${LINK.key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': sign(LINK.secret, body) } });
    expect(ing.statusCode).toBe(200);
    expect(await msg(m.messageId)).toMatchObject({ delivery: 'delivered', external_message_id: 'm_out_1' });
    expect((await sql('SELECT count(*)::int n FROM touch_ledger')).rows[0]!.n).toBe(touchesBefore);
    const list = (await call('GET', `/api/v1/conversations/${conv.id}/messages?limit=50`)).json().data as { messageId: string; delivery: string }[];
    expect(list.find((x) => x.messageId === m.messageId)?.delivery).toBe('delivered');
  });

  it('máy kết nối sập ⇒ queued; gửi lại CÙNG khoá khi nó sống lại ⇒ accepted', async () => {
    conn.mode = 'down'; conn.got = [];
    const m = (await send('Em gửi lại giá ạ')).json().data;
    expect(m.delivery).toBe('accepted');
    const c1 = await cmd(m.messageId);
    expect(c1).toMatchObject({ state: 'queued', attempts: 1 });
    conn.mode = 'ok';
    await sql(`UPDATE channel_commands SET next_at = now() - interval '1 second' WHERE command_key = $1`, [c1.command_key]);
    expect(await retry()).toBeGreaterThanOrEqual(1);
    expect(await cmd(m.messageId)).toMatchObject({ state: 'accepted', attempts: 2 });
    expect(conn.got.map((g) => g.key)).toEqual([c1.command_key]);
  });

  it('máy kết nối từ chối ⇒ tin "lỗi"; quá 10 phút không tới máy kết nối ⇒ "chưa rõ đã gửi", không gửi khoá mới', async () => {
    conn.mode = 'reject';
    const a = (await send('Tin bị từ chối')).json().data;
    expect(await cmd(a.messageId)).toMatchObject({ state: 'rejected' });
    expect((await msg(a.messageId)).delivery).toBe('failed');

    conn.mode = 'down'; conn.got = [];
    const b = (await send('Tin chưa rõ')).json().data;
    const key = (await cmd(b.messageId)).command_key;
    await sql(`UPDATE channel_commands SET created_at = now() - interval '11 minutes', next_at = now() - interval '1 second' WHERE command_key = $1`, [key]);
    await retry();
    expect(await cmd(b.messageId)).toMatchObject({ state: 'given_up' });
    expect((await msg(b.messageId)).delivery).toBe('unknown');
    await retry();
    expect((await sql('SELECT count(*)::int n FROM channel_commands WHERE message_id = $1', [b.messageId])).rows[0]!.n).toBe(1);
  });

  it('chưa có máy kết nối ⇒ NOT_READY, không ghi tin; tài khoản mất kết nối ⇒ CAKE_CHANNEL_NOT_CONNECTED', async () => {
    conn.mode = 'ok';
    const before = (await sql('SELECT count(*)::int n FROM messages')).rows[0]!.n;
    await sql('UPDATE channel_links SET tenant_id = -tenant_id');
    const r = await send('không đi đâu');
    await sql('UPDATE channel_links SET tenant_id = -tenant_id');
    expect(r.statusCode).toBe(503);
    expect((await sql('SELECT count(*)::int n FROM messages')).rows[0]!.n).toBe(before);
    await sql(`UPDATE channel_accounts SET status = 'disconnected' WHERE channel_account_id = $1`, [conv.accountId]);
    const d = await send('mất kết nối');
    await sql(`UPDATE channel_accounts SET status = 'connected' WHERE channel_account_id = $1`, [conv.accountId]);
    expect(d.statusCode).toBe(409);
    expect(d.json().error.details.reason).toBe('CAKE_CHANNEL_NOT_CONNECTED');
  });

  it('gửi thử kết nối ⇒ lệnh account.test tới máy kết nối, ghi tested_at; không nhận ⇒ báo lỗi', async () => {
    conn.mode = 'ok'; conn.got = [];
    const r = await call('POST', `/api/v1/channels/${conv.accountId}/test`, {});
    expect(r.statusCode).toBe(200);
    // [2026-11-26 11:08 PM Johnny Chu - Chu Hoàng Anh] S006-6 — bằng chứng thật: ở test đầu tin của lệnh Cake đã được Cell báo delivered, và tài khoản có tin khách vào ⇒ hai chiều
    expect(r.json().data).toMatchObject({ testedAt: expect.any(String), twoWay: true });
    expect(parseCmd(conn.got[0]!.body)).toMatchObject({ operation: 'account.test', content: { type: 'none' } });
    expect((await sql('SELECT tested_at FROM channel_accounts WHERE channel_account_id = $1', [conv.accountId])).rows[0]!.tested_at).not.toBeNull();
    conn.mode = 'down';
    expect((await call('POST', `/api/v1/channels/${conv.accountId}/test`, {})).json().error.details.reason).toBe('CAKE_CHANNEL_NOT_CONNECTED');
  });

  it('hai chiều CHỈ khi đủ bằng chứng: chỉ có chiều vào ⇒ false; tin chủ gõ trên điện thoại (không qua lệnh Cake) không tính', async () => {
    conn.mode = 'ok';
    // một tài khoản Zalo thứ hai, sạch: chưa có tin nào
    const other = '01JDA00000000000000000TW01';
    await sql(`INSERT INTO channel_accounts (channel_account_id, tenant_id, channel, kind, external_account_id, label, status, cell_ref) SELECT $1, tenant_id, channel, kind, '7350000000000000002', 'Zalo số hai', 'connected', 'cell:dev-gia-lap-2' FROM channel_accounts WHERE channel_account_id = $2`, [other, conv.accountId]);
    const t = async () => {
      const j = (await call('POST', `/api/v1/channels/${other}/test`, {})).json();
      if (!j.data) throw new Error(JSON.stringify(j.error));
      return j.data.twoWay;
    };
    const feed = async (n: string, type: string, direction: 'inbound' | 'outbound', who: string, text: string) => {
      const body = JSON.stringify({
        contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000T00' + n, type, occurredAt: new Date().toISOString(), source: 'cell:kiem-thu',
        docKey: 'zalo_personal|7350000000000000002|t_x|m_' + n, version: 1, channel: 'zalo_personal', channelAccount: { externalAccountId: '7350000000000000002', kind: 'personal' },
        thread: { externalThreadId: 't_x', kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: who, displayName: who === 't_x' ? 'Khách' : 'Shop', avatarRef: null }, direction,
        content: { type: 'text', text, attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false },
        delivery: direction === 'outbound' ? { status: 'sent', externalMessageId: 'm_' + n } : null, history: { backfill: false, cursor: null },
      });
      const ing = await app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: { 'content-type': 'application/json', authorization: `Bearer ${LINK.key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': sign(LINK.secret, body) } });
      expect(ing.statusCode, ing.body).toBe(200);
    };
    expect(await t()).toBe(false); // chưa có tin nào
    await feed('1', 'message.received', 'inbound', 't_x', 'chào shop');
    expect(await t()).toBe(false); // chỉ có chiều vào
    await feed('2', 'message.sent', 'outbound', '7350000000000000002', 'chủ gõ trên điện thoại');
    expect(await t()).toBe(false); // chiều ra không đi đường lệnh Cake ⇒ không phải bằng chứng
  });

  // [2026-11-26 08:44 PM Johnny Chu - Chu Hoàng Anh] KN K2b-3 — lệnh 0.2: thu hồi / thả cảm xúc / đồng bộ danh bạ / tìm theo SĐT qua hàng chờ; thu hồi xác nhận bằng touch quay về
  it('lệnh 0.2: thu hồi tin của shop (một khoá, không gửi trùng; touch revoked ⇒ tin đã thu hồi), thả cảm xúc, đồng bộ danh bạ, tìm theo SĐT; chặn thu hồi tin khách / tin chưa có mã kênh', { timeout: 30_000 }, async () => {
    conn.mode = 'ok'; conn.got = [];
    const own = (await sql("SELECT message_id, touch_id FROM messages WHERE external_message_id = 'm_out_1'")).rows[0]!;
    const r1 = await call('POST', `/api/v1/messages/${own.message_id}/revoke`, {});
    expect(r1.statusCode).toBe(200);
    expect(r1.json().data).toEqual({ commandKey: `cake:${own.touch_id}:revoke:1`, state: 'accepted' });
    expect(parseCmd(conn.got[0]!.body)).toMatchObject({ operation: 'message.revoke', target: { externalThreadId: conv.thread, externalMessageId: 'm_out_1' } });
    expect((await call('POST', `/api/v1/messages/${own.message_id}/revoke`, {})).json().data.state).toBe('accepted');
    expect(conn.got).toHaveLength(1); // cùng khoá ⇒ không gửi lần hai
    // máy kết nối thu hồi xong ⇒ touch v2 revoked ⇒ tin đã thu hồi, sổ giữ nguyên
    const before = (await sql('SELECT count(*)::int n FROM touch_ledger')).rows[0]!.n;
    const rv = JSON.stringify({
      contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000R001', type: 'message.sent', occurredAt: new Date().toISOString(), source: 'cell:kiem-thu',
      docKey: `zalo_personal|${conv.account}|${conv.thread}|m_out_1`, version: 3, channel: 'zalo_personal', channelAccount: { externalAccountId: conv.account, kind: 'personal' },
      thread: { externalThreadId: conv.thread, kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: conv.account, displayName: 'Shop', avatarRef: null }, direction: 'outbound',
      content: { type: 'revoked', text: null, attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
    });
    expect((await app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: rv, headers: { 'content-type': 'application/json', authorization: `Bearer ${LINK.key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': sign(LINK.secret, rv) } })).statusCode).toBe(200);
    expect((await sql('SELECT body, revoked_at FROM messages WHERE message_id = $1', [own.message_id])).rows[0]).toMatchObject({ body: '', revoked_at: expect.any(Date) });
    expect((await sql('SELECT count(*)::int n FROM touch_ledger')).rows[0]!.n).toBe(before);
    expect((await call('POST', `/api/v1/messages/${own.message_id}/revoke`, {})).statusCode).toBe(409); // đã thu hồi
    // tin của khách ⇒ không thu hồi được; tin còn khoá cake: ⇒ chưa có mã kênh
    const inMsg = (await sql("SELECT message_id FROM messages WHERE direction = 'in' AND conversation_id = $1 LIMIT 1", [conv.id])).rows[0]!;
    expect((await call('POST', `/api/v1/messages/${inMsg.message_id}/revoke`, {})).statusCode).toBe(400);
    const pending = (await sql("SELECT message_id FROM messages WHERE external_message_id LIKE 'cake:%' LIMIT 1")).rows[0];
    if (pending) expect((await call('POST', `/api/v1/messages/${pending.message_id}/revoke`, {})).statusCode).toBe(400);
    // thả cảm xúc lên tin của khách
    conn.got = [];
    expect((await call('POST', `/api/v1/messages/${inMsg.message_id}/react`, { reaction: '❤️' })).statusCode).toBe(200);
    expect(parseCmd(conn.got[0]!.body)).toMatchObject({ operation: 'reaction.add', options: { reaction: '❤️' } });
    // đồng bộ danh bạ + tìm theo SĐT
    conn.got = [];
    expect((await call('POST', `/api/v1/channels/${conv.accountId}/directory-sync`, {})).json().data.state).toBe('accepted');
    expect((await call('POST', `/api/v1/channels/${conv.accountId}/find`, { phone: '0909123456' })).json().data.state).toBe('accepted');
    expect(conn.got.map((g) => (parseCmd(g.body) as { operation: string }).operation)).toEqual(['directory.sync', 'contact.find']);
    expect(parseCmd(conn.got[1]!.body)).toMatchObject({ options: { phone: '0909123456' } });
    expect((await call('POST', `/api/v1/channels/${conv.accountId}/find`, { phone: 'abc' })).statusCode).toBe(400);
  });

  // [2026-11-27 01:26 PM Johnny Chu - Chu Hoàng Anh] PHASE-018 / S007-3 — gửi tin có tệp: tải lên ⇒ file:<id>; máy kết nối nhận đường dẫn ký + tên / MIME / cỡ lấy từ bảng files;
  //   hàng chờ giữ file:<id> (gửi lại ⇒ ký lại); tệp lạ / ref ngoài / kênh không gửi tệp ⇒ từ chối, không ghi tin.
  it('gửi tin có ảnh: máy kết nối nhận đường dẫn ký; hàng chờ giữ file:<id>; tệp lạ / ref ngoài / kênh không gửi tệp ⇒ từ chối, không ghi tin', async () => {
    const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('anh mau ao')]);
    const up = await app.inject({ method: 'POST', url: `/api/v1/files?area=chat&name=${encodeURIComponent('mẫu áo.jpg')}`, payload: jpg,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/octet-stream', 'idempotency-key': 'k-gui-tep-00001' } });
    const f = up.json().data;
    expect(up.statusCode, up.body).toBe(200);
    // CAKE-DIRECT — mặc định CHẶN: máy kết nối đang ghim chỉ gửi phần chữ; không được ghi tin rồi báo "đã gửi" khi ảnh không đi
    delete process.env.CAKE_CONNECTOR_ATTACHMENTS; conn.got = [];
    const off = await call('POST', '/api/v1/messages', { conversationId: conv.id, text: 'Mẫu này ạ', attachments: [{ type: 'file', ref: `file:${f.fileId}`, name: 'x', size: 1 }] });
    expect(off.statusCode).toBe(400);
    expect(conn.got).toHaveLength(0);
    process.env.CAKE_CONNECTOR_ATTACHMENTS = '1';
    conn.mode = 'ok'; conn.got = [];
    const r = await call('POST', '/api/v1/messages', { conversationId: conv.id, text: 'Mẫu này ạ', attachments: [{ type: 'file', ref: `file:${f.fileId}`, name: 'gia.exe', size: 1 }] });
    expect(r.statusCode, r.body).toBe(200);
    const att = { type: 'image', ref: `file:${f.fileId}`, name: 'mẫu áo.jpg', mime: 'image/jpeg', size: jpg.length }; // từ bảng files, không tin client
    expect(r.json().data.attachments).toEqual([att]);
    const sent = parseCmd(conn.got[0]!.body) as { content: { type: string; attachments: { ref: string }[] } };
    expect(sent.content).toMatchObject({ type: 'image', attachments: [{ ...att, ref: expect.stringMatching(/^https:\/\/abc\.opencake\.net\/files\/v1\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/) }] });
    const dl = await app.inject({ method: 'GET', url: new URL(sent.content.attachments[0]!.ref).pathname });
    expect(dl.statusCode).toBe(200);
    expect(dl.rawPayload.equals(jpg)).toBe(true);
    const id = r.json().data.messageId;
    expect((await sql('SELECT body FROM channel_commands WHERE message_id = $1', [id])).rows[0]!.body).toMatchObject({ content: { attachments: [att] } });
    expect((await sql('SELECT attachments FROM messages WHERE message_id = $1', [id])).rows[0]!.attachments).toEqual([att]);

    // máy kết nối sập ⇒ hàng chờ giữ file:<id>; gửi lại ⇒ ký lại đường dẫn
    conn.mode = 'down';
    const q = await call('POST', '/api/v1/messages', { conversationId: conv.id, text: 'Ảnh thật ạ', attachments: [{ type: 'image', ref: `file:${f.fileId}` }] });
    expect((await cmd(q.json().data.messageId)).state).toBe('queued');
    conn.mode = 'ok'; conn.got = [];
    await sql("UPDATE channel_commands SET next_at = now() - interval '1 second' WHERE state = 'queued'");
    await retry();
    const again = conn.got.map((g) => parseCmd(g.body) as { content: { attachments: { ref: string }[] } }).find((c) => c.content.attachments.length);
    expect(again!.content.attachments[0]!.ref).toMatch(/^https:\/\/abc\.opencake\.net\/files\/v1\//);

    // từ chối ⇒ không ghi tin
    const count = async () => (await sql("SELECT count(*)::int n FROM messages WHERE direction = 'out'")).rows[0]!.n;
    const before = await count();
    const bad = async (attachments: object[], cid = conv.id) => (await call('POST', '/api/v1/messages', { conversationId: cid, text: 'x', attachments })).json().error;
    expect((await bad([{ type: 'image', ref: 'file:01JDA0000000000000000000ZZ' }])).code).toBe('NOT_FOUND');
    expect((await bad([{ type: 'image', ref: 'http://evil.example/a.jpg' }])).code).toBe('VALIDATION_ERROR');
    const page = (await sql(`SELECT c.conversation_id FROM conversations c JOIN channel_accounts a USING (channel_account_id) WHERE a.channel = 'facebook_page' AND c.kind = 'dm' LIMIT 1`)).rows[0];
    if (page) expect((await bad([{ type: 'image', ref: `file:${f.fileId}` }], String(page.conversation_id))).code).toMatch(/VALIDATION_ERROR|CAKE_WINDOW_CLOSED/);
    expect(await count()).toBe(before);
  });
});
