// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-315: điền biến tin mẫu, thiếu biến thì không gửi được.
import { describe, expect, it } from 'vitest';
import { fillTemplate, unresolvedVars } from '../src/index.js';

describe('tin mẫu có biến', () => {
  it('điền đủ ⇒ không còn biến', () => {
    const r = fillTemplate('Dạ {ten_khach}, đơn {so_don} hết {tong_tien} ạ. — {ten_nhan_vien}', { ten_khach: 'chị Lan', so_don: 'YC-1', tong_tien: '100.000 ₫', ten_nhan_vien: 'Hoa' });
    expect(r).toEqual({ text: 'Dạ chị Lan, đơn YC-1 hết 100.000 ₫ ạ. — Hoa', missing: [] });
    expect(unresolvedVars(r.text)).toEqual([]);
  });
  it('thiếu giá trị ⇒ giữ nguyên biến và báo thiếu', () => {
    const r = fillTemplate('Đơn {so_don} của {ten_khach}', { ten_khach: 'An' });
    expect(r.text).toBe('Đơn {so_don} của An');
    expect(r.missing).toEqual(['so_don']);
    expect(unresolvedVars(r.text)).toEqual(['so_don']);
  });
  it('ngoặc không phải biến đã biết thì không chặn', () => expect(unresolvedVars('mã {abc} {}')).toEqual([]));
});
