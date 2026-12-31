#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer app
// [2027-01-01 03:02 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-550: bảng điểm chức năng chăm sóc TÍNH từ kết quả test, không nhập tay.
//   docs/scoreboard/care-capabilities.json  chức năng + ca test chứng minh từng mức (người sửa; KHÔNG có trường điểm)
//   docs/scoreboard/care-evidence.json      kết quả từng ca của lượt chạy (script ghi: --record)
//   docs/scoreboard/CARE-SCOREBOARD.md      bảng sinh ra (script ghi: --write)
//   node tools/care-scoreboard.mjs --record <junit.xml> [--kind test|acceptance]   # rồi tự --write
//   node tools/care-scoreboard.mjs --write
//   node tools/care-scoreboard.mjs --check [--junit <junit.xml>]                   # bảng bị sửa tay / đã cũ ⇒ thoát 1;
//                                                                                  # --junit: kết quả đã ghi mà lượt này không đạt ⇒ thoát 1
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseJunit } from '@bizcity/testing/evidence';

export const SCHEMA = 'cake_care_capabilities@1';
export const EVIDENCE_SCHEMA = 'cake_care_evidence@1';
export const AXES = { 'khach-360': 'Khách và Contact 360', 'loi-tin-cay': 'Lõi và tin cậy', kenh: 'Kênh', 'cham-soc': 'Chat và chăm sóc', 'ban-hang': 'Bán hàng', 'tu-dong-van-hanh': 'Tự động hoá và vận hành' };
const LEVELS = [20, 40, 60, 80, 100];
const MODES = ['S0', 'S1', 'S2'];
const ITEM_KEYS = new Set(['id', 'axis', 'title', 'modes', 'deferred', 'golden', 'contract', 'evidence']);

/** Lỗi của tệp nguồn; rỗng = hợp lệ. `exists(path)` cho test. */
export function validate(caps, exists) {
  if (caps?.schema !== SCHEMA || !Array.isArray(caps.items)) return [`tệp nguồn phải có schema "${SCHEMA}" và items[]`];
  const errors = [], seen = new Set();
  for (const it of caps.items) {
    const say = (m) => errors.push(`${it.id ?? '(không mã)'}: ${m}`);
    for (const k of Object.keys(it)) if (!ITEM_KEYS.has(k)) say(`trường lạ "${k}" — điểm không được nhập tay`);
    if (!/^F\d{2}-\d+$/.test(it.id ?? '') || seen.has(it.id)) say('mã sai hoặc trùng');
    seen.add(it.id);
    if (!AXES[it.axis]) say(`trục lạ "${it.axis}"`);
    if (!it.title) say('thiếu tên');
    if (!it.modes?.length || it.modes.some((m) => !MODES.includes(m))) say('modes phải là S0 / S1 / S2');
    for (const [level, cases] of Object.entries(it.evidence ?? {})) {
      if (!LEVELS.includes(Number(level)) || !cases?.length) { say(`mức "${level}" sai hoặc không có ca`); continue; }
      for (const c of cases) {
        if (!c.file || !c.case) say(`mức ${level}: ca thiếu file / case`);
        else if (!exists(c.file)) say(`mức ${level}: không có tệp ${c.file}`);
        if (Number(level) === 100 && !c.attestedBy) say('mức 100 cần attestedBy (người ký nghiệm thu)');
      }
    }
  }
  return errors;
}

const unescape = (s) => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e]);
const attr = (tag, name) => unescape(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '');

/** Từng ca của một báo cáo JUnit (vitest). Số ca phải khớp bộ đếm của lõi (parseJunit), không thì coi báo cáo hỏng. */
export function junitCases(xml) {
  const out = [];
  for (const m of xml.matchAll(/<testcase\b[^>]*?(\/>|>[\s\S]*?<\/testcase>)/g)) {
    const head = m[0].slice(0, m[0].indexOf('>') + 1);
    const body = m[0].slice(head.length);
    out.push({ file: attr(head, 'classname').replaceAll('\\', '/'), name: attr(head, 'name'), status: /<(failure|error)\b/.test(body) ? 'fail' : /<skipped\b/.test(body) ? 'skip' : 'pass' });
  }
  const counts = parseJunit(xml);
  if (!counts || counts.total !== out.length) throw new Error(`báo cáo JUnit không đọc được (${out.length} ca, bộ đếm ${counts?.total ?? 'không có'})`);
  return out;
}

