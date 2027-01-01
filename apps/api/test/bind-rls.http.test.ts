// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-103: gieo dữ liệu, cấp khoá máy kết nối và cổng nhận tin dưới RLS đóng khi thiếu đơn vị (vai ứng dụng).
//   Tin ký đúng vào sổ đúng đơn vị; khoá của đơn vị khác / khoá giả vẫn bị từ chối. Không có TEST_DATABASE_URL ⇒ bỏ qua.
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const ZALO = '7350219485123001001'; // tài khoản kênh của seed-dev
const parse = (f: string) => Object.fromEntries(readFileSync(f, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2))) as Record<string, string>;

describe.skipIf(!url)('gắn đơn vị ngoài yêu cầu đăng nhập, dưới RLS đóng', () => {
  let app: FastifyInstance;
  let q: (sql: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let end: () => Promise<void>;
  let dir = '';
  const tid: Record<string, string> = {};
  const link: Record<string, { key: string; secret: string }> = {};

  const provision = async (slug: string) => {
    const file = join(dir, `${slug}.env`);
    const r = await (await import('../src/connector-link.js')).provisionConnectorLink({ slug, url: 'http://cake-connector:3901', file });
    const e = parse(file);
    link[slug] = { key: e.CAKE_CONNECTOR_KEY!, secret: e.CAKE_CONNECTOR_SECRET! };
    return r;
  };
  const touch = (msg: string) => JSON.stringify({
    contract: 'bizcity_touch@1', eventId: `01JDAB0000000000000000R${msg.padStart(3, '0')}`, type: 'message.received', occurredAt: new Date().toISOString(), source: 'cell:zh-conn-1',
    docKey: `zalo_personal|${ZALO}|u_rls|${msg}`, version: 1, channel: 'zalo_personal', channelAccount: { externalAccountId: ZALO, kind: 'personal' },
    thread: { externalThreadId: 'u_rls', kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: 'u_rls', displayName: 'Khách RLS', avatarRef: null }, direction: 'inbound',
    content: { type: 'text', text: 'chào shop', attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
  });
  const ingress = (body: string, key: string, secret: string) => {
    const t = Math.floor(Date.now() / 1000);
    return app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, 'x-bizcity-contract': 'bizcity_touch@1', 'x-bizcity-signature': `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}` } });
  };
  const ledger = async (slug: string) => Number((await q(`SELECT count(*)::int AS n FROM touch_ledger WHERE tenant_id = $1`, [tid[slug]])).rows[0]!.n);

  beforeAll(async () => {
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-rls-0123456789abcdef01';
    const dbUrl = await freshDb(url!, 'gan_don_vi', { closed: true });
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    q = (s, v) => admin.query(s, v as unknown[]); end = () => admin.end();
    dir = mkdtempSync(join(tmpdir(), 'cake-rls-'));
  }, 90_000);
  afterAll(async () => { await app?.close(); await end?.(); if (dir) rmSync(dir, { recursive: true, force: true }); delete process.env.CAKE_SECRET_KEY; });

  it('gieo dữ liệu dev chạy được và chạy lại không nhân đôi', async () => {
    const { seedDev } = await import('../src/seed-dev.js');
    tid['hoa-mai'] = await seedDev('hoa-mai');
    const n = await ledger('hoa-mai');
    expect(n).toBeGreaterThan(0);
    await seedDev('hoa-mai');
    expect(await ledger('hoa-mai')).toBe(n);
    expect(Number((await q(`SELECT count(*)::int AS n FROM channel_accounts WHERE tenant_id = $1`, [tid['hoa-mai']])).rows[0]!.n)).toBe(2);
  }, 60_000);

  it('cấp khoá máy kết nối: tạo, chạy lại đọc đúng khoá cũ (mỗi đơn vị một khoá)', async () => {
    tid['khac'] = String((await q(`INSERT INTO tenants (code, name) VALUES ('khac', 'Đơn vị khác') RETURNING id`)).rows[0]!.id);
    expect(await provision('hoa-mai')).toBe('created');
    const first = link['hoa-mai']!;
    expect(await provision('hoa-mai')).toBe('rewritten');
    expect(link['hoa-mai']).toEqual(first);
    expect(await provision('khac')).toBe('created');
    expect(link['khac']!.key.startsWith(`ckn.${tid['khac']}.`)).toBe(true);
  });

  it('tin ký đúng ⇒ vào sổ của đúng đơn vị', async () => {
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    const before = await ledger('hoa-mai');
    const r = await ingress(touch('1'), link['hoa-mai']!.key, link['hoa-mai']!.secret);
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json().data.status).toBe('accepted');
    expect(await ledger('hoa-mai')).toBe(before + 1);
    expect(await ledger('khac')).toBe(0);
  });

  it('khoá của đơn vị khác, khoá đổi số đơn vị, bí mật sai ⇒ bị từ chối, không ghi gì', async () => {
    const before = await ledger('hoa-mai');
    const other = await ingress(touch('2'), link['khac']!.key, link['khac']!.secret); // tài khoản kênh của hoa-mai, khoá của "khac"
    expect(other.statusCode, other.body).toBe(503);
    const forged = link['khac']!.key.replace(`ckn.${tid['khac']}.`, `ckn.${tid['hoa-mai']}.`);
    expect((await ingress(touch('3'), forged, link['khac']!.secret)).statusCode).toBe(401);
    expect((await ingress(touch('4'), link['hoa-mai']!.key, link['khac']!.secret)).statusCode).toBe(401);
    expect(await ledger('hoa-mai')).toBe(before);
    expect(await ledger('khac')).toBe(0);
  });
});
