// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-24 08:20 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 — mỗi tệp test có CSDL một database RIÊNG (vitest chạy các tệp song song): tạo mới, áp đủ migration
//   (nền + cake), đặt DATABASE_URL TRƯỚC khi nền được import (vitest tách module theo tệp ⇒ mỗi tệp một pool). Trả URL của database đó.
// [2027-01-01 02:32 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-101: mặc định API chạy dưới VAI ỨNG DỤNG (CAKE_APP_ROLE + DB_SET_ROLE) để RLS có hiệu lực ở mọi tệp test;
//   cần vai chủ CSDL ⇒ khai `{ owner: '<lý do>' }`. `closed: true` ⇒ thay bizcity_tenant_visible bằng thân hàm core 0039 (đóng khi thiếu đơn vị) ngay sau migrate.
// [2027-01-01 11:03 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: lõi ghim 0.9.18 đã đóng RLS (migration 0039) ⇒ mọi tệp test chạy đóng; `closed` giữ lại để ca nói rõ ý định.
//   Mã test gọi thẳng tầng dưới (ngoài yêu cầu) phải gắn đơn vị bằng withTenant.
export const TEST_APP_ROLE = 'cake_app_kiem';
/** Thân hàm của lõi ≥ 0.9.18 (open-backend packages/platform/db/migrations/0039_platform_dong_khi_thieu_don_vi.sql). */
export const FAIL_CLOSED = `CREATE OR REPLACE FUNCTION public.bizcity_tenant_visible(row_tenant bigint) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $function$
  SELECT COALESCE(current_setting('bizcity.tenant_scope', true) = 'all', false)
      OR row_tenant IS NULL
      OR COALESCE(NULLIF(current_setting('bizcity.tenant_id', true), '')::bigint = row_tenant, false)
$function$`;

/** Đóng RLS trên một CSDL thử (chạy bằng tài khoản chủ). */
export async function closeRls(dbUrl: string): Promise<void> {
  const pg = (await import('pg')).default;
  const c = new pg.Client({ connectionString: dbUrl }); await c.connect();
  try { await c.query(FAIL_CLOSED); } finally { await c.end(); }
}

export async function freshDb(baseUrl: string, suffix: string, opts: { closed?: boolean; owner?: string } = {}): Promise<string> {
  const pg = (await import('pg')).default;
  const u = new URL(baseUrl);
  const name = `${u.pathname.slice(1) || 'postgres'}_${suffix}`.replace(/[^a-z0-9_]/gi, '_');
  // [2026-11-25 01:55 PM Johnny Chu - Chu Hoàng Anh] NO-CHUAN R-STD-SEC-5 — lớp chặn thứ hai (lớp đầu ở vitest.config.ts): KHÔNG bao giờ DROP database không mang chữ test.
  if (!/test/i.test(name)) throw new Error(`Từ chối xoá / tạo CSDL "${name}": tên không có chữ test (R-STD-SEC-5).`);
  const admin = new pg.Client({ connectionString: baseUrl }); await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${name}"`);
  } finally { await admin.end(); }
  u.pathname = `/${name}`;
  const url = u.toString();
  process.env.DATABASE_URL = url;
  if (opts.owner) { delete process.env.CAKE_APP_ROLE; delete process.env.DB_SET_ROLE; }
  else { process.env.CAKE_APP_ROLE ||= TEST_APP_ROLE; process.env.DB_SET_ROLE ||= process.env.CAKE_APP_ROLE; }
  // [2026-12-14 10:12 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-5 — chạy ĐÚNG job db-migrate (migrate + vai ứng dụng khi có CAKE_APP_ROLE + loại bản ghi + cài module), không chép lại từng bước ở test
  await (await import('../src/migrate.js')).migrateInstance();
  if (opts.closed) await closeRls(url);
  return url;
}
