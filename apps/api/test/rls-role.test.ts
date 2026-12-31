// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:26 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-101: CSDL thử mặc định chạy dưới vai ứng dụng; `closed: true` dựng RLS đóng khi thiếu đơn vị (thân hàm core 0039). Không có TEST_DATABASE_URL ⇒ bỏ qua.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('bộ dựng CSDL thử: vai ứng dụng + RLS đóng', () => {
  beforeAll(async () => {
    const dbUrl = await freshDb(url!, 'vai_rls', { closed: true });
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    await admin.query(`INSERT INTO tenants (code, name) VALUES ('a', 'A')`);
    await admin.query(`INSERT INTO contacts (contact_id, tenant_id, kind, display_name) SELECT '01JDAC00000000000000000001', id, 'person', 'Khách A' FROM tenants WHERE code = 'a'`);
    await admin.end();
  }, 90_000);
  afterAll(async () => { await (await import('@bizcity/platform/db/client')).db.destroy(); });

  it('pool của ứng dụng chạy bằng vai thường (không siêu người dùng, không BYPASSRLS)', async () => {
    const { db } = await import('@bizcity/platform/db/client');
    const { sql } = await import('kysely');
    const { rows: [r] } = await sql<{ u: string; s: boolean; b: boolean }>`SELECT current_user AS u, rolsuper AS s, rolbypassrls AS b FROM pg_roles WHERE rolname = current_user`.execute(db);
    expect(r).toEqual({ u: 'cake_app_kiem', s: false, b: false });
  });

  it('closed: thiếu đơn vị ⇒ không thấy dòng nào; gắn đúng đơn vị ⇒ thấy', async () => {
    const { db } = await import('@bizcity/platform/db/client');
    const { withRequestContext } = await import('@bizcity/platform/core/request-context');
    expect(await db.selectFrom('contacts' as never).selectAll().execute()).toHaveLength(0);
    const t = await db.selectFrom('tenants' as never).select('id' as never).where('code' as never, '=', 'a' as never).executeTakeFirstOrThrow() as { id: string };
    const seen = await withRequestContext({ requestId: 'kiem-tra-1', correlationId: 'kiem-tra-1', tenantId: String(t.id) }, async () => db.selectFrom('contacts' as never).selectAll().execute());
    expect(seen).toHaveLength(1);
  });
});
