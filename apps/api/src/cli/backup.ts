// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 02:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-540/541/542: lệnh sao lưu của bản cài (dịch vụ compose `backup`). CSDL dùng đúng sao lưu của lõi
//   (createBackup / checkBackup / verifyBackup / restoreInstance của @bizcity/server); ở đây chỉ thêm tệp, dấu khoá, phiên máy kết nối (backup-set.ts) và móc nghiệp vụ.
//   node dist/cli/backup.js run | loop | status | check [tệp] | drill [tệp] | restore <tệp|--latest> [--with-channel-sessions]
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { checkBackup, closeDatabase, createBackup, restoreInstance, verifyBackup } from '@bizcity/server';
import { driverOf } from '../storage/index.js';
import { backupFiles, checkSetContent, connectorDir, discardSet, eachTenant, fingerprint, keyProblem, listSets, PREFIX, prune, readSet, secretFromEnv, SET_FORMAT, setFile, sha256Of, snapshotConnector, storedFile, type SetManifest } from './backup-set.js';

const HOUR = 3_600_000;
const num = (s: string | undefined, d: number) => (s && Number.isFinite(Number(s)) && Number(s) > 0 ? Number(s) : d);
export const config = (env: NodeJS.ProcessEnv = process.env) => ({
  dir: path.resolve(env.CAKE_BACKUP_DIR || '/backups'), keep: Math.floor(num(env.CAKE_BACKUP_KEEP, 14)), connector: path.resolve(env.CAKE_CONNECTOR_DATA || '/connector'),
  everyMs: num(env.CAKE_BACKUP_EVERY_HOURS, 24) * HOUR, drillMs: num(env.CAKE_BACKUP_DRILL_DAYS, 7) * 24 * HOUR,
});
type Config = ReturnType<typeof config>;
const databaseUrl = () => { const u = process.env.DATABASE_URL; if (!u) throw new Error('Thiếu DATABASE_URL'); return u; };
const writeJson = (file: string, x: unknown) => writeFile(file, JSON.stringify(x, null, 2) + '\n', { mode: 0o600 });

/** Một bộ sao lưu đầy đủ. Lỗi giữa chừng ⇒ bỏ bộ dở, giữ nguyên các bộ cũ. Thiếu tệp đính kèm ⇒ bộ vẫn giữ, `missing` không rỗng. */
export async function runBackup(cfg: Config = config()) {
  const secret = secretFromEnv();
  // keep rất lớn: việc dọn do prune() làm SAU khi cả bộ xong (lõi dọn ngay khi dump xong sẽ xoá bản tốt dù phần tệp hỏng).
  const r = await createBackup({ dir: cfg.dir, prefix: PREFIX, keep: Number.MAX_SAFE_INTEGER });
  try {
    const connector = await snapshotConnector(cfg.connector, connectorDir(r.file));
    const c = process.env.CONNECTOR_ENCRYPTION_KEY;
    const m: SetManifest = {
      format: SET_FORMAT, createdAt: r.manifest.createdAt, dump: path.basename(r.file), keyFingerprint: fingerprint(secret), connectorKeyFingerprint: c ? fingerprint(c) : null,
      ...await backupFiles(cfg.dir, databaseUrl()), connector,
    };
    await writeJson(setFile(r.file), m);
    const removed = await prune(cfg.dir, cfg.keep);
    return { file: r.file, rows: Object.values(r.manifest.rows).reduce((a, n) => a + n, 0), files: m.files.length, missing: m.missing, connector: connector?.length ?? null, removed: removed.length };
  } catch (e) {
    await discardSet(r.file);
    throw e;
  }
}

async function latest(cfg: Config): Promise<string> {
  const last = (await listSets(cfg.dir)).filter((s) => s.complete).at(-1);
  if (!last) throw new Error(`Chưa có bộ sao lưu nào trong ${cfg.dir}`);
  return last.dump;
}
const pick = async (cfg: Config, arg: string | undefined) => (!arg || arg === '--latest' ? latest(cfg) : path.resolve(cfg.dir, arg));

/** Kiểm không cần CSDL: bản dump đúng manifest, tệp + phiên đủ và đúng băm, khoá khớp. */
export async function checkSet(dump: string) {
  const d = await checkBackup(dump);
  const m = await readSet(dump);
  const problems = await checkSetContent(path.dirname(dump), dump, m);
  const key = keyProblem(m);
  return { file: dump, tables: d.tables, rows: d.rows, files: m.files.length, problems: key ? [key, ...problems] : problems };
}

