// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 02:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-541: phần đi kèm bản dump của lõi (lõi chỉ sao lưu CSDL): tệp đính kèm theo bảng `files`,
//   dấu vân khoá (HMAC, không bao giờ ghi khoá) và ảnh chụp volume phiên đăng nhập kênh của máy kết nối. Một "bộ" =
//   <prefix>-<giờ UTC>.dump(+.manifest.json) do lõi ghi + <…>.dump.cake.json + <…>.connector/ ; tệp đính kèm nằm chung ở files/<khoá> (khoá không đổi, nội dung không sửa).
import { createHash, createHmac } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { assertKey } from '../storage/keys.js';
import { driverOf } from '../storage/index.js';

export const PREFIX = 'cake';
export const SET_FORMAT = 'cake-backup-set@1';
/** Tên bản dump do lõi đặt: cake-YYYYMMDD-HHMMSS.dump. Mọi thao tác XOÁ chỉ nhận tên khớp khuôn này. */
const DUMP = /^cake-\d{8}-\d{6}\.dump$/;

export type FileEntry = { key: string; driver: 'local' | 's3'; sha256: string; size: number; contentType: string };
export type ConnectorEntry = { path: string; sha256: string; size: number };
export type SetManifest = {
  format: typeof SET_FORMAT; createdAt: string; dump: string;
  keyFingerprint: string; connectorKeyFingerprint: string | null;
  files: FileEntry[]; missing: { key: string; why: string }[];
  connector: ConnectorEntry[] | null;
};

export const sha256Of = (b: Buffer) => createHash('sha256').update(b).digest('hex');
/** Dấu vân của một khoá bí mật: so được "cùng khoá hay không" mà không giữ khoá. */
export const fingerprint = (secret: string) => createHmac('sha256', secret).update('cake-backup@1').digest('hex');

export function secretFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  const k = env.CAKE_SECRET_KEY ?? '';
  if (k.length < 32) throw new Error('CAKE_SECRET_KEY cần ≥ 32 ký tự — sao lưu ghi dấu vân của khoá này để lúc khôi phục biết đúng khoá hay không.');
  return k;
}

/** So dấu vân trong bộ với khoá đang đặt. null = khớp; chuỗi = lý do (không chứa khoá). */
export function keyProblem(m: SetManifest, env: NodeJS.ProcessEnv = process.env): string | null {
  if (fingerprint(secretFromEnv(env)) !== m.keyFingerprint) return 'CAKE_SECRET_KEY không phải khoá đã dùng lúc sao lưu: khoá cửa hàng, khoá máy kết nối và phiên Zalo / Facebook trong bản này không mở được.';
  const c = env.CONNECTOR_ENCRYPTION_KEY ?? '';
  if (m.connectorKeyFingerprint && (!c || fingerprint(c) !== m.connectorKeyFingerprint)) return 'CONNECTOR_ENCRYPTION_KEY không khớp lúc sao lưu: phiên Zalo / Facebook trong bản này không mở được.';
  return null;
}

export const setFile = (dump: string) => `${dump}.cake.json`;
export const connectorDir = (dump: string) => dump.replace(/\.dump$/, '.connector');
export const storedFile = (dir: string, key: string) => path.join(dir, 'files', ...assertKey(key).split('/'));

export async function readSet(dump: string): Promise<SetManifest> {
  let m: SetManifest;
  try { m = JSON.parse(await readFile(setFile(dump), 'utf8')) as SetManifest; } catch {
    throw new Error(`Bộ sao lưu thiếu tệp ${path.basename(setFile(dump))} (chép thiếu, hoặc lần sao lưu đó chưa xong).`);
  }
  if (m.format !== SET_FORMAT) throw new Error(`Định dạng bộ sao lưu lạ: ${String(m.format)}`);
  return m;
}

/** Các bộ trong thư mục (đường dẫn bản dump), cũ → mới; `complete` = đã có tệp .cake.json. */
export async function listSets(dir: string): Promise<{ dump: string; complete: boolean }[]> {
  const names = new Set(await readdir(dir).catch(() => [] as string[]));
  return [...names].filter((n) => DUMP.test(n)).sort().map((n) => ({ dump: path.join(dir, n), complete: names.has(setFile(n)) }));
}

