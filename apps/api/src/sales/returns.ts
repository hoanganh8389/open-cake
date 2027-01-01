// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-415: phiếu trả (trả một phần, trả hết, giao hỏng) và hoàn tiền. Không trả quá số đã bán, không hoàn quá số khách đã trả.
import { returnable, returnLines, type SalesOrder } from '@open-cake/contracts';
import { documents } from '@bizcity/platform/core/documents';
import { cakeError, newUlid, type Ctx, type Handler } from '../runtime.js';
import { dayVN, docRefOf, mirrorDoc, SALES_ORDER_DOC, SALES_RETURN_DOC } from './document.js';
import { emit, mark } from './marks.js';
import { salesView } from './load.js';
import { locked, move } from './flow.js';

export type ReturnInput = { cause: 'return' | 'delivery_failed' | 'cancel'; reason: string; want: { lineKey: string; qty: number }[]; refundMethod: string; refundAmount: number };

export async function writeReturn(ctx: Ctx, o: SalesOrder, i: ReturnInput): Promise<void> {
  const { tx, tenantId, actor } = ctx;
  const lines = returnLines(o.lines, o.returns, i.want);
  if (!lines) throw cakeError('CAKE_RETURN_TOO_MANY');
  if (i.refundAmount > o.paid + 1e-9 || (i.refundAmount > 0 && (i.refundMethod === 'none' || i.refundMethod === 'credit'))) throw cakeError('CAKE_REFUND_TOO_MUCH');
  const id = newUlid();
  const day = dayVN();
  await tx.insertInto('sales_returns').values({ tenant_id: tenantId, return_id: id, order_id: o.orderId, contact_id: o.contactId, cause: i.cause, reason: i.reason, refund_method: i.refundMethod, refund_amount: i.refundAmount, business_date: day, created_by: actor }).execute();
  if (lines.length) await tx.insertInto('sales_return_lines').values(lines.map((l) => ({ tenant_id: tenantId, return_id: id, line_key: l.lineKey, qty: l.qty, gross: l.gross }))).execute();
  const ref = docRefOf(SALES_RETURN_DOC.type, id);
  await mirrorDoc(tx, tenantId, SALES_RETURN_DOC.type, { key: id, docNo: `TH-${id.slice(-6)}`, status: 'created', date: day, title: o.customer.name, partnerRef: o.customer.partnerCode, branch: o.branchCode, total: lines.reduce((s, l) => s + l.gross, 0) }, actor, i.reason);
  await documents.link(tx, tenantId, ref, docRefOf(SALES_ORDER_DOC.type, o.orderId), 'reverses', actor);
  await mark(ctx, { ref, contactId: o.contactId, conversationId: o.conversationId, verb: 'created', rev: 1 });
  await emit(ctx, 'return.created', ref, { contact_id: o.contactId, order_ref: docRefOf(SALES_ORDER_DOC.type, o.orderId) });
}

export const returnHandlers: Record<string, Handler> = {
  'cake.return.create': async (ctx, i) => {
    const { o } = await locked(ctx, i, null);
    if (o.status !== 'delivered') throw cakeError('CAKE_ORDER_TRANSITION');
    await writeReturn(ctx, o, { cause: 'return', reason: i.reason, want: i.lines, refundMethod: i.refundMethod, refundAmount: i.refundAmount });
    const after = await salesView(ctx, o.orderId);
    const left = [...returnable(after.lines, after.returns).values()].reduce((s, x) => s + x.qty, 0);
    // trả hết ⇒ đơn "đã trả"; trả một phần thì vẫn "đã giao" (§4.2).
    return left > 0 ? move(ctx, after, after.status, 'partly-returned', 'order.saved') : move(ctx, after, 'returned', 'returned', 'order.returned', {}, i.reason);
  },
};
