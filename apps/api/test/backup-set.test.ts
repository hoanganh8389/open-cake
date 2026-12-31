// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:45 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-540/541: dọn bộ cũ, dấu khoá, ảnh chụp phiên máy kết nối, phát hiện tệp hỏng. Không cần Postgres.
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkSetContent, connectorDir, fingerprint, keyProblem, listSets, prune, SET_FORMAT, setFile, sha256Of, snapshotConnector, sqliteOk, storedFile, type SetManifest } from '../src/cli/backup-set.js';

const KEY = 'khoa-thu-sao-luu-0123456789abcdef0123';
let dir = '';
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), 'cake-backup-')); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const manifest = (o: Partial<SetManifest> = {}): SetManifest => ({ format: SET_FORMAT, createdAt: new Date().toISOString(), dump: 'x', keyFingerprint: fingerprint(KEY), connectorKeyFingerprint: null, files: [], missing: [], connector: null, ...o });
const name = (day: number) => `cake-202701${String(day).padStart(2, '0')}-000000.dump`;
async function makeSet(day: number, complete = true) {
  const dump = path.join(dir, name(day));
  await writeFile(dump, 'd'); await writeFile(`${dump}.manifest.json`, '{}');
  if (complete) await writeFile(setFile(dump), JSON.stringify(manifest()));
  await mkdir(connectorDir(dump), { recursive: true });
}

describe('dọn bộ sao lưu', () => {
  it('giữ N bộ đầy đủ mới nhất; bộ dở dang cũ bị dọn, bộ dở dang mới hơn thì để; tệp lạ không bị đụng', async () => {
    await makeSet(1); await makeSet(2, false); await makeSet(3); await makeSet(4); await makeSet(5, false);
    await writeFile(path.join(dir, 'ghi-chu.txt'), 'của chủ');
    await prune(dir, 2);
    expect((await listSets(dir)).map((s) => path.basename(s.dump))).toEqual([name(3), name(4), name(5)]);
    const left = await readdir(dir);
    expect(left).toContain('ghi-chu.txt');
    expect(left.some((n) => n.startsWith('cake-20270101') || n.startsWith('cake-20270102'))).toBe(false);
  });
  it('chưa có bộ đầy đủ nào ⇒ không xoá gì; keep sai ⇒ từ chối', async () => {
    await makeSet(1, false);
    expect(await prune(dir, 1)).toEqual([]);
    await expect(prune(dir, 0)).rejects.toThrow(/≥ 1/);
  });
});

describe('dấu khoá', () => {
  it('đúng khoá ⇒ null; sai khoá ⇒ nói rõ, không lộ khoá; dấu không chứa khoá', () => {
    expect(keyProblem(manifest(), { CAKE_SECRET_KEY: KEY })).toBeNull();
    const other = 'khoa-khac-0123456789abcdef0123456789';
    const why = keyProblem(manifest(), { CAKE_SECRET_KEY: other });
    expect(why).toMatch(/CAKE_SECRET_KEY không phải khoá/);
    expect(why).not.toContain(other);
    expect(fingerprint(KEY)).not.toContain(KEY);
  });
  it('CONNECTOR_ENCRYPTION_KEY đặt tay phải khớp', () => {
    const m = manifest({ connectorKeyFingerprint: fingerprint('a'.repeat(64)) });
    expect(keyProblem(m, { CAKE_SECRET_KEY: KEY })).toMatch(/CONNECTOR_ENCRYPTION_KEY/);
    expect(keyProblem(m, { CAKE_SECRET_KEY: KEY, CONNECTOR_ENCRYPTION_KEY: 'a'.repeat(64) })).toBeNull();
  });
});

describe('phiên máy kết nối và tệp đính kèm', () => {
  it('chụp CSDL SQLite đang mở (WAL) thành bản đọc được; bỏ nhật ký; sửa một byte ⇒ kiểm đỏ', async () => {
    const { DatabaseSync } = (process as unknown as { getBuiltinModule(n: string): { DatabaseSync: new (f: string) => { exec(s: string): void; close(): void } } }).getBuiltinModule('node:sqlite');
    const source = path.join(dir, 'volume');
    await mkdir(path.join(source, 'logs'), { recursive: true });
    await mkdir(path.join(source, 'accounts', '1'), { recursive: true });
    await writeFile(path.join(source, 'logs', 'a.log'), 'nhật ký');
    await writeFile(path.join(source, 'accounts', '1', 'phien.json'), '{}');
    const live = new DatabaseSync(path.join(source, 'zalo-agent.db'));
    live.exec("PRAGMA journal_mode = WAL; CREATE TABLE t(a); INSERT INTO t VALUES (1)");
    const dump = path.join(dir, name(1));
    const connector = await snapshotConnector(source, connectorDir(dump));
    live.close();
    expect(connector!.map((f) => f.path)).toEqual(['accounts/1/phien.json', 'zalo-agent.db']);
    expect(sqliteOk(path.join(connectorDir(dump), 'zalo-agent.db'))).toBe(true);

    const data = Buffer.from('ảnh'), key = 'cake/sites/_default/chat/1/2027/01/a.png';
    await mkdir(path.dirname(storedFile(dir, key)), { recursive: true });
    await writeFile(storedFile(dir, key), data);
    const m = manifest({ connector, files: [{ key, driver: 'local', sha256: sha256Of(data), size: data.length, contentType: 'image/png' }] });
    expect(await checkSetContent(dir, dump, m)).toEqual([]);
    await writeFile(storedFile(dir, key), Buffer.concat([await readFile(storedFile(dir, key)), Buffer.from('x')]));
    await rm(path.join(connectorDir(dump), 'accounts', '1', 'phien.json'));
    const bad = await checkSetContent(dir, dump, m);
    expect(bad).toHaveLength(2);
    expect(bad[0]).toMatch(/sai băm/);
    expect(bad[1]).toMatch(/không có trong bản sao/);
  });
  it('không có volume ⇒ null; khoá tệp thoát thư mục ⇒ từ chối', async () => {
    expect(await snapshotConnector(path.join(dir, 'khong-co'), path.join(dir, 'x'))).toBeNull();
    expect(() => storedFile(dir, 'cake/../../etc')).toThrow(/khoá tệp không hợp lệ/);
  });
});