/** Diễn tập: khôi phục vào CSDL tạm (lõi đối soát rồi xoá), chạy verify-restore.js trên đó. CSDL đang chạy không bị đụng. */
export async function drill(cfg: Config, dump: string) {
  process.env.CAKE_VERIFY_SET = dump;
  const hook = fileURLToPath(new URL('./verify-restore.js', import.meta.url));
  let result: { ok: boolean; lines: string[] };
  try {
    const r = await verifyBackup({ file: dump, adminUrl: databaseUrl(), verify: { command: `"${process.execPath}" --conditions=cake-dist "${hook}"` } });
    result = { ok: r.verify.exitCode === 0, lines: [`PASS RESTORE — ${r.restoredTables} bảng, ${r.restoredRows} dòng khớp manifest`, ...r.verify.tail] };
  } catch (e) {
    result = { ok: false, lines: [`FAIL RESTORE — ${e instanceof Error ? e.message : String(e)}`] };
  }
  const report = { at: new Date().toISOString(), set: path.basename(dump), ...result };
  await writeJson(path.join(cfg.dir, 'last-drill.json'), report);
  return report;
}

type DrillReport = Awaited<ReturnType<typeof drill>>;
const lastDrill = async (cfg: Config): Promise<DrillReport | null> => readFile(path.join(cfg.dir, 'last-drill.json'), 'utf8').then((s) => JSON.parse(s) as DrillReport, () => null);

/** Sức khoẻ cho HEALTHCHECK: bộ mới nhất còn mới, không thiếu tệp, diễn tập gần nhất không đỏ. */
export async function status(cfg: Config = config(), now = Date.now()) {
  const problems: string[] = [];
  const last = (await listSets(cfg.dir)).filter((s) => s.complete).at(-1);
  if (!last) problems.push('chưa có bộ sao lưu nào');
  else {
    const m = await readSet(last.dump);
    if (now - Date.parse(m.createdAt) > cfg.everyMs + 2 * HOUR) problems.push(`bộ mới nhất đã cũ (${m.createdAt})`);
    if (m.missing.length) problems.push(`bộ mới nhất thiếu ${m.missing.length} tệp đính kèm`);
  }
  const d = await lastDrill(cfg);
  if (d && !d.ok) problems.push(`diễn tập khôi phục ${d.at} KHÔNG ĐẠT`);
  return { ok: !problems.length, latest: last ? path.basename(last.dump) : null, drill: d ? { at: d.at, ok: d.ok } : null, problems };
}

/** Một lượt của vòng lặp: đến hạn thì sao lưu, đến hạn thì diễn tập. */
export async function tick(cfg: Config, log: (m: string) => void, now = Date.now()) {
  const last = (await listSets(cfg.dir)).filter((s) => s.complete).at(-1);
  if (!last || now - Date.parse((await readSet(last.dump)).createdAt) >= cfg.everyMs) {
    const r = await runBackup(cfg);
    log(`Đã sao lưu ${path.basename(r.file)}: ${r.rows} dòng, ${r.files} tệp, phiên máy kết nối ${r.connector ?? 'không có'}, dọn ${r.removed} bộ cũ`);
    for (const x of r.missing) log(`FAIL thiếu tệp đính kèm ${x.key}: ${x.why}`);
  }
  const d = await lastDrill(cfg);
  if (!d || now - Date.parse(d.at) >= cfg.drillMs) {
    const r = await drill(cfg, await latest(cfg));
    log(`Diễn tập khôi phục ${r.set}: ${r.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}`);
    for (const line of r.lines) log(line);
  }
}

/**
 * Lệnh ra kênh còn "queued" trong bản sao có thể đã gửi sau lúc sao lưu; vòng gửi lại sẽ gửi lần nữa. Sau khôi phục: bỏ cuộc, tin thành
 * "chưa rõ đã gửi" — nhân viên xem rồi tự bấm gửi lại (R-CAKE-SEND-2).
 */
export async function quarantineQueued(url: string): Promise<number> {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    await c.query('BEGIN');
    let n = 0;
    // [2027-01-01 10:56 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: từng đơn vị (RLS đóng khi thiếu đơn vị).
    await eachTenant(c, async (t) => {
      await c.query(`UPDATE messages m SET delivery = 'unknown' FROM channel_commands q WHERE m.tenant_id = $1 AND q.state = 'queued' AND q.tenant_id = m.tenant_id AND q.message_id = m.message_id AND m.delivery = 'accepted'`, [t]);
      n += (await c.query(`UPDATE channel_commands SET state = 'given_up', last_error = 'khôi phục từ bản sao lưu: chưa rõ đã gửi', done_at = now() WHERE tenant_id = $1 AND state = 'queued'`, [t])).rowCount ?? 0;
    });
    await c.query('COMMIT');
    return n;
  } finally { await c.end(); }
}