async function removeSet(dump: string): Promise<void> {
  if (!DUMP.test(path.basename(dump))) return;
  for (const f of [dump, `${dump}.manifest.json`, setFile(dump)]) await rm(f, { force: true });
  await rm(connectorDir(dump), { recursive: true, force: true });
}
export const discardSet = removeSet;

/**
 * Giữ `keep` bộ ĐẦY ĐỦ mới nhất; xoá bộ cũ hơn và bộ dở dang cũ hơn bộ đầy đủ mới nhất. Chỉ gọi sau khi một bộ mới đã xong,
 * nên sao lưu hỏng nhiều ngày không làm mất các bản tốt. files/ không dọn: Cake không xoá nội dung tệp (chỉ đánh dấu gỡ).
 */
export async function prune(dir: string, keep: number): Promise<string[]> {
  if (!Number.isInteger(keep) || keep < 1) throw new Error(`số bản giữ phải là số nguyên ≥ 1 (đang là ${keep})`);
  const sets = await listSets(dir);
  const complete = sets.filter((s) => s.complete);
  const newest = complete.at(-1)?.dump;
  if (!newest) return [];
  const kept = new Set(complete.slice(-keep).map((s) => s.dump));
  const gone = sets.filter((s) => !kept.has(s.dump) && (s.complete || s.dump < newest)).map((s) => s.dump);
  for (const d of gone) await removeSet(d);
  return gone;
}

type FileRow = { driver: 'local' | 's3'; storage_key: string; sha256: string; size_bytes: string; content_type: string };

// [2027-01-01 10:56 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: CLI nối CSDL bằng pg trần. Chủ CSDL không phải siêu người dùng (PostgreSQL thuê ngoài) chịu RLS đóng ⇒ đọc / ghi thiếu đơn vị ra 0 dòng
//   mà không báo lỗi (bản sao thiếu tệp). Đi từng đơn vị; câu truy vấn vẫn PHẢI lọc tenant_id (siêu người dùng bỏ qua RLS ⇒ không lọc là lặp dòng).
export async function eachTenant(c: pg.Client, fn: (tenantId: string) => Promise<void>): Promise<void> {
  const { rows } = await c.query<{ id: string }>('SELECT id::text AS id FROM tenants ORDER BY id');
  for (const { id } of rows) {
    await c.query(`SELECT set_config('bizcity.tenant_id', $1, false)`, [id]);
    await fn(id);
  }
  await c.query(`SELECT set_config('bizcity.tenant_id', '', false)`);
}

/** Chép mọi tệp bảng `files` nhắc tới (kể cả đã gỡ) vào files/; tệp đã có và đúng cỡ thì thôi. Thiếu / sai băm ⇒ ghi vào `missing`. */
export async function backupFiles(dir: string, databaseUrl: string): Promise<Pick<SetManifest, 'files' | 'missing'>> {
  const c = new pg.Client({ connectionString: databaseUrl });
  await c.connect();
  const rows: FileRow[] = [];
  try {
    await eachTenant(c, async (t) => { rows.push(...(await c.query<FileRow>('SELECT driver, storage_key, sha256, size_bytes::text, content_type FROM files WHERE tenant_id = $1 ORDER BY file_id', [t])).rows); });
  } finally { await c.end(); }
  const files: FileEntry[] = [], missing: SetManifest['missing'] = [];
  for (const r of rows) {
    const entry = { key: r.storage_key, driver: r.driver, sha256: r.sha256, size: Number(r.size_bytes), contentType: r.content_type };
    const dest = storedFile(dir, r.storage_key);
    if ((await stat(dest).catch(() => null))?.size === entry.size) { files.push(entry); continue; }
    const driver = await driverOf(r.driver);
    const data = driver ? await driver.get(r.storage_key) : null;
    if (!data) missing.push({ key: r.storage_key, why: driver ? 'không còn trong bộ lưu' : `bộ lưu "${r.driver}" đang tắt` });
    else if (sha256Of(data) !== r.sha256) missing.push({ key: r.storage_key, why: 'nội dung không khớp băm đã ghi' });
    else {
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, data);
      files.push(entry);
    }
  }
  return { files, missing };
}

