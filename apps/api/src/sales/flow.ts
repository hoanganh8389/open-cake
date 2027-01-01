// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413/415: đổi trạng thái đơn theo MỘT bảng (nextOrderStatus); khoá dòng, kiểm bản đang sửa, dấu chạm và sự kiện cùng giao dịch.
import { nextOrderStatus, type OrderCommand, type SalesOrder, type SalesOrderStatus } from '@open-cake/contracts';
import { documents } from '@bizcity/platform/core/documents';
import { cakeError, type Any, type Ctx, type Handler } from '../runtime.js';
import { dayVN, docRefOf, mirrorDoc, SALES_ORDER_DOC } from './document.js';
import { orderRow, salesView } from './load.js';
import { emit, mark } from './marks.js';
import { writeReturn } from './returns.js';

/** Khoá đơn, kiểm bản đang sửa và trả đơn + trạng thái sau lệnh. */
export async function locked(ctx: Ctx, i: Any, command: OrderCommand | null): Promise<{ o: SalesOrder; next: SalesOrderStatus }> {
  const r = await orderRow(ctx.tx, ctx.tenantId, i.orderId, true);
  if (i.expectedRev !== undefined && i.expectedRev !== r.rev) throw cakeError('CAKE_ORDER_STALE');
  const o = await salesView(ctx, i.orderId);
  const next = command ? nextOrderStatus(o.status, command) : o.status;
  if (!next) throw cakeError('CAKE_ORDER_TRANSITION');
  return { o, next };
}

/** Ghi trạng thái mới + rev, đầu phiếu, dấu chạm và sự kiện; trả đơn mới. */
export async function move(ctx: Ctx, o: SalesOrder, next: SalesOrderStatus, verb: string, event: string, patch: Record<string, unknown> = {}, reason?: string): Promise<SalesOrder> {
  const { tx, tenantId, actor } = ctx;
  const rev = o.rev + 1;
  const version = next === 'draft' && o.status !== 'draft' ? o.version + 1 : o.version;
  await tx.updateTable('sales_orders').set({ status: next, rev, version, updated_at: new Date(), ...patch }).where('tenant_id', '=', tenantId).where('order_id', '=', o.orderId).execute();
  await mirrorDoc(tx, tenantId, SALES_ORDER_DOC.type, { key: o.orderId, docNo: o.code, status: next, date: dayVN((patch.sold_at as Date | undefined) ?? o.soldAt ?? o.createdAt), title: o.customer.name, partnerRef: o.customer.partnerCode, branch: o.branchCode, total: o.total, version }, actor, reason);
  const ref = docRefOf(SALES_ORDER_DOC.type, o.orderId);
  await mark(ctx, { ref, contactId: o.contactId, conversationId: o.conversationId, verb, rev });
  await emit(ctx, event, ref, { contact_id: o.contactId, total: o.total, rev });
  return salesView(ctx, o.orderId);
}

const incomplete = (o: SalesOrder) => (o.fulfilment === 'carrier' && !o.shipTo ? 'shipTo' : null);

export const flowHandlers: Record<string, Handler> = {
  'cake.order.confirm': async (ctx, i) => {
    const { o, next } = await locked(ctx, i, 'confirm');
    const missing = incomplete(o);
    if (missing) throw cakeError('CAKE_ORDER_INCOMPLETE', undefined, { field: missing });
    // Đóng băng nội dung lúc khách chốt (F05-08).
    await documents.saveVersion(ctx.tx, ctx.tenantId, docRefOf(SALES_ORDER_DOC.type, o.orderId), { lines: o.lines, total: o.total, shipFee: o.shipFee, shipTo: o.shipTo, payment: o.payment, customer: o.customer, channelCode: o.channelCode }, ctx.actor);
    // không biết kênh (đơn gõ tay, không hội thoại) ⇒ ghi KHAC, không chặn chốt
    return move(ctx, o, next, 'confirmed', 'order.confirmed', { channel_code: o.channelCode ?? 'KHAC' });
  },
  'cake.order.reopen': async (ctx, i) => { const { o, next } = await locked(ctx, i, 'reopen'); return move(ctx, o, next, 'reopened', 'order.reopened'); },
  'cake.order.hand-over': async (ctx, i) => {
    const r = await orderRow(ctx.tx, ctx.tenantId, i.orderId);
    const pickup = r.fulfilment === 'pickup';
    const { o, next } = await locked(ctx, i, pickup ? 'pickup' : 'hand-over');
    return move(ctx, o, next, pickup ? 'delivered' : 'shipped', pickup ? 'order.delivered' : 'order.shipped', { sold_at: new Date(), carrier: i.carrier ?? o.carrier, tracking_code: i.trackingCode ?? null });
  },
  'cake.order.deliver': async (ctx, i) => { const { o, next } = await locked(ctx, i, 'deliver'); return move(ctx, o, next, 'delivered', 'order.delivered'); },
  'cake.order.fail-delivery': async (ctx, i) => {
    const { o, next } = await locked(ctx, i, 'fail-delivery');
    await writeReturn(ctx, o, { cause: 'delivery_failed', reason: i.reason, want: o.lines.map((l) => ({ lineKey: l.lineKey, qty: l.unitQty })), refundMethod: i.refundMethod, refundAmount: i.refundMethod === 'TM' || i.refundMethod === 'CK' ? o.paid : 0 });
    if (o.paid > 0 && i.refundMethod === 'none') throw cakeError('CAKE_ORDER_HAS_MONEY');
    return move(ctx, o, next, 'returned', 'order.returned', {}, i.reason);
  },
  // Đơn đã thu tiền: phải nói tiền đi đâu (hoàn hoặc giữ làm số dư) — không im lặng bỏ (§4.2).
  'cake.order.cancel': async (ctx, i) => {
    const { o, next } = await locked(ctx, i, 'cancel');
    if (o.paid > 0) {
      if (!i.refundMethod || i.refundMethod === 'none') throw cakeError('CAKE_ORDER_HAS_MONEY');
      await writeReturn(ctx, o, { cause: 'cancel', reason: i.reason, want: [], refundMethod: i.refundMethod, refundAmount: i.refundMethod === 'credit' ? 0 : o.paid });
    }
    return move(ctx, o, next, 'cancelled', 'order.cancelled', {}, i.reason);
  },
};
