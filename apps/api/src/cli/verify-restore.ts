// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 02:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-542: móc kiểm nghiệp vụ của diễn tập khôi phục. Lõi (verifyBackup) đã đối soát lược đồ + số dòng rồi gọi tệp này
//   với DATABASE_URL trỏ vào CSDL TẠM và CAKE_VERIFY_SET = bản dump đang kiểm. Một dòng PASS / FAIL / SKIP cho mỗi phép, không in nội dung khách; có FAIL ⇒ thoát 1.
import path from 'node:path';
import pg from 'pg';
import { ensureRuntimeRole } from '@bizcity/platform/db/runtime-role';
import { checkSetContent, connectorDir, eachTenant, keyProblem, readSet, sqliteOk, type SetManifest } from './backup-set.js';

export type Verdict = { id: string; status: 'PASS' | 'FAIL' | 'SKIP'; note: string };
const v = (id: string, ok: boolean, note: string): Verdict => ({ id, status: ok ? 'PASS' : 'FAIL', note });

async function businessChecks(c: pg.Client): Promise<{ out: Verdict[]; tenants: string[] }> {
  const tenants = (await c.query<{ id: string }>('SELECT id::text AS id FROM tenants ORDER BY id')).rows.map((r) => r.id);
  // [2027-01-01 10:56 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: đếm và chẩn đoán trong từng đơn vị (RLS đóng khi thiếu đơn vị).
  let contacts = 0, ledger = 0;
  await eachTenant(c, async (t) => {
    const n = async (table: 'contacts' | 'touch_ledger') => Number((await c.query<{ n: string }>(`SELECT count(*)::text AS n FROM ${table} WHERE tenant_id = $1`, [t])).rows[0]!.n);
    contacts += await n('contacts'); ledger += await n('touch_ledger');
  });
  const out = [v('DATA', tenants.length > 0 && contacts > 0 && ledger > 0, `đơn vị ${tenants.length}, khách ${contacts}, dòng sổ ${ledger} (đều phải > 0; số dòng khớp mốc do lõi đối soát)`)];
  const { diagnoseCare } = await import('../care/diagnose.js');
  const { withTenant } = await import('../with-tenant.js');
  const failed: string[] = [];
  for (const t of tenants) for (const k of (await withTenant(t, () => diagnoseCare(t))).checks) {
    if (!k.ok && k.id.startsWith('SC-CAKE-')) failed.push(`${k.id} đơn vị ${t}: ${k.count} phát hiện`);
  }
  out.push(v('SC-CAKE-2..5', tenants.length > 0 && !failed.length, failed.join('; ') || `đạt cho ${tenants.length} đơn vị`));
  return { out, tenants };
}

/** Vai chạy của app không đọc được dữ liệu của đơn vị khác trên bản khôi phục. */
async function isolation(url: string, c: pg.Client, tenants: string[]): Promise<Verdict> {
  const role = process.env.CAKE_APP_ROLE || 'cake_app';
  await ensureRuntimeRole(url, role);
  const seen = async (tenant: string) => {
    await c.query('BEGIN');
    try {
      await c.query(`SELECT set_config('role', $1, true), set_config('bizcity.tenant_id', $2, true)`, [role, tenant]);
      const r = await c.query<{ own: string; other: string }>('SELECT count(*) FILTER (WHERE tenant_id = $1::bigint)::text AS own, count(*) FILTER (WHERE tenant_id <> $1::bigint)::text AS other FROM contacts', [tenant]);
      return { own: Number(r.rows[0]!.own), other: Number(r.rows[0]!.other) };
    } finally { await c.query('ROLLBACK'); }
  };
  const stranger = String(Number(tenants.at(-1) ?? 0) + 1000);
  let leaked = 0, readable = 0;
  for (const t of [...tenants, stranger]) { const s = await seen(t); leaked += s.other; readable += s.own; }
  return v('ISOLATION', leaked === 0 && readable > 0, `vai ${role}: đọc được ${readable} khách của đúng đơn vị, ${leaked} khách của đơn vị khác`);
}

async function sealedKeys(c: pg.Client, m: SetManifest): Promise<Verdict[]> {
  const problem = keyProblem(m);
  if (problem) return [v('KEY', false, problem)];
  const { open } = await import('../orders/clients.js');
  // [2027-01-01 03:17 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-542: chỉ kiểm khoá còn được dùng (máy kết nối); khoá của đường đơn đã gỡ không còn ai mở.
  const rows: { s: string }[] = [];
  for (const table of ['channel_links']) {
    if (!(await c.query<{ t: string | null }>('SELECT to_regclass($1)::text AS t', [table])).rows[0]!.t) continue;
    await eachTenant(c, async (t) => { rows.push(...(await c.query<{ s: string }>(`SELECT unnest(ARRAY[key_sealed, secret_sealed]) AS s FROM ${table} WHERE tenant_id = $1`, [t])).rows.filter((r) => r.s)); });
  }
  let broken = 0;
  for (const r of rows) try { open(r.s); } catch { broken++; }
  return [v('KEY', true, 'dấu vân khoá khớp'), rows.length ? v('SEALED', broken === 0, `mở được ${rows.length - broken}/${rows.length} khoá đã mã hoá`)
    : { id: 'SEALED', status: 'SKIP', note: 'bản này không có khoá nào được mã hoá' }];
}

function connectorCheck(dump: string, m: SetManifest): Verdict {
  const dbs = (m.connector ?? []).filter((f) => f.path.endsWith('.db'));
  if (!dbs.length) return { id: 'CONNECTOR', status: 'SKIP', note: 'bản này không có CSDL phiên của máy kết nối' };
  const bad = dbs.filter((f) => { try { return !sqliteOk(path.join(connectorDir(dump), f.path)); } catch { return true; } });
  return v('CONNECTOR', !bad.length, bad.length ? `CSDL hỏng: ${bad.map((f) => f.path).join(', ')}` : `${dbs.length} CSDL phiên mở được (integrity_check)`);
}

export async function verifyRestored(url: string, dump: string): Promise<Verdict[]> {
  const m = await readSet(dump);
  const bad = await checkSetContent(path.dirname(dump), dump, m);
  const out: Verdict[] = [v('FILES', !bad.length, bad.length ? `${bad.length} lỗi, đầu tiên: ${bad.slice(0, 3).join(' | ')}` : `${m.files.length} tệp đính kèm có đủ, đúng sha256`), connectorCheck(dump, m)];
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    const b = await businessChecks(c);
    out.push(...b.out, await isolation(url, c, b.tenants), ...await sealedKeys(c, m));
  } finally { await c.end(); }
  return out;
}

if (process.argv[1]?.endsWith('verify-restore.js')) {
  const { DATABASE_URL: url, CAKE_VERIFY_SET: dump } = process.env;
  if (!url || !dump) throw new Error('verify-restore chạy qua "node dist/cli/backup.js drill" (cần DATABASE_URL của CSDL tạm và CAKE_VERIFY_SET).');
  const out = await verifyRestored(url, dump);
  for (const x of out) console.log(`${x.status} ${x.id} — ${x.note}`);
  const { closeDatabase } = await import('@bizcity/server');
  await closeDatabase();
  if (out.some((x) => x.status === 'FAIL')) process.exitCode = 1;
}
