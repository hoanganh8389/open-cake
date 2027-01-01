// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:35 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: câu mẫu tiếng Việt, kể cả câu KHÔNG được nhận.
import { describe, expect, it } from 'vitest';
import { findFacts } from '../src/cake/find-facts.js';

const of = (text: string) => Object.fromEntries(findFacts(text).facts.map((f) => [f.kind, f.value]));

describe('findFacts', () => {
  it.each([
    ['sđt của chị 0912 345 678 nhé', { phone: '0912345678' }],
    ['gọi em số +84912.345.678', { phone: '0912345678' }],
    ['ship cho chị về 12 Láng Hạ, Đống Đa nhé', { address: '12 Láng Hạ, Đống Đa' }],
    ['địa chỉ: số 5 ngõ 12 phố Huế, quận Hai Bà Trưng', { address: 'số 5 ngõ 12 phố Huế, quận Hai Bà Trưng' }],
    ['0987654321, 45 đường Nguyễn Trãi P.2 Q.5 TP. HCM', { phone: '0987654321', address: '45 đường Nguyễn Trãi P 2 Q 5 TP HCM' }],
    ['email chị là Lan.Test@example.com.', { email: 'lan.test@example.com' }],
    ['sinh nhật em 5/3/1995 ạ', { birthday: '1995-03-05' }],
    ['chị mặc size m', { size: 'M' }],
    ['địa chỉ 3 ngõ 4 phố Huế, Hà Nội — ', { address: '3 ngõ 4 phố Huế, Hà Nội' }],
  ])('nhận: %s', (text, want) => expect(of(text)).toEqual(want));

  it.each([
    'chuyển 912.345.678 đ rồi nhé',
    'STK 0912345678 ngân hàng',
    'mã đơn 0912345678 đâu em',
    'mã vận đơn 091234567890123',
    'giá 0912345678đ',
    'đường này đẹp quá',
    '2 cái đường trắng nhé',
    'shop ở đường nào vậy, quận mấy',
    'địa chỉ shop ở đâu',
    'còn size M không',
    'hẹn em 5/3 nhé',
  ])('không nhận: %s', (text) => expect(of(text)).toEqual({}));

  it('tin nói rõ gửi cho người khác', () => {
    expect(findFacts('ship cho mẹ chị ở 3 ngõ 4 phố Huế, sđt 0912345678').recipient).toBe(true);
    expect(findFacts('ship cho chị về 3 ngõ 4 phố Huế').recipient).toBe(false);
  });
});
