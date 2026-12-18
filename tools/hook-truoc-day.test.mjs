// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer app
// [2026-12-18 09:01 PM Johnny Chu - Chu Hoàng Anh] open-silk PHASE-009 UIU-05c SCG-5 — bước Silk của hook: MISSING / INVALID / UNKNOWN là CHƯA ĐẠT, thiếu công cụ là BỎ QUA; không cái nào là đạt
import { describe, expect, it } from 'vitest';
import { silkSummary } from './hook-truoc-day.mjs';

const env = (status, detail = {}) => JSON.stringify({ ok: true, data: { status, pin: { commit: 'd4570b763ced4e39' }, output: JSON.stringify(detail) } });

describe('hook trước khi đẩy — Silk Completion Gate (chỉ nhắc)', () => {
  it('NOT_BUSINESS / COVERED: nêu trạng thái và commit công cụ, không nhắc', () => {
    expect(silkSummary(env('NOT_BUSINESS'))).toEqual(['silk gate: NOT_BUSINESS @ d4570b76']);
    expect(silkSummary(env('COVERED'))[0]).toBe('silk gate: COVERED @ d4570b76');
  });
  it('MISSING / INVALID / UNKNOWN: CHƯA ĐẠT, kèm lỗi và nhắc của công cụ', () => {
    for (const st of ['MISSING', 'INVALID', 'UNKNOWN']) expect(silkSummary(env(st))[0]).toMatch(new RegExp(`^silk gate: ${st} — CHƯA ĐẠT`));
    const out = silkSummary(env('INVALID', { problems: ['NO-OP phải kèm lý do'], unknowns: ['o/r:x.y'], warnings: ['w'] }));
    expect(out.slice(1)).toEqual(['  · NO-OP phải kèm lý do', '  · o/r:x.y', '  · w']);
  });
  it('công cụ không chạy được hoặc kết quả hỏng: BỎ QUA, không phải đạt', () => {
    expect(silkSummary(JSON.stringify({ ok: false, error: { code: 'UIU_TOOL_UNAVAILABLE', message: 'không có bản Platform' } }))[0]).toMatch(/BỎ QUA \(không phải đạt\) — UIU_TOOL_UNAVAILABLE/);
    expect(silkSummary('không phải JSON')[0]).toMatch(/BỎ QUA \(không phải đạt\)/);
  });
});
