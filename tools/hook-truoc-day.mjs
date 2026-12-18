#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer app
// [2026-12-16 08:19 PM Johnny Chu - Chu Hoàng Anh] open-silk PHASE-009 UIU-06b — hook pre-push của open-cake: bọc mỏng quanh `bizcity-evidence gate` (@bizcity/testing ≥ 0.9.4).
//   node tools/hook-truoc-day.mjs           # .githooks/pre-push gọi: Lint (chỉ báo) rồi so vitest với điểm rẽ khỏi origin/main theo từng ca
//   node tools/hook-truoc-day.mjs --cai     # pnpm hooks:cai — đặt core.hooksPath=.githooks CHO REPO NÀY (không đụng cấu hình git toàn cục);
//                                           #   repo đã có hooksPath hoặc hook pre-push riêng ⇒ không ghi đè, in cách gọi tay
//   Thoát: 0 cho đẩy (CLEAR, hoặc UNKNOWN / thiếu công cụ — in rõ là CHƯA ĐẠT) · 1 chặn (REGRESSION: ca mới hỏng do nhánh này; ca hỏng sẵn trên main không tính).
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JUNIT = '.bizcity/junit/vitest.xml';
const TEST = ['pnpm', 'exec', 'vitest', 'run', '--reporter=default', '--reporter=junit', `--outputFile.junit=${JUNIT}`];
const EV = path.join(ROOT, 'node_modules', '@bizcity', 'testing', 'bin', 'bizcity-evidence.mjs');
// [2026-12-18 01:28 PM Johnny Chu - Chu Hoàng Anh] open-silk PHASE-009 UIU-07b — siêu dữ liệu migration theo bản (bizcity migrate meta, @bizcity/cli ≥ 0.9.5): CHỈ BÁO như Lint
const CLI = path.join(ROOT, 'node_modules', '@bizcity', 'cli', 'bin', 'bizcity.mjs');
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', windowsHide: true, ...opts });
const git = (...args) => { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true }); return r.status === 0 ? r.stdout.trim() : null; };

function install() {
  const own = git('config', '--local', '--get', 'core.hooksPath');
  const hook = git('rev-parse', '--git-path', 'hooks/pre-push');
  const hookFile = hook ? path.resolve(ROOT, hook) : null;
  if (own && own !== '.githooks') return console.log(`hooks: repo đã đặt core.hooksPath=${own} — không ghi đè. Gọi \`node tools/hook-truoc-day.mjs\` từ hook pre-push của bạn.`);
  if (!own && hookFile && existsSync(hookFile) && !readFileSync(hookFile, 'utf8').includes('hook-truoc-day.mjs')) return console.log(`hooks: đã có ${hook} — không ghi đè. Thêm dòng \`node tools/hook-truoc-day.mjs || exit 1\` vào hook đó.`);
  git('config', '--local', 'core.hooksPath', '.githooks');
  console.log('hooks: core.hooksPath=.githooks (chỉ repo này). Bỏ: git config --local --unset core.hooksPath');
}

function prePush() {
  console.log('── OpenSilk Lint (chỉ báo, không chặn)');
  run(process.execPath, ['tools/kiem-lint.mjs', '--changed', 'origin/main']);
  console.log('── Migration theo bản (chỉ báo, không chặn): db/migrations/migrations.meta.json — tệp mới: pnpm kiem:migration --write --since <bản sắp phát hành>');
  if (existsSync(CLI)) run(process.execPath, [CLI, 'migrate', 'meta', '--dir', 'db/migrations']);
  else console.log('migrate meta: BỎ QUA (không phải đạt) — chưa có @bizcity/cli ≥ 0.9.5; chạy pnpm install');
  console.log('── vitest: nhánh này ↔ điểm rẽ khỏi origin/main, theo từng ca (bizcity-evidence gate)');
  if (!existsSync(EV)) { console.log('gate: BỎ QUA (không phải đạt) — chưa có @bizcity/testing ≥ 0.9.4; chạy pnpm install'); return 0; }
  const r = run(process.execPath, [EV, 'gate', '--base', 'origin/main', '--name', 'vitest', '--report-file', JUNIT,
    '--setup', 'pnpm install --frozen-lockfile --prefer-offline', '--', ...TEST], { shell: false });
  if (r.status === 1) { console.log('CHẶN — có ca MỚI hỏng do nhánh này (NEW ở trên). Sửa rồi đẩy lại; ca hỏng sẵn trên main (EXISTING) không tính.'); return 1; }
  if (r.status !== 0) console.log('gate: UNKNOWN — không so được (xem lý do "?" ở trên). Cho đẩy, nhưng CHƯA ĐẠT; ghi vào PR.');
  return 0;
}

process.exit(process.argv.includes('--cai') ? (install(), 0) : prePush());
