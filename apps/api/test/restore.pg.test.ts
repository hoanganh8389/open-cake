// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 03:07 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-542: móc kiểm sau khôi phục và việc bỏ lệnh đang chờ, trên CSDL thật (TEST_DATABASE_URL).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const KEY = 'khoa-thu-khoi-phuc-0123456789abcdef01';

describe.skipIf(!url)('kiểm sau khôi phục (cần Postgres)', () => {
  let dbUrl = '', dir = '', dump = '';
  let q: (text: string) => Promise<Record<string, unknown>[]>;
  let end: () => Promise<void>;
  let verify: () => Promise<Record<string, string>>;
  let quarantine: (u: string) => Promise<number>;

  beforeAll(async () => {
    process.env.CAKE_SECRET_KEY = KEY;
    dbUrl = await freshDb(url!, 'khoi_phuc');
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    const pg = (await import('pg')).default;
    const c = new pg.Client({ connectionString: dbUrl }); await c.connect();
    q = async (text) => (await c.query(text)).rows as Record<string, unknown>[];
    end = () => c.end();
    const { fingerprint, SET_FORMAT, setFile } = await import('../src/cli/backup-set.js');
    dir = mkdtempSync(path.join(tmpdir(), 'cake-restore-'));
    dump = path.join(dir, 'cake-20270101-000000.dump');
    writeFileSync(setFile(dump), JSON.stringify({ format: SET_FORMAT, createdAt: new Date().toISOString(), dump: 'x', keyFingerprint: fingerprint(KEY), connectorKeyFingerprint: null, files: [], missing: [], connector: null }));
    const { verifyRestored } = await import('../src/cli/verify-restore.js');
    verify = async () => Object.fromEntries((await verifyRestored(dbUrl, dump)).map((v) => [v.id, v.status]));
    ({ quarantineQueued: quarantine } = await import('../src/cli/backup.js'));
  }, 90_000);
  afterAll(async () => { await end?.(); await (await import('@bizcity/server')).closeDatabase(); if (dir) rmSync(dir, { recursive: true, force: true }); });

  it('dữ liệu lành ⇒ không FAIL; làm hỏng một dòng ⇒ SC-CAKE đỏ; sai khoá ⇒ KEY đỏ', async () => {
    const good = await verify();
    expect(good).toMatchObject({ DATA: 'PASS', 'SC-CAKE-2..5': 'PASS', ISOLATION: 'PASS', KEY: 'PASS', FILES: 'PASS' });
    expect(Object.values(good)).not.toContain('FAIL');
    const flip = 'UPDATE contact_state SET unanswered = NOT unanswered WHERE contact_id = (SELECT min(contact_id) FROM contact_state)';
    await q(flip);
    expect((await verify())['SC-CAKE-2..5']).toBe('FAIL');
    await q(flip);
    process.env.CAKE_SECRET_KEY = 'khoa-khac-0123456789abcdef0123456789';
    expect((await verify()).KEY).toBe('FAIL');
    process.env.CAKE_SECRET_KEY = KEY;
  });

  it('lệnh đang chờ trong bản sao ⇒ bỏ cuộc, tin thành "chưa rõ đã gửi"', async () => {
    await q(`INSERT INTO channel_commands (tenant_id, command_key, operation, channel_account_id, message_id, body, created_by)
      SELECT tenant_id, 'cake:1:send:1', 'message.send', (SELECT min(channel_account_id) FROM channel_accounts), message_id, '{}', 't' FROM messages WHERE direction = 'out' ORDER BY message_id LIMIT 1`);
    await q(`UPDATE messages SET delivery = 'accepted' WHERE message_id IN (SELECT message_id FROM channel_commands)`);
    expect(await quarantine(dbUrl)).toBe(1);
    expect(await q('SELECT q.state, m.delivery FROM channel_commands q JOIN messages m USING (message_id)')).toEqual([{ state: 'given_up', delivery: 'unknown' }]);
  });
});
