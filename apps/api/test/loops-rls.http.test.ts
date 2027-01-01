// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:47 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: vòng nền dưới vai ứng dụng và RLS đóng (lõi ≥ 0.9.18). Đọc trần ra 0 dòng không báo lỗi,
//   nên phải chứng minh vòng gửi lại thấy và xử lý lệnh của HAI đơn vị, và readiness báo rls = pass trên CSDL mới. Không có TEST_DATABASE_URL ⇒ bỏ qua.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('vòng nền của open-cake dưới RLS đóng (hai đơn vị)', () => {
  let server: import('@bizcity/server').ServerHandle;
  let q: (sql: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let end: () => Promise<void>;
  const tid: string[] = [];

  beforeAll(async () => {
    const dbUrl = await freshDb(url!, 'vong_nen_rls');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    q = (s, v) => admin.query(s, v as unknown[]); end = () => admin.end();
    tid.push(await (await import('../src/seed-dev.js')).seedDev('hoa-mai'));
    tid.push(String((await q(`INSERT INTO tenants (code, name) VALUES ('khac', 'Đơn vị khác') RETURNING id`)).rows[0]!.id));
    await q(`INSERT INTO channel_accounts (channel_account_id, tenant_id, channel, kind, external_account_id, label, status)
      VALUES ('01JDAB0000000000000000K001', $1, 'zalo_personal', 'personal', '555', 'Số thử', 'connected')`, [tid[1]]);
    // lệnh đã chờ 11 phút, đơn vị chưa có máy kết nối ⇒ một lượt vòng phải bỏ cuộc (given_up), không cần mạng
    for (const [i, t] of tid.entries()) {
      await q(`INSERT INTO channel_commands (tenant_id, command_key, operation, channel_account_id, body, created_by, created_at, next_at)
        SELECT $1, $2, 'message.send', channel_account_id, '{}', 't', now() - interval '11 minutes', now() - interval '1 minute' FROM channel_accounts WHERE tenant_id = $1 LIMIT 1`, [t, `cake:${i}:send:1`]);
    }
    server = await (await import('../src/server-uar.js')).createCakeServer({ logger: false, loops: [] }); // vòng nền gọi tay ở ca dưới
    await server.start({ host: '127.0.0.1', port: 0 });
  }, 240_000);
  afterAll(async () => { await server?.close(); await end?.(); });

  it('đọc trần dưới vai ứng dụng không thấy gì (RLS đóng); readiness báo rls đạt', async () => {
    const { db } = await import('@bizcity/platform/db/client');
    expect(await db.selectFrom('channel_commands').select('command_key').execute()).toEqual([]);
    const { state, checks } = server.status();
    expect(checks.rls, JSON.stringify(checks)).toBe('pass');
    expect(state, JSON.stringify(checks)).toBe('READY');
  });

  it('vòng gửi lại thấy lệnh của cả hai đơn vị và xử lý từng lệnh trong đơn vị của nó', async () => {
    const { retryChannelCommands } = await import('../src/care/send.js');
    expect(await retryChannelCommands()).toBe(2);
    expect((await q(`SELECT tenant_id::text AS t, state, attempts FROM channel_commands ORDER BY tenant_id`)).rows)
      .toEqual(tid.map((t) => ({ t, state: 'given_up', attempts: 1 })));
    expect(await retryChannelCommands()).toBe(0);
  });
});