/** Trả tệp đính kèm về đúng bộ lưu đã ghi trong dòng `files`. */
async function restoreFiles(dir: string, m: SetManifest): Promise<number> {
  let n = 0;
  for (const f of m.files) {
    const driver = await driverOf(f.driver);
    if (!driver) throw new Error(`Bộ lưu "${f.driver}" đang tắt — đặt lại STORAGE_* như bản cũ rồi chạy lại.`);
    if ((await driver.head(f.key))?.size === f.size) continue;
    const data = await readFile(storedFile(dir, f.key));
    if (sha256Of(data) !== f.sha256) throw new Error(`Tệp trong bản sao đã đổi: ${f.key}`);
    await driver.put(f.key, data, f.contentType);
    n++;
  }
  return n;
}

async function restoreSessions(cfg: Config, dump: string, m: SetManifest): Promise<number> {
  if (!m.connector?.length) return 0;
  const used = await readdir(cfg.connector).catch(() => [] as string[]);
  if (used.some((x) => x.endsWith('.db'))) throw new Error('Volume của máy kết nối đã có dữ liệu — không ghi đè phiên đang dùng.');
  for (const f of m.connector) {
    const to = path.join(cfg.connector, f.path);
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(path.join(connectorDir(dump), f.path), to);
  }
  return m.connector.length;
}

/** Khôi phục thật vào CSDL TRỐNG của DATABASE_URL. Phiên kênh chỉ trả lại khi được yêu cầu (xem docs/ops). */
export async function restore(cfg: Config, dump: string, o: { sessions: boolean }) {
  const c = await checkSet(dump);
  if (c.problems.length) throw new Error(`Không khôi phục — bộ sao lưu có vấn đề:\n  ${c.problems.slice(0, 10).join('\n  ')}`);
  const m = await readSet(dump);
  const r = await restoreInstance({ file: dump });
  const quarantined = await quarantineQueued(databaseUrl());
  const files = await restoreFiles(cfg.dir, m);
  const sessions = o.sessions ? await restoreSessions(cfg, dump, m) : 0;
  return { tables: r.restoredTables, rows: r.restoredRows, files, sessions, quarantined };
}

async function loop(cfg: Config, log: (m: string) => void): Promise<never> {
  for (;;) {
    let wait = 5 * 60_000;
    // lỗi ⇒ chờ 1 giờ: thử lại dồn dập chỉ làm đầy đĩa và nhật ký
    try { await tick(cfg, log); } catch (e) { wait = HOUR; log(`FAIL sao lưu: ${e instanceof Error ? e.message : String(e)}`); }
    await new Promise((r) => setTimeout(r, wait));
  }
}

export async function main(argv: string[], log: (m: string) => void = console.log): Promise<number> {
  const [cmd, ...rest] = argv;
  const cfg = config();
  const arg = rest.find((a) => a === '--latest' || !a.startsWith('--'));
  await mkdir(cfg.dir, { recursive: true });
  if (cmd === 'loop') {
    for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, () => process.exit(0));
    return loop(cfg, log);
  }
  if (cmd === 'run') { const r = await runBackup(cfg); log(JSON.stringify(r)); return r.missing.length ? 1 : 0; }
  if (cmd === 'status') { const r = await status(cfg); log(JSON.stringify(r)); return r.ok ? 0 : 1; }
  if (cmd === 'check') { const r = await checkSet(await pick(cfg, arg)); log(JSON.stringify(r)); return r.problems.length ? 1 : 0; }
  if (cmd === 'drill') { const r = await drill(cfg, await pick(cfg, arg)); for (const x of r.lines) log(x); log(`Diễn tập ${r.set}: ${r.ok ? 'ĐẠT' : 'KHÔNG ĐẠT'}`); return r.ok ? 0 : 1; }
  if (cmd === 'restore' && arg) {
    if (!(await stat(await pick(cfg, arg)).catch(() => null))) throw new Error('Không có tệp sao lưu đó.');
    const r = await restore(cfg, await pick(cfg, arg), { sessions: rest.includes('--with-channel-sessions') });
    log(JSON.stringify(r));
    log('Xong. Tiếp theo: docker compose up -d (job db-migrate cấp lại quyền cho vai ứng dụng và khoá máy kết nối).');
    return 0;
  }
  log('Dùng: backup.js run | loop | status | check [tệp] | drill [tệp] | restore <tệp|--latest> [--with-channel-sessions]');
  return 2;
}

if (process.argv[1]?.endsWith('backup.js')) {
  process.exitCode = await main(process.argv.slice(2)).catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); return 1; });
  await closeDatabase().catch(() => undefined); // nuot-loi: lệnh chưa mở pool thì không có gì để đóng
}
