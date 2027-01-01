// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-304: một quy tắc tìm cho máy chủ và máy giả lập — tên không dấu, số điện thoại gõ kiểu nào cũng ra.

/** Bỏ dấu tiếng Việt, về chữ thường. Cùng quy tắc với hàm cake_fold trong CSDL. */
export const foldVi = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();

/** Câu tìm là số điện thoại (toàn số và dấu ngăn, từ 3 số) ⇒ chuỗi số để so với số đã lưu (+84 / 84 về 0); không phải ⇒ null. */
export function phoneDigits(q: string): string | null {
  if (!/^[\d\s.\-()+]+$/.test(q)) return null;
  const d = q.replace(/\D/g, '');
  if (d.length < 3) return null;
  return q.trim().startsWith('+84') || (d.startsWith('84') && d.length >= 11) ? `0${d.slice(2)}` : d;
}
