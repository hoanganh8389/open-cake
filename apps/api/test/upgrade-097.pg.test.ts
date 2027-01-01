// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:20 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-106: diễn tập nâng cấp bản cài 0.9.7 (migration lõi ≤ 0027 + cake ≤ 0110, đã có dữ liệu) lên bản hiện tại, và lùi hàm RLS.
//   Migration lõi đến 0027 trong bản 0.9.18 giống bản 0.9.7 từng tệp. Sao lưu / khôi phục có ca riêng (restore.pg.test.ts). Không có TEST_DATABASE_URL ⇒ bỏ qua.
import { createHmac } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ServerHandle } from '@bizcity/server';
import { TEST_APP_ROLE } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const CORE = fileURLToPath(new URL('../node_modules/@bizcity/platform/db/migrations', import.meta.url));
const CAKE = fileURLToPath(new URL('../../../db/migrations', import.meta.url));
const ZALO = '7350219485123001001'; // tài khoản kênh của seed-dev
const COUNTS = ['tenants', 'users', 'contacts', 'contact_identities', 'conversations', 'messages', 'touch_ledger', 'touch_events', 'channel_accounts', 'channel_commands'];

describe.skipIf(!url)('diễn tập nâng cấp 0.9.7 → bản hiện tại', () => {
  let dbUrl = '', work = '';
  let server: ServerHandle;
  let q: (sql: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let end: () => Promise<void>;
  let before: Record<string, number> = {};
  const link: Record<string, string> = {};
  const counts = async () => Object.fromEntries(await Promise.all(COUNTS.map(async (t) => [t, Number((await q(`SELECT count(*)::int AS n FROM ${t}`)).rows[0]!.n)] as const)));
  const pick = (dir: string, keep: (f: string) => boolean) => {
    const out = mkdtempSync(path.join(work, 'src-'));
    for (const f of readdirSync(dir)) if (f.endsWith('.sql') && keep(f)) copyFileSync(path.join(dir, f), path.join(out, f));
    return out;
  };

  beforeAll(async () => {
    work = mkdtempSync(path.join(tmpdir(), 'cake-nang-cap-'));
    const pg = (await import('pg')).default;
    const u = new URL(url!);
    const name = `${u.pathname.slice(1)}_nang_cap_097`;
    const root = new pg.Client({ connectionString: url }); await root.connect();
    try { await root.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); await root.query(`CREATE DATABASE "${name}"`); } finally { await root.end(); }
    u.pathname = `/${name}`;
    dbUrl = u.toString();
    Object.assign(process.env, { DATABASE_URL: dbUrl, CAKE_APP_ROLE: TEST_APP_ROLE, DB_SET_ROLE: TEST_APP_ROLE, CAKE_DEV_AUTH: '1', CAKE_SECRET_KEY: 'khoa-thu-nang-cap-0123456789abcdef01' });

    // bản cài cũ: đúng các tệp của 0.9.7, vai ứng dụng, dữ liệu, một lệnh kênh đang chờ, khoá máy kết nối
    const { runMigrations } = await import('@bizcity/platform/db/migrate');
    await runMigrations(() => {}, { connectionString: dbUrl, sources: [{ name: 'platform', dir: pick(CORE, (f) => f < '0028') }, { name: 'cake', dir: pick(CAKE, (f) => f < '0111') }] });
    await (await import('@bizcity/platform/db/runtime-role')).ensureRuntimeRole(dbUrl, TEST_APP_ROLE);
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    q = (s, v) => admin.query(s, v as unknown[]); end = () => admin.end();
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    const file = path.join(work, 'connector.env');
    await (await import('../src/connector-link.js')).provisionConnectorLink({ slug: 'hoa-mai', url: 'http://127.0.0.1:1', file });
    for (const line of readFileSync(file, 'utf8').trim().split('\n')) { const [k, v] = line.split(/=(.*)/s); link[k!] = v!; }
    await q(`INSERT INTO channel_commands (tenant_id, command_key, operation, channel_account_id, body, created_by, created_at, next_at)
      SELECT tenant_id, 'cake:0:send:1', 'message.send', channel_account_id, '{}', 't', now() - interval '11 minutes', now() - interval '1 minute' FROM channel_accounts LIMIT 1`);
    before = await counts();

    // nâng cấp: job db-migrate rồi mới bật API mới
    await (await import('../src/migrate.js')).migrateInstance();
    server = await (await import('../src/server-uar.js')).createCakeServer({ logger: false, loops: [] });
    await server.start({ host: '127.0.0.1', port: 0 });
  }, 300_000);
  afterAll(async () => { await server?.close(); await end?.(); if (work) rmSync(work, { recursive: true, force: true }); delete process.env.CAKE_DEV_AUTH; delete process.env.CAKE_SECRET_KEY; });

  it('sẵn sàng, RLS đóng, không mất dòng nào', async () => {
    expect(server.status().checks.rls).toBe('pass');
    expect(server.status().state).toBe('READY');
    expect((await q('SELECT public.bizcity_tenant_visible(1) AS v')).rows).toEqual([{ v: false }]);
    expect(await counts()).toEqual(before);
  });

  it('đăng nhập được và đọc được khách; tin ký đúng vào sổ; lệnh đang chờ được xử lý tiếp', async () => {
    const login = await server.app.inject({ method: 'POST', url: '/api/v1/auth/dev-login' });
    expect(login.statusCode, login.body).toBe(200);
    const list = await server.app.inject({ method: 'GET', url: '/api/v1/contacts', headers: { authorization: `Bearer ${login.json().data.token}` } });
    expect(list.statusCode, list.body).toBe(200);
    expect(list.json().data.length).toBeGreaterThan(0);

    const body = JSON.stringify({
      contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000U001', type: 'message.received', occurredAt: new Date().toISOString(), source: 'cell:zh-conn-1',
      docKey: `zalo_personal|${ZALO}|u_up|1`, version: 1, channel: 'zalo_personal', channelAccount: { externalAccountId: ZALO, kind: 'personal' },
      thread: { externalThreadId: 'u_up', kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: 'u_up', displayName: 'Khách Ví Dụ', avatarRef: null }, direction: 'inbound',
      content: { type: 'text', text: 'chào shop', attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
    });
    const t = Math.floor(Date.now() / 1000);
    const touch = await server.app.inject({ method: 'POST', url: '/ingress/v1/touch', payload: body, headers: {
      'content-type': 'application/json', authorization: `Bearer ${link.CAKE_CONNECTOR_KEY}`, 'x-bizcity-contract': 'bizcity_touch@1',
      'x-bizcity-signature': `t=${t},v1=${createHmac('sha256', link.CAKE_CONNECTOR_SECRET!).update(`${t}.${body}`).digest('hex')}`,
    } });
    expect(touch.statusCode, touch.body).toBe(200);
    expect(touch.json().data.status).toBe('accepted');

    expect(await (await import('../src/care/send.js')).retryChannelCommands()).toBe(1);
    expect((await q('SELECT state FROM channel_commands')).rows[0]!.state).not.toBe('queued');
  });

  it('lùi: chạy down 0039, 0038, 0037 thì mã cũ (không gắn đơn vị) lại đọc được', async () => {
    for (const p of ['0039', '0038', '0037']) {
      const f = readdirSync(path.join(CORE, 'down')).find((x) => x.startsWith(p))!;
      await q(readFileSync(path.join(CORE, 'down', f), 'utf8'));
    }
    expect((await q('SELECT public.bizcity_tenant_visible(1) AS v')).rows).toEqual([{ v: true }]);
  });
});