const cited = (caps) => new Set(caps.items.flatMap((i) => Object.values(i.evidence ?? {}).flat().map((c) => c.file)));

/** Ghi kết quả một lượt vào sổ: chỉ các tệp được trích; tệp có trong lượt này thay hẳn kết quả cũ. */
export function record(caps, evidence, cases, meta, shaOf) {
  const files = { ...(evidence?.files ?? {}) };
  for (const f of cited(caps)) {
    const mine = cases.filter((c) => c.file === f);
    if (mine.length) files[f] = { sha256: shaOf(f), ...meta, cases: Object.fromEntries(mine.map((c) => [c.name, c.status])) };
  }
  return { schema: EVIDENCE_SCHEMA, files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) };
}

/** 'pass' | lý do không tính. */
function caseState(c, level, evidence, shaOf) {
  const run = evidence.files?.[c.file];
  if (!run) return 'chưa chạy';
  if (run.sha256 !== shaOf(c.file)) return 'tệp test đã đổi sau lượt chạy';
  if (level >= 80 && run.kind !== 'acceptance') return 'mức ≥ 80 cần lượt nghiệm thu, không phải test';
  const hits = Object.entries(run.cases).filter(([name]) => name.includes(c.case));
  if (!hits.length) return 'không thấy ca';
  const bad = hits.find(([, s]) => s !== 'pass');
  return bad ? (bad[1] === 'skip' ? 'bị bỏ qua' : 'KHÔNG ĐẠT') : 'pass';
}

/** Mức = mức khai cao nhất mà mọi ca ở mức đó và các mức dưới đều đạt. */
export function levelOf(item, evidence, shaOf) {
  let level = 0;
  const problems = [];
  for (const l of LEVELS) {
    const cases = item.evidence?.[l];
    if (!cases) continue;
    for (const c of cases) {
      const s = caseState(c, l, evidence, shaOf);
      if (s !== 'pass') problems.push(`mức ${l} — ${s}: ${c.file} › ${c.case}`);
    }
    if (!problems.length) level = l;
  }
  return { level, problems };
}

export function render(caps, evidence, shaOf) {
  const rows = caps.items.map((it) => ({ it, ...levelOf(it, evidence, shaOf) }));
  const live = rows.filter((r) => !r.it.deferred);
  const avg = (list) => (list.length ? (list.reduce((a, r) => a + r.level, 0) / list.length).toFixed(1) : '—');
  const cell = (s) => String(s).replaceAll('|', '\\|');
  const runs = [...new Set(Object.values(evidence.files ?? {}).map((f) => `${f.kind} · commit ${f.commit} · ${f.recordedAt}`))].sort();
  return [
    '# Bảng điểm chức năng chăm sóc', '',
    '> Tệp này do `node tools/care-scoreboard.mjs --write` sinh ra. Không sửa tay: `--check` sẽ báo đỏ.', '',
    'Điểm là trung bình mức của các dòng không hoãn. Mức chỉ tính từ ca test đã khai và đã chạy đạt: 20 hợp đồng / giả lập · 40 test đơn vị · 60 API thật + CSDL · 80 nghiệm thu đầu cuối · 100 người dùng ký. **0 nghĩa là chưa có bằng chứng ở đây, không nghĩa là chưa có mã.**', '',
    '| Trục | Dòng tính điểm | Hoãn | Có bằng chứng | Điểm |', '|---|---|---|---|---|',
    ...Object.entries(AXES).map(([k, name]) => {
      const mine = live.filter((r) => r.it.axis === k);
      return `| ${name} | ${mine.length} | ${rows.filter((r) => r.it.axis === k && r.it.deferred).length} | ${mine.filter((r) => r.level > 0).length} | ${avg(mine)} |`;
    }),
    `| **Tất cả** | ${live.length} | ${rows.length - live.length} | ${live.filter((r) => r.level > 0).length} | ${avg(live)} |`, '',
    '## Dòng có khai ca test', '', '| Mã | Chức năng | Chế độ | Mức |', '|---|---|---|---|',
    ...rows.filter((r) => r.it.evidence).map((r) => `| ${r.it.id} | ${cell(r.it.title)} | ${r.it.modes.join(' ')} | ${r.level}${r.problems.length ? ' (UNKNOWN phần trên)' : ''} |`), '',
    '## UNKNOWN (ca đã khai nhưng không tính được)', '',
    ...(rows.some((r) => r.problems.length) ? rows.flatMap((r) => r.problems.map((p) => `- ${r.it.id}: ${cell(p)}`)) : ['Không có.']), '',
    '## Hoãn', '', ...rows.filter((r) => r.it.deferred).map((r) => `- ${r.it.id} ${cell(r.it.title)} — ${cell(r.it.deferred)}`), '',
    '## Lượt chạy làm bằng chứng', '', ...(runs.length ? runs.map((r) => `- ${r}`) : ['Chưa có.']), '',
  ].join('\n');
}

