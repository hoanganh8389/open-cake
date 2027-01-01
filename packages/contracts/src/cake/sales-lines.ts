// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-412: dòng hàng đủ khuôn Kế toán (ĐVT, tỉ lệ, thuế) và phép tách thuế từ giá gồm thuế. Đề xuất đưa `priceLine` lên lõi để Cake và Kiot làm tròn giống nhau.
//   Làm tròn: nửa xa số 0, về đồng (R-MONEY-2); `net + tax = gross` luôn đúng vì tax = gross − net.
export const TAX_RATES: Record<string, number> = { KCT: 0, KKKN: 0, '0': 0, '5': 5, '8': 8, '10': 10 };

const half = (x: number) => (x < 0 ? -1 : 1) * Math.round(Math.abs(x) + 1e-9);
/** Tiền hai số lẻ (cộng trừ không trôi dấu phẩy động). */
export const money = (x: number) => (x < 0 ? -1 : 1) * Math.round((Math.abs(x) + 1e-9) * 100) / 100;
export const qtyRound = (x: number) => Math.round(x * 10000) / 10000;

export type PricedLine = { unitQty: number; qtyBase: number; gross: number; net: number; tax: number; discount: number };

/** Giá đơn vị đã gồm thuế ⇒ thành tiền, tiền trước thuế và thuế của một dòng. */
export function priceLine(i: { unitPrice: number; unitQty: number; unitRatio: number; taxCode: string; discount?: number }): PricedLine {
  const rate = TAX_RATES[i.taxCode];
  if (rate === undefined) throw new Error(`TAX_CODE_UNKNOWN ${i.taxCode}`);
  const discount = money(i.discount ?? 0);
  const gross = money(i.unitPrice * i.unitQty - discount);
  const net = rate === 0 ? gross : half((gross * 100) / (100 + rate));
  return { unitQty: qtyRound(i.unitQty), qtyBase: qtyRound(i.unitQty * i.unitRatio), gross, net, tax: money(gross - net), discount };
}

export const sumLines = (ls: { gross: number; net: number; tax: number }[]) => ({
  total: money(ls.reduce((s, l) => s + l.gross, 0)), net: money(ls.reduce((s, l) => s + l.net, 0)), tax: money(ls.reduce((s, l) => s + l.tax, 0)),
});
