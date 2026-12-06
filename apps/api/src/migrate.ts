// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 S016-3 — migration của site: nền @bizcity/platform (00xx) + open-cake (01xx), một trình chạy (P2b-1).
//   Job db-migrate trong compose chạy tệp này; API chỉ kiểm (health/ready), không tự áp.
// [2026-11-24 09:07 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 — vai CSDL của ứng dụng (40-SECURITY §6: "API chạy cake_<slug>_app không siêu người dùng"): CAKE_APP_ROLE ⇒
//   tạo vai NOLOGIN, chỉ đọc / ghi dữ liệu (không DDL), API đặt DB_SET_ROLE = vai này ⇒ RLS theo đơn vị có hiệu lực thật (siêu người dùng bỏ qua RLS).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { runMigrations, type MigrationSource } from '@bizcity/platform/db/migrate';
import { PLATFORM_MIGRATIONS_DIR } from '@bizcity/platform/db/paths';
import { ensureRuntimeRole } from '@bizcity/platform/db/runtime-role';
import { CAKE_RECORD_TYPES } from '@open-cake/contracts';

const here = path.dirname(fileURLToPath(import.meta.url));
export const CAKE_MIGRATIONS_DIR = process.env.CAKE_MIGRATIONS_DIR || path.resolve(here, '../../../db/migrations');
export const MIGRATION_SOURCES: MigrationSource[] = [{ name: 'platform', dir: PLATFORM_MIGRATIONS_DIR }, { name: 'cake', dir: CAKE_MIGRATIONS_DIR }];

// [2026-12-07 12:04 AM Johnny Chu - Chu Hoàng Anh] CLL-06 (cll:0001, open-silk ADR-0013) — bỏ bản chép ensureAppRole: lõi (0.8.0-beta.8) cấp vai chạy bằng ensureRuntimeRole
//   (@bizcity/platform/db/runtime-role — cùng quyền như cũ, kiểm tên trước khi kết nối, dựng câu bằng format('%I'), từ chối vai superuser / BYPASSRLS có sẵn).

// [2026-11-25 09:57 AM Johnny Chu - Chu Hoàng Anh] PHASE-007 — sổ loại bản ghi lớp mềm (record_types, không theo đơn vị) chép từ registry trong mã sau mỗi lần migrate — records có khoá ngoại tới đây.
//   Loại bỏ khỏi mã ⇒ 'retired' (bản ghi cũ vẫn đọc được), không xoá. Chạy lại an toàn.
export async function syncRecordTypes(connectionString: string): Promise<void> {
  const c = new pg.Client({ connectionString }); await c.connect();
  try {
    for (const t of CAKE_RECORD_TYPES) {
      await c.query(`INSERT INTO record_types (key, app, label, schema, version, permissions, list_columns, status, updated_at)
        VALUES ($1, 'cake', $2, $3, $4, $5, $6, 'active', now())
        ON CONFLICT (key) DO UPDATE SET label = EXCLUDED.label, schema = EXCLUDED.schema, version = EXCLUDED.version, permissions = EXCLUDED.permissions,
          list_columns = EXCLUDED.list_columns, status = 'active', updated_at = now()`,
        [t.key, t.label, JSON.stringify({ fields: t.fields, titleField: t.titleField }), t.version, JSON.stringify(t.permissions), t.listColumns]);
    }
    await c.query(`UPDATE record_types SET status = 'retired', updated_at = now() WHERE app = 'cake' AND status = 'active' AND NOT (key = ANY($1))`, [CAKE_RECORD_TYPES.map((t) => t.key)]);
  } finally { await c.end(); }
}

if (process.argv[1]?.endsWith('migrate.js')) {
  const applied = await runMigrations(console.log, { sources: MIGRATION_SOURCES });
  console.log(applied.length ? `Đã áp ${applied.length} migration.` : 'Cơ sở dữ liệu đã mới nhất.');
  await syncRecordTypes(process.env.DATABASE_URL!);
  if (process.env.CAKE_APP_ROLE) { await ensureRuntimeRole(process.env.DATABASE_URL!, process.env.CAKE_APP_ROLE); console.log(`Vai ứng dụng: ${process.env.CAKE_APP_ROLE}`); }
  process.exit(0);
}
