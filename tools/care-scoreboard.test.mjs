// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 03:02 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-550: mức tính từ bằng chứng; sửa bảng bằng tay ⇒ --check đỏ.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { EVIDENCE_SCHEMA, junitCases, levelOf, main, record, SCHEMA, validate } from './care-scoreboard.mjs';

const item = (evidence) => ({ id: 'F10-01', axis: 'tu-dong-van-hanh', title: 't', modes: ['S0'], evidence });
const sha = () => 'S';
const run = (cases, o = {}) => ({ schema: EVIDENCE_SCHEMA, files: { 'a.test.ts': { sha256: 'S', kind: 'test', commit: 'c', recordedAt: 'd', cases, ...o } } });
const c = (name) => ({ file: 'a.test.ts', case: name });
const xml = `<?xml version="1.0" ?><testsuites tests="3" failures="1" errors="0"><testsuite name="a.test.ts" tests="3" failures="1" errors="0" skipped="1">
<testcase classname="a.test.ts" name="nhóm &gt; một" time="0"></testcase><testcase classname="a.test.ts" name="hai" time="0"><failure message="x">y</failure></testcase><testcase classname="a.test.ts" name="ba" time="0"><skipped/></testcase></testsuite></testsuites>`;

describe('mức tính từ bằng chứng', () => {
  it('đạt tới mức cao nhất mà mọi ca dưới nó đều đạt; ca hỏng ở dưới chặn mức trên', () => {
    const it_ = item({ 40: [c('một')], 60: [c('hai')] });
    expect(levelOf(it_, run({ một: 'pass', hai: 'pass' }), sha).level).toBe(60);
    expect(levelOf(it_, run({ một: 'pass', hai: 'skip' }), sha).level).toBe(40);
    expect(levelOf(it_, run({ một: 'fail', hai: 'pass' }), sha).level).toBe(0);
  });
  it('chưa chạy, không thấy ca, tệp test đã đổi ⇒ 0 và nêu lý do; test thường không lên 80', () => {
    expect(levelOf(item({ 40: [c('một')] }), { files: {} }, sha).problems[0]).toMatch(/chưa chạy/);
    expect(levelOf(item({ 40: [c('bốn')] }), run({ một: 'pass' }), sha).problems[0]).toMatch(/không thấy ca/);
    expect(levelOf(item({ 40: [c('một')] }), run({ một: 'pass' }), () => 'khác').level).toBe(0);
    expect(levelOf(item({ 80: [c('một')] }), run({ một: 'pass' }), sha).level).toBe(0);
    expect(levelOf(item({ 80: [c('một')] }), run({ một: 'pass' }, { kind: 'acceptance' }), sha).level).toBe(80);
  });
  it('đọc JUnit: đạt / hỏng / bỏ qua, tên có ký tự mã hoá; sổ chỉ giữ tệp được trích', () => {
    const cases = junitCases(xml);
    expect(cases.map((x) => x.status)).toEqual(['pass', 'fail', 'skip']);
    expect(cases[0].name).toBe('nhóm > một');
    expect(() => junitCases('<testsuites tests="5"><testsuite tests="5"></testsuite></testsuites>')).toThrow(/JUnit/);
    const caps = { schema: SCHEMA, items: [item({ 40: [c('một')] })] };
    expect(Object.keys(record(caps, null, [...cases, { file: 'b.test.ts', name: 'x', status: 'pass' }], { kind: 'test' }, sha).files)).toEqual(['a.test.ts']);
  });
  it('tệp nguồn có trường điểm hoặc trích tệp không tồn tại ⇒ lỗi', () => {
    const errors = validate({ schema: SCHEMA, items: [{ ...item({ 40: [c('một')] }), level: 80 }] }, () => false);
    expect(errors.join()).toMatch(/điểm không được nhập tay/);
    expect(errors.join()).toMatch(/không có tệp a\.test\.ts/);
  });
});

// [2027-01-01 03:24 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — ca này cần git; ảnh dựng web (node alpine) không có ⇒ bỏ qua ở đó, máy dev và CI vẫn chạy.
const hasGit = (() => { try { execFileSync('git', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
describe.skipIf(!hasGit)('--check', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'cake-score-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  it('bảng vừa sinh ⇒ đạt; sửa điểm bằng tay ⇒ đỏ; lượt mới hỏng ca đã ghi đạt ⇒ đỏ', () => {
    mkdirSync(path.join(root, 'docs/scoreboard'), { recursive: true });
    writeFileSync(path.join(root, 'a.test.ts'), '// ca');
    writeFileSync(path.join(root, 'docs/scoreboard/care-capabilities.json'), JSON.stringify({ schema: SCHEMA, items: [item({ 40: [c('một')] })] }));
    const out = path.join(root, 'docs/scoreboard/CARE-SCOREBOARD.md');
    const junit = path.join(root, 'junit.xml');
    writeFileSync(junit, xml);
    execFileSync('git', ['init', '-q'], { cwd: root });
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', 't'], { cwd: root });
    const quiet = () => {};
    expect(main(['--record', junit], root, quiet)).toBe(0);
    expect(main(['--check', '--junit', junit], root, quiet)).toBe(0);
    writeFileSync(junit, xml.replace('time="0"></testcase>', 'time="0"><failure/></testcase>').replace('failures="1" errors="0"><testsuite', 'failures="2" errors="0"><testsuite').replace('tests="3" failures="1" errors="0" skipped', 'tests="3" failures="2" errors="0" skipped'));
    expect(main(['--check', '--junit', junit], root, quiet)).toBe(1);
    writeFileSync(out, readFileSync(out, 'utf8').replace('| 40 |', '| 100 |'));
    expect(main(['--check'], root, quiet)).toBe(1);
  });
});