/** Mọi tệp thường dưới `root` (đường dẫn tương đối, dấu /). Bỏ liên kết mềm. */
async function walk(root: string, rel = ''): Promise<string[]> {
  const out: string[] = [];
  for (const it of await readdir(path.join(root, rel), { withFileTypes: true })) {
    const p = rel ? `${rel}/${it.name}` : it.name;
    if (it.isDirectory()) out.push(...await walk(root, p));
    else if (it.isFile()) out.push(p);
  }
  return out.sort();
}

type Sqlite = { DatabaseSync: new (file: string) => { exec(sql: string): void; prepare(sql: string): { run(...a: unknown[]): unknown; all(): Record<string, unknown>[] }; close(): void } };
function sqlite(): Sqlite {
  const m = (process as unknown as { getBuiltinModule?: (n: string) => Sqlite | undefined }).getBuiltinModule?.('node:sqlite');
  if (!m) throw new Error('Node này không có node:sqlite (cần Node ≥ 22.13) — không chụp được CSDL của máy kết nối.');
  return m;
}
function withSqlite<T>(file: string, fn: (db: InstanceType<Sqlite['DatabaseSync']>) => T): T {
  const db = new (sqlite().DatabaseSync)(file);
  try { db.exec('PRAGMA busy_timeout = 10000'); return fn(db); } finally { db.close(); }
}
export const sqliteOk = (file: string) => withSqlite(file, (db) => db.prepare('PRAGMA integrity_check').all()[0]?.integrity_check === 'ok');

/**
 * Chụp volume của máy kết nối vào `dest`: CSDL SQLite (đang chạy, chế độ WAL) chụp bằng VACUUM INTO để nhất quán, tệp khác chép nguyên.
 * null khi không có volume (bản cài không dùng máy kết nối đi kèm).
 */
export async function snapshotConnector(source: string, dest: string): Promise<ConnectorEntry[] | null> {
  if (!(await stat(source).catch(() => null))?.isDirectory()) return null;
  // nhật ký của máy kết nối không phải phiên đăng nhập và có thể chứa dữ liệu khách ⇒ không chép
  const names = (await walk(source)).filter((n) => !n.startsWith('logs/') && !/\.db-(wal|shm|journal)$/.test(n));
  const out: ConnectorEntry[] = [];
  for (const n of names) {
    const to = path.join(dest, n);
    await mkdir(path.dirname(to), { recursive: true });
    if (n.endsWith('.db')) withSqlite(path.join(source, n), (db) => db.prepare('VACUUM INTO ?').run(to));
    else await copyFile(path.join(source, n), to);
    const data = await readFile(to);
    out.push({ path: n, sha256: sha256Of(data), size: data.length });
  }
  return out;
}

/** Tệp của bộ (files/ + ảnh chụp máy kết nối) có đủ và đúng băm không; trả danh sách lỗi. */
export async function checkSetContent(dir: string, dump: string, m: SetManifest): Promise<string[]> {
  const bad: string[] = m.missing.map((x) => `tệp thiếu từ lúc sao lưu: ${x.key} (${x.why})`);
  const same = async (file: string, sha: string, label: string) => {
    const data = await readFile(file).catch(() => null);
    if (!data) bad.push(`${label}: không có trong bản sao`);
    else if (sha256Of(data) !== sha) bad.push(`${label}: nội dung đã đổi (sai băm)`);
  };
  for (const f of m.files) await same(storedFile(dir, f.key), f.sha256, `tệp ${f.key}`);
  for (const f of m.connector ?? []) await same(path.join(connectorDir(dump), f.path), f.sha256, `máy kết nối ${f.path}`);
  return bad;
}