export function main(argv, root, log = console.log) {
  const at = (f) => path.join(root, f);
  const lf = (f) => readFileSync(at(f), 'utf8').replace(/\r\n/g, '\n');
  const shaOf = (f) => (existsSync(at(f)) ? createHash('sha256').update(lf(f)).digest('hex') : null);
  const SRC = 'docs/scoreboard/care-capabilities.json', EVI = 'docs/scoreboard/care-evidence.json', OUT = 'docs/scoreboard/CARE-SCOREBOARD.md';
  const opt = (n) => { const i = argv.indexOf(n); return i < 0 ? undefined : argv[i + 1]; };
  const caps = JSON.parse(lf(SRC));
  const errors = validate(caps, (f) => existsSync(at(f)));
  if (errors.length) { for (const e of errors.slice(0, 30)) log(`FAIL ${e}`); return 1; }
  let evidence = existsSync(at(EVI)) ? JSON.parse(lf(EVI)) : { schema: EVIDENCE_SCHEMA, files: {} };
  const readCases = (f) => junitCases(readFileSync(path.resolve(f), 'utf8'));
  if (argv.includes('--record')) {
    const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
    const dirty = git('status', '--porcelain', '--', 'apps', 'packages', 'tools', 'db') ? '+sửa chưa commit' : '';
    const meta = { kind: opt('--kind') === 'acceptance' ? 'acceptance' : 'test', commit: git('rev-parse', '--short', 'HEAD') + dirty, recordedAt: new Date().toISOString().slice(0, 10) };
    evidence = record(caps, evidence, readCases(opt('--record')), meta, shaOf);
    writeFileSync(at(EVI), JSON.stringify(evidence, null, 1) + '\n');
  }
  const text = render(caps, evidence, shaOf);
  if (argv.includes('--record') || argv.includes('--write')) { writeFileSync(at(OUT), text); log(`Đã ghi ${OUT}`); return 0; }
  if (!argv.includes('--check')) { log('Dùng: --record <junit.xml> [--kind test|acceptance] | --write | --check [--junit <junit.xml>]'); return 2; }
  let bad = 0;
  if (!existsSync(at(OUT)) || lf(OUT) !== text) { log(`FAIL ${OUT} khác bảng sinh từ bằng chứng (sửa tay, hoặc quên --write)`); bad++; }
  if (opt('--junit')) {
    const now = readCases(opt('--junit'));
    for (const [file, run] of Object.entries(evidence.files)) for (const [name, status] of Object.entries(run.cases)) {
      const got = now.find((c) => c.file === file && c.name === name);
      if (status === 'pass' && got && got.status === 'fail') { log(`FAIL hồi quy: ${file} › ${name}`); bad++; }
      if (status === 'pass' && !got) { log(`FAIL sổ ghi đạt nhưng lượt này không có ca: ${file} › ${name}`); bad++; }
    }
  }
  log(bad ? `KHÔNG ĐẠT (${bad})` : 'ĐẠT: bảng khớp bằng chứng');
  return bad ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2), path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
}
