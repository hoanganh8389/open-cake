#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-17 12:25 AM Johnny Chu - Chu Hoàng Anh] STAB-INHERIT (One Silk golden case, app B) — cổng kế thừa của open-cake: chạy bất biến SI-02 của lõi trên
//   action của app với lõi GHIM, ghi lượt vào sổ bằng chứng của app (@bizcity/testing/evidence ⇒ run_id thật). Không tải mã từ thư viện, không chép test lõi.
//   Lõi ghim: phiên bản + sha256 artifact dist/core/actions.js (đọc qua require.resolve từ apps/api, đúng bản app dùng).
//   pnpm: tệp trong node_modules/.pnpm có thể là HARD LINK vào kho pnpm dùng chung ⇒ --fake-regression KHÔNG ghi đè tại chỗ: ghi tệp mới rồi rename đè đường dẫn
//   (inode mới, kho chung không đổi); trả lại cũng bằng tệp mới + rename, rồi kiểm băm.
//
//   TEST_DATABASE_URL=postgres://…/cake_test node tools/stab-inherit.mjs                    cổng; thoát 1 nếu đỏ
//   TEST_DATABASE_URL=postgres://…/cake_test node tools/stab-inherit.mjs --fake-regression  bỏ kiểm quyền TẠM ⇒ cổng phải đỏ; chỉ trên máy / CSDL thử
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { recordCommand } from '@bizcity/testing/evidence';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(path.join(ROOT, 'apps', 'api', 'package.json'));
const ARTIFACT = req.resolve('@bizcity/platform/core/actions');
const CORE_PKG = path.join(ARTIFACT, '..', '..', '..', 'package.json');
const TEST = 'apps/api/test/stab-inherit-si02.test.ts';
const CHECK = 'if (!auth.permissions.has(def.permission))';
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
/** Thay nội dung bằng tệp mới + rename (không ghi vào inode cũ có thể là hard link của kho pnpm). */
const replace = (file, text) => { const tmp = `${file}.stab-${process.pid}.tmp`; writeFileSync(tmp, text); renameSync(tmp, file); };

export function pin() {
  const version = JSON.parse(readFileSync(CORE_PKG, 'utf8')).version;
  return { package: '@bizcity/platform', version, artifact: 'dist/core/actions.js', artifact_sha256: sha(ARTIFACT) };
}

async function gate(label) {
  const dir = mkdtempSync(path.join(tmpdir(), 'stab-cake-'));
  const junit = path.join(dir, 'junit.xml');
  try {
    const p = pin();
    const res = await recordCommand({
      argv: [process.execPath, path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', TEST, '--reporter=junit', `--outputFile=${junit}`],
      cwd: ROOT, root: path.join(ROOT, '.bizcity', 'evidence'), repo: 'open-cake', kind: 'conformance',
      scope: { mode: 'partial', name: `stab-inherit:si02${label ? `:${label}` : ''}`, checks: ['trust.authorization'] },
      reportFile: junit, toolVersion: 'stab-inherit@0.1.0', coreVersion: p.version, echo: false,
    });
    return { ...res, pin: p };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (!process.env.TEST_DATABASE_URL) { console.log('✗ cần TEST_DATABASE_URL (CSDL thử, tên chứa "test") — không có thì test bỏ qua, cổng không có nghĩa'); process.exit(2); }
  if (!existsSync(ARTIFACT)) { console.log('✗ chưa cài lõi ghim — chạy pnpm install'); process.exit(2); }
  const show = (r) => `lượt ${r.run_id} ${r.status}${r.counts ? ` · ${JSON.stringify(r.counts)}` : ''}${r.reason ? ` · ${r.reason.code}` : ''}`;
  if (!process.argv.includes('--fake-regression')) {
    const r = await gate('');
    const ran = (r.counts?.passed ?? 0) > 0 && (r.counts?.skipped ?? 0) === 0;
    console.log(`lõi ghim ${r.pin.package}@${r.pin.version} · artifact ${r.pin.artifact_sha256.slice(0, 16)} · ${show(r)}${ran ? '' : ' · CA BỊ BỎ QUA — không phải đạt'}`);
    process.exit(r.status === 'PASS' && ran && !r.evidenceError ? 0 : 1);
  }
  const src = readFileSync(ARTIFACT, 'utf8');
  if (src.split(CHECK).length !== 2) { console.log(`✗ không thấy đúng một chỗ kiểm quyền "${CHECK}" trong lõi ghim — đổi điểm vá`); process.exit(2); }
  const original = sha(ARTIFACT);
  let r;
  try {
    replace(ARTIFACT, src.replace(CHECK, 'if (false && !auth.permissions.has(def.permission))'));
    r = await gate('fake-regression');
  } finally {
    replace(ARTIFACT, src);
  }
  const restored = sha(ARTIFACT) === original;
  const caught = r.status === 'FAIL';
  console.log(`hồi quy giả (bỏ kiểm quyền trong runAction): ${show(r)} — ${caught ? 'CỔNG BẮT ĐƯỢC' : 'CỔNG LỌT'} · lõi trả về nguyên: ${restored ? 'có' : 'KHÔNG'}`);
  process.exit(caught && restored ? 0 : 1);
}
