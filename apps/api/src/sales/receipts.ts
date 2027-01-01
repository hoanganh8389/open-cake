// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-414: phiếu thu (tiền mặt / chuyển khoản / hãng nộp COD), bỏ phiếu ghi nhầm, lời khách báo. Tiền chỉ tính từ phiếu; bấm hai lần (cùng khoá) không thu hai lần.
import { documents } from '@bizcity/platform/core/documents';
import { cakeError, failure, newUlid, type Ctx, type Handler } from '../runtime.js';
import { dayVN, docRefOf, mirrorDoc, SALES_ORDER_DOC, SALES_RECEIPT_DOC } from './document.js';
import { locked, move } from './flow.js';
import { emit, mark } from './marks.js';
import { salesView } from './load.js';

const head = (id: string, o: { customer: { name: string; partnerCode: string }; branchCode: string | null }, status: string, date: string, total: number) =>
  ({ key: id, docNo: `PT-${id.slice(-6)}`, status, date, title: o.customer.name, partnerRef: o.customer.partnerCode, branch: o.branchCode, total });

export const receiptHandlers: Record<string, Handler> = {
  'cake.receipt.record': async (ctx: Ctx, i) => {
    const { tx, tenantId, actor } = ctx;
    const { o } = await locked(ctx, i, null);
    if (!['confirmed', 'shipping', 'delivered'].includes(o.status)) throw cakeError('CAKE_ORDER_TRANSITION');
    if (i.amount > o.due + 1e-9) throw cakeError('CAKE_ORDER_OVERPAID', `Số thu lớn hơn số còn thiếu (${o.due.toLocaleString('vi-VN')} đ).`, { field: 'amount' });
    const id = newUlid();
    const day = i.businessDate ?? dayVN();
    await tx.insertInto('sales_receipts').values({ tenant_id: tenantId, receipt_id: id, order_id: o.orderId, contact_id: o.contactId, method: i.method, collected_via: i.via, amount: i.amount, received_at: new Date(), business_date: day, reference: i.reference ?? null, note: i.note, received_by: actor }).execute();
    if (i.claimId) {
      const c = await tx.updateTable('sales_payment_claims').set({ receipt_id: id }).where('tenant_id', '=', tenantId).where('claim_id', '=', i.claimId).where('order_id', '=', o.orderId).where('receipt_id', 'is', null).executeTakeFirst();
      if (!c.numUpdatedRows) throw failure('NOT_FOUND', 'Không tìm thấy lời báo chuyển khoản còn chờ.');
    }
    const ref = docRefOf(SALES_RECEIPT_DOC.type, id);
    await mirrorDoc(tx, tenantId, SALES_RECEIPT_DOC.type, head(id, o, 'recorded', day, i.amount), actor);
    await documents.link(tx, tenantId, ref, docRefOf(SALES_ORDER_DOC.type, o.orderId), 'settles', actor);
    await mark(ctx, { ref, contactId: o.contactId, conversationId: o.conversationId, verb: 'recorded', rev: 1 });
    await emit(ctx, 'receipt.recorded', ref, { contact_id: o.contactId, amount: i.amount });
    return move(ctx, await salesView(ctx, o.orderId), o.status, 'paid', 'order.saved');
  },
  'cake.receipt.void': async (ctx, i) => {
    const { tx, tenantId, actor } = ctx;
    const { o } = await locked(ctx, i, null);
    const r = o.receipts.find((x) => x.receiptId === i.receiptId);
    if (!r) throw failure('NOT_FOUND', 'Không tìm thấy phiếu thu.');
    if (r.voidedAt) return o;
    // tiền đã hoàn không thể rút khỏi phiếu còn lại
    if (o.paid - r.amount < -1e-9) throw cakeError('CAKE_REFUND_TOO_MUCH', 'Tiền của phiếu này đã được hoàn, không bỏ được.');
    await tx.updateTable('sales_receipts').set({ voided_at: new Date(), void_reason: i.reason }).where('tenant_id', '=', tenantId).where('receipt_id', '=', i.receiptId).execute();
    const ref = docRefOf(SALES_RECEIPT_DOC.type, i.receiptId);
    await mirrorDoc(tx, tenantId, SALES_RECEIPT_DOC.type, head(i.receiptId, o, 'voided', r.businessDate, r.amount), actor, i.reason);
    await mark(ctx, { ref, contactId: o.contactId, conversationId: o.conversationId, verb: 'voided', rev: 1 });
    await emit(ctx, 'receipt.voided', ref, { contact_id: o.contactId });
    return move(ctx, await salesView(ctx, o.orderId), o.status, 'receipt-voided', 'order.saved');
  },
  'cake.receipt.claim': async (ctx, i) => {
    const { o } = await locked(ctx, i, null);
    if (!['confirmed', 'shipping', 'delivered'].includes(o.status)) throw cakeError('CAKE_ORDER_TRANSITION');
    await ctx.tx.insertInto('sales_payment_claims').values({ tenant_id: ctx.tenantId, claim_id: newUlid(), order_id: o.orderId, amount: i.amount, note: i.note, receipt_id: null, created_by: ctx.actor }).execute();
    return salesView(ctx, o.orderId);
  },
};
