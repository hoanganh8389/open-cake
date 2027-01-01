// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-414/415: luật tiền và trả hàng của đơn, hàm thuần dùng chung cho máy chủ và bộ giả lập. Tiền chỉ tính từ phiếu, không lưu thành trạng thái.
import { money, qtyRound } from './sales-lines.js';
import type { SalesOrderStatus } from './order-state.js';

export type ReceiptRow = { amount: number; voidedAt: string | null };
export type ReturnRow = { refundAmount: number; lines: { lineKey: string; qty: number; gross: number }[] };
export type MoneyStatus = 'unpaid' | 'partial' | 'paid' | 'over';

export type OrderMoney = {
  /** khách phải trả: tiền hàng + phí giao − hàng đã trả; đơn huỷ / đã trả hết thì 0. */
  payable: number; received: number; refunded: number; paid: number; due: number; moneyStatus: MoneyStatus;
  /** đơn thu hộ đã rời kho mà chưa có phiếu thu: tiền hãng đang giữ. */
  codHeld: number;
};

export function orderMoney(o: { status: SalesOrderStatus; total: number; shipFee: number; payment: 'cod' | 'prepaid' }, receipts: ReceiptRow[], returns: ReturnRow[]): OrderMoney {
  const returned = returns.reduce((s, r) => s + r.lines.reduce((a, l) => a + l.gross, 0), 0);
  const closed = o.status === 'cancelled' || o.status === 'returned';
  const payable = closed ? 0 : money(o.total + o.shipFee - returned);
  const received = money(receipts.filter((r) => !r.voidedAt).reduce((s, r) => s + r.amount, 0));
  const refunded = money(returns.reduce((s, r) => s + r.refundAmount, 0));
  const paid = money(received - refunded);
  const due = money(payable - paid);
  const moneyStatus: MoneyStatus = paid <= 0 && due > 0 ? 'unpaid' : due > 0 ? 'partial' : due < 0 ? 'over' : 'paid';
  const codHeld = o.payment === 'cod' && (o.status === 'shipping' || o.status === 'delivered') && due > 0 ? due : 0;
  return { payable, received, refunded, paid, due, moneyStatus, codHeld };
}

export type SoldLine = { lineKey: string; unitQty: number; gross: number };

/** Số còn trả được của từng dòng. */
export function returnable(lines: SoldLine[], returns: ReturnRow[]): Map<string, { qty: number; gross: number }> {
  const m = new Map(lines.map((l) => [l.lineKey, { qty: l.unitQty, gross: l.gross }]));
  for (const r of returns) for (const l of r.lines) { const x = m.get(l.lineKey); if (x) m.set(l.lineKey, { qty: qtyRound(x.qty - l.qty), gross: money(x.gross - l.gross) }); }
  return m;
}

/** Dòng của một phiếu trả: tiền chia theo số lượng; trả hết phần còn lại thì lấy đúng phần tiền còn lại (không lệch xu). null = quá số còn trả được. */
export function returnLines(lines: SoldLine[], returns: ReturnRow[], want: { lineKey: string; qty: number }[]): ReturnRow['lines'] | null {
  const left = returnable(lines, returns);
  const out: ReturnRow['lines'] = [];
  for (const w of want) {
    const x = left.get(w.lineKey);
    const sold = lines.find((l) => l.lineKey === w.lineKey);
    if (!x || !sold || w.qty <= 0 || w.qty > x.qty + 1e-9) return null;
    const gross = Math.abs(w.qty - x.qty) < 1e-9 ? x.gross : money((sold.gross * w.qty) / sold.unitQty);
    out.push({ lineKey: w.lineKey, qty: w.qty, gross });
    left.set(w.lineKey, { qty: qtyRound(x.qty - w.qty), gross: money(x.gross - gross) });
  }
  return out;
}

/** Dấu Kế toán của đơn ở chế độ S0 (chưa nối): chưa phải lỗi. Đường nộp làm ở đợt sau (S020-440…). */
export const LEDGER_NOT_CONFIGURED = 'not_configured' as const;
