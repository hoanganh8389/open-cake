// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:39 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-104: cài MỚI trên lõi đóng khi thiếu đơn vị (≥ 0.9.18) — tệp chạy theo tên nên 0101 của cake chạy SAU 0039 của lõi
//   và mở lại hàm RLS; 0111 phải trả lại thân hàm của lõi. Lõi đang ghim 0.9.7 chưa có 0039 / 0042 ⇒ dựng nguồn migration GIẢ LẬP mang đúng tên tệp của lõi.
//   Không có TEST_DATABASE_URL ⇒ phần cần Postgres bỏ qua.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { FAIL_CLOSED } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const CORE = fileURLToPath(new URL('../node_modules/@bizcity/platform/db/migrations', import.meta.url));
const CAKE = fileURLToPath(new URL('../../../db/migrations', import.meta.url));
const F39 = '0039_platform_dong_khi_thieu_don_vi.sql', F42 = '0042_platform_vai_pham_vi_he_thong.sql';
/** Phần của core 0042 liên quan tới hàm RLS (bản rút gọn: vai hệ thống + thân hàm). */
const SIM42 = `CREATE OR REPLACE FUNCTION public.bizcity_system_role() RETURNS text LANGUAGE sql STABLE PARALLEL SAFE AS $f$ SELECT 'bizcity_sys_test'::text $f$;
CREATE OR REPLACE FUNCTION public.bizcity_tenant_visible(row_tenant bigint) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $function$
  SELECT CASE WHEN COALESCE(current_setting('bizcity.tenant_scope', true) = 'all', false) AND to_regrole(public.bizcity_system_role()) IS NOT NULL
              THEN pg_has_role(current_user, public.bizcity_system_role(), 'MEMBER') ELSE false END
      OR row_tenant IS NULL
      OR COALESCE(NULLIF(current_setting('bizcity.tenant_id', true), '')::bigint = row_tenant, false)
$function$;`;

const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

/** Nguồn giả lập: chỉ những tệp lõi đang ghim CHƯA có. */
function newerCore(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'cake-core-gia-lap-')); dirs.push(dir);
  for (const [name, body] of Object.entries(files)) if (!existsSync(join(CORE, name))) writeFileSync(join(dir, name), body);
  return { name: 'core-gia-lap', dir };
}

async function emptyDb(suffix: string): Promise<string> {
  const pg = (await import('pg')).default;
  const u = new URL(url!);
  const name = `${u.pathname.slice(1) || 'postgres'}_${suffix}`.replace(/[^a-z0-9_]/gi, '_');
  if (!/test/i.test(name)) throw new Error(`Từ chối xoá / tạo CSDL "${name}": tên không có chữ test (R-STD-SEC-5).`);
  const c = new pg.Client({ connectionString: url }); await c.connect();
  try { await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); await c.query(`CREATE DATABASE "${name}"`); } finally { await c.end(); }
  u.pathname = `/${name}`;
  return u.toString();
}

async function run(dbUrl: string, ...newer: { name: string; dir: string }[]) {
  const { runMigrations } = await import('@bizcity/platform/db/migrate');
  return runMigrations(() => {}, { connectionString: dbUrl, sources: [{ name: 'platform', dir: CORE }, ...newer, { name: 'cake', dir: CAKE }] });
}

/** Không gắn đơn vị: dòng của đơn vị 1 có thấy không + thân hàm hiện hành. */
async function probe(dbUrl: string) {
  const pg = (await import('pg')).default;
  const c = new pg.Client({ connectionString: dbUrl }); await c.connect();
  try { return (await c.query<{ open: boolean; src: string }>(`SELECT public.bizcity_tenant_visible(1) IS TRUE AS open, prosrc AS src FROM pg_proc WHERE proname = 'bizcity_tenant_visible'`)).rows[0]!; }
  finally { await c.end(); }
}

describe.skipIf(!url)('0111: hàm RLS sau mọi migration theo đúng lõi', () => {
  it('cài mới trên lõi có 0039 ⇒ đóng khi thiếu đơn vị', async () => {
    const db = await emptyDb('rls0101_moi');
    await run(db, newerCore({ [F39]: FAIL_CLOSED }));
    expect((await probe(db)).open).toBe(false);
  }, 90_000);

  it('cài mới trên lõi có 0042 ⇒ giữ phép kiểm vai hệ thống của 0042', async () => {
    const db = await emptyDb('rls0101_vai');
    await run(db, newerCore({ [F39]: FAIL_CLOSED, [F42]: SIM42 }));
    const p = await probe(db);
    expect(p.open).toBe(false);
    expect(p.src).toContain('bizcity_system_role');
  }, 90_000);

  it('bản cài 0.9.7 rồi nâng lõi ⇒ trước nâng như cũ, sau nâng đóng; 0101 đã áp không bị đòi áp lại', async () => {
    const db = await emptyDb('rls0101_nang');
    await run(db);
    if (!existsSync(join(CORE, F39))) expect((await probe(db)).open).toBe(true);
    await run(db, newerCore({ [F39]: FAIL_CLOSED }));
    expect((await probe(db)).open).toBe(false);
  }, 90_000);
});

describe('0111 theo kịp lõi đang ghim', () => {
  it('lõi định nghĩa bizcity_tenant_visible ở tệp 0111 chưa biết ⇒ đỏ (phải thêm migration mới trước khi nâng ghim)', () => {
    const defining = readdirSync(CORE).filter((f) => f.endsWith('.sql') && /FUNCTION\s+(public\.)?bizcity_tenant_visible/i.test(readFileSync(join(CORE, f), 'utf8')));
    const known = ['0001_platform_nen_tang.sql', '0038_platform_pham_vi_he_thong.sql', F39, F42];
    expect(defining.filter((f) => !known.includes(f))).toEqual([]);
  });
});
