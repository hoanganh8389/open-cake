// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-26 10:23 PM Johnny Chu - Chu Hoàng Anh] KN K6 — cấp khoá nối nội bộ lúc cài trên Postgres thật: lần đầu ⇒ Tự cài + tệp 0600 có khoá / bí mật khớp CSDL;
//   chạy lại ⇒ khoá không đổi; mất tệp ⇒ ghi lại cùng khoá; khoá cấp ra qua được cổng nhận (connectorAuth).
import { mkdtempSync, readFileSync, rmSync, statSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const parse = (f: string) => Object.fromEntries(readFileSync(f, 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2))) as Record<string, string>;

describe.skipIf(!url)('cấp khoá máy kết nối lúc cài (K6)', () => {
  let dir = '', file = '';
  let prov: typeof import('../src/connector-link.js').provisionConnectorLink;
  const o = () => ({ slug: 'hoa-mai', url: 'http://cake-connector:3901/', file });
  let dbUrl = '', tid = '';
  /** Chỉ phần đọc / ghi thẳng của ca chạy trong đơn vị (RLS đóng); `prov` gọi ngoài đơn vị như lúc cài, để nó tự gắn đơn vị. */
  const q = async <T>(fn: () => PromiseLike<T>): Promise<T> => (await import('../src/with-tenant.js')).withTenant(tid, async () => await fn());
  beforeAll(async () => {
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    dbUrl = await freshDb(url!, 'cap_khoa_ket_noi');
    tid = await (await import('../src/seed-dev.js')).seedDev('hoa-mai'); // [2027-01-01 11:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105
    prov = (await import('../src/connector-link.js')).provisionConnectorLink;
    dir = mkdtempSync(join(tmpdir(), 'cake-link-')); file = join(dir, 'sub', 'connector.env');
  }, 90_000);
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); delete process.env.CAKE_SECRET_KEY; });

  it('lần đầu ⇒ Tự cài + tệp khoá; chạy lại không đổi khoá; mất tệp ⇒ ghi lại cùng khoá; khoá qua cổng nhận', async () => {
    expect(await prov(o())).toBe('created');
    const a = parse(file);
    expect(a.CAKE_CONNECTOR_KEY).toMatch(/^ckn\.\d+\.[A-Za-z0-9_-]{20,}$/);
    expect(a.CAKE_CONNECTOR_SECRET!.length).toBeGreaterThanOrEqual(32);
    expect(a.CAKE_CONNECTOR_CREDENTIALS_KEY).toMatch(/^[0-9a-f]{64}$/);
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o777).toBe(0o600);
    const { db } = await import('@bizcity/platform/db/client');
    const row = await q(() => db.selectFrom('channel_links').selectAll().executeTakeFirstOrThrow());
    expect(row).toMatchObject({ mode: 'self', connector_url: 'http://cake-connector:3901', updated_by: 'setup' });
    expect(row.key_sealed).not.toContain(a.CAKE_CONNECTOR_KEY);
    const { connectorAuth } = await import('../src/care/channel-link.js');
    expect(await q(() => connectorAuth(db, a.CAKE_CONNECTOR_KEY!))).toMatchObject({ secret: a.CAKE_CONNECTOR_SECRET });
    expect(await prov(o())).toBe('rewritten');
    expect(parse(file)).toEqual(a);
    unlinkSync(file);
    expect(await prov(o())).toBe('rewritten');
    expect(parse(file)).toEqual(a);
  });

  it('0110: đơn vị từng dùng Hub ⇒ số bị ngắt (đăng nhập lại), khách / hội thoại / tin giữ nguyên; cấp được khoá máy kết nối', async () => {
    const { db } = await import('@bizcity/platform/db/client');
    const { sql } = await import('kysely');
    const n = async (t: string) => Number((await q(() => sql<{ n: string }>`SELECT count(*) AS n FROM ${sql.table(t)}`.execute(db))).rows[0]!.n);
    // [2027-01-01 02:35 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-101: DDL (dựng lại hình cũ + áp 0110) chạy bằng kết nối CHỦ như job migrate; phần còn lại vẫn chạy dưới vai ứng dụng.
    const pg = (await import('pg')).default;
    const owner = new pg.Client({ connectionString: dbUrl }); await owner.connect();
    // dựng lại hình trước 0110: CHECK cũ + đơn vị ở mode hub, chưa có khoá
    await owner.query('ALTER TABLE channel_links DROP CONSTRAINT channel_links_mode_check');
    await owner.query("ALTER TABLE channel_links ADD CONSTRAINT channel_links_mode_check CHECK (mode IN ('hub','self'))");
    await q(() => sql`UPDATE channel_links SET mode = 'hub', connector_url = NULL, key_sealed = NULL, secret_sealed = NULL`.execute(db));
    await q(() => sql`UPDATE channel_accounts SET status = 'connected'`.execute(db));
    const before = [await n('contacts'), await n('conversations'), await n('messages'), await n('channel_accounts')];
    expect(before[3]).toBeGreaterThan(0);
    await owner.query(readFileSync(new URL('../../../db/migrations/0110_direct_channels.sql', import.meta.url), 'utf8'));
    await owner.end();
    expect([await n('contacts'), await n('conversations'), await n('messages'), await n('channel_accounts')]).toEqual(before);
    expect(await n('channel_links')).toBe(0);
    expect((await q(() => sql`SELECT DISTINCT status FROM channel_accounts`.execute(db))).rows).toEqual([{ status: 'disconnected' }]);
    expect((await sql`SELECT relforcerowsecurity f FROM pg_class WHERE relname IN ('channel_links','channel_accounts')`.execute(db)).rows).toEqual([{ f: true }, { f: true }]);
    expect(await prov(o())).toBe('created');
  });
});
