// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413/419: đọc đơn bán đủ trục (dòng, phiếu thu, lời báo, phiếu trả, lịch sử) và tính tiền bằng cùng hàm với bộ giả lập.
import { allowedActs, orderMoney, returnable, salesOrderCode, type ReceiptRow, type ReturnRow, type SalesOrder, type SalesOrderStatus } from '@open-cake/contracts';
import type { Db } from '@bizcity/platform/db/client';
import { failure, type Ctx } from '../runtime.js';
import { docRefOf, SALES_ORDER_DOC } from './document.js';

export const iso = (d: Date | string | null) => (d === null ? null : new Date(d).toISOString());
export const dateText = (d: Date | string) => (typeof d === 'string' ? d.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
const N = Number;

/** Đọc một đơn; lock = khoá dòng tới hết giao dịch (mọi lệnh ghi phải khoá). */
export async function orderRow(tx: Db, tenantId: string, orderId: string, lock = false) {
  let q = tx.selectFrom('sales_orders').selectAll().where('tenant_id', '=', tenantId).where('order_id', '=', orderId);
  if (lock) q = q.forUpdate();
  const r = await q.executeTakeFirst();
  if (!r) throw failure('NOT_FOUND', 'Không tìm thấy đơn.');
  return r;
}
export type OrderRow = Awaited<ReturnType<typeof orderRow>>;

export async function salesViews({ tx, tenantId, can }: Ctx, rows: OrderRow[]): Promise<SalesOrder[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.order_id);
  const lines = await tx.selectFrom('sales_order_lines').selectAll().where('tenant_id', '=', tenantId).where('order_id', 'in', ids).orderBy('position').execute();
  const receipts = await tx.selectFrom('sales_receipts').selectAll().where('tenant_id', '=', tenantId).where('order_id', 'in', ids).orderBy('received_at').execute();
  const claims = await tx.selectFrom('sales_payment_claims').selectAll().where('tenant_id', '=', tenantId).where('order_id', 'in', ids).orderBy('created_at').execute();
  const returns = await tx.selectFrom('sales_returns').selectAll().where('tenant_id', '=', tenantId).where('order_id', 'in', ids).orderBy('created_at').execute();
  const rLines = returns.length ? await tx.selectFrom('sales_return_lines').selectAll().where('tenant_id', '=', tenantId).where('return_id', 'in', returns.map((r) => r.return_id)).execute() : [];
  const acts = await tx.selectFrom('document_activities').select(['doc_ref', 'to_status', 'reason', 'actor', 'created_at']).where('tenant_id', '=', tenantId)
    .where('doc_ref', 'in', ids.map((i) => docRefOf(SALES_ORDER_DOC.type, i))).where('to_status', 'is not', null).orderBy('id').execute();

  return rows.map((o) => {
    const ls = lines.filter((l) => l.order_id === o.order_id).map((l) => ({
      lineKey: l.line_key, itemId: l.item_id, sku: l.sku, name: l.name, unit: l.unit, unitQty: N(l.unit_qty), unitRatio: N(l.unit_ratio), qtyBase: N(l.qty_base),
      unitPrice: N(l.unit_price), discount: N(l.discount), gross: N(l.gross), taxCode: l.tax_code, net: N(l.net), tax: N(l.tax),
    }));
    const rc = receipts.filter((r) => r.order_id === o.order_id);
    const rt: ReturnRow[] = returns.filter((r) => r.order_id === o.order_id).map((r) => ({
      refundAmount: N(r.refund_amount), lines: rLines.filter((l) => l.return_id === r.return_id).map((l) => ({ lineKey: l.line_key, qty: N(l.qty), gross: N(l.gross) })),
    }));
    const status = o.status as SalesOrderStatus;
    const base = { status, total: N(o.total), shipFee: N(o.ship_fee), payment: o.payment as 'cod' | 'prepaid' };
    const m = orderMoney(base, rc.map((r): ReceiptRow => ({ amount: N(r.amount), voidedAt: iso(r.voided_at) })), rt);
    const left = [...returnable(ls, rt).values()].reduce((s, x) => s + x.qty, 0);
    const ref = docRefOf(SALES_ORDER_DOC.type, o.order_id);
    return {
      orderId: o.order_id, code: salesOrderCode(o.order_id), contactId: o.contact_id, conversationId: o.conversation_id, status, version: o.version, rev: o.rev,
      branchCode: o.branch_code, channelCode: o.channel_code, customer: o.customer as SalesOrder['customer'], shipTo: (o.ship_to ?? null) as SalesOrder['shipTo'],
      fulfilment: o.fulfilment as SalesOrder['fulfilment'], payment: base.payment, carrier: o.carrier, trackingCode: o.tracking_code, shipFee: base.shipFee, note: o.note,
      lines: ls, total: base.total, net: N(o.net_total), tax: N(o.tax_total), payable: m.payable, paid: m.paid, due: m.due, codHeld: m.codHeld, moneyStatus: m.moneyStatus,
      ledgerStatus: 'not_configured' as const,
      receipts: rc.map((r) => ({ receiptId: r.receipt_id, method: r.method as 'TM' | 'CK', via: r.collected_via as 'direct' | 'carrier', amount: N(r.amount), receivedAt: iso(r.received_at)!, businessDate: dateText(r.business_date), reference: r.reference, note: r.note, receivedBy: r.received_by, voidedAt: iso(r.voided_at), voidReason: r.void_reason })),
      claims: claims.filter((c) => c.order_id === o.order_id).map((c) => ({ claimId: c.claim_id, amount: N(c.amount), note: c.note, createdAt: iso(c.created_at)!, receiptId: c.receipt_id })),
      returns: returns.filter((r) => r.order_id === o.order_id).map((r) => ({ returnId: r.return_id, cause: r.cause as 'return', reason: r.reason, refundMethod: r.refund_method as 'none', refundAmount: N(r.refund_amount), businessDate: dateText(r.business_date), createdBy: r.created_by, createdAt: iso(r.created_at)!, lines: rLines.filter((l) => l.return_id === r.return_id).map((l) => ({ lineKey: l.line_key, qty: N(l.qty), gross: N(l.gross) })) })),
      sourceQuoteId: o.source_quote_id, allowed: allowedActs({ status, fulfilment: o.fulfilment as 'carrier', due: m.due, returnableQty: left }, can),
      history: acts.filter((a) => a.doc_ref === ref).map((a) => ({ verb: a.to_status!, at: iso(a.created_at)!, by: a.actor, reason: a.reason || null })),
      soldAt: iso(o.sold_at), createdAt: iso(o.created_at)!, updatedAt: iso(o.updated_at)!,
    };
  });
}
export const salesView = async (ctx: Ctx, orderId: string) => (await salesViews(ctx, [await orderRow(ctx.tx, ctx.tenantId, orderId)]))[0]!;

/** Khách và mọi khách đã ghép vào họ (S020-429): đơn không biến mất sau khi ghép. */
export async function contactFamily(tx: Db, tenantId: string, contactId: string): Promise<string[]> {
  const all = new Set([contactId]);
  for (let layer = [contactId]; layer.length; ) {
    const next = await tx.selectFrom('contacts').select('contact_id').where('tenant_id', '=', tenantId).where('merged_into', 'in', layer).execute();
    layer = next.map((r) => r.contact_id).filter((id) => !all.has(id));
    layer.forEach((id) => all.add(id));
  }
  return [...all];
}
