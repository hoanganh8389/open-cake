// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-419: ghi nháp, đổi trạng thái, đọc đơn bán — theo luật máy chủ (apps/api/src/sales).
import { money, nextOrderStatus, returnLines, salesOrderCode, sumLines, type OrderCommand, type SalesLine, type SalesOrder } from '@open-cake/contracts';
import { iso, type Store } from './store.js';
import { customer, fail, family, findOrder, missing, priceWanted, quotes, sales, settle, ulid, today, type Any, type SalesStore } from './sales-store.js';

const channelOf = (s: Store, conversationId: string | null) => {
  if (!conversationId) return null;
  const c = s.conversations.find((x) => x.conversationId === conversationId);
  const a = s.accounts.find((x) => x.channelAccountId === c?.channelAccountId);
  return a ? (a.channel.startsWith('zalo') ? 'ZALO' : 'FACEBOOK') : null;
};

export function writeDraft(s: SalesStore, d: Any & { lines?: SalesLine[] }): SalesOrder {
  const prev = d.orderId ? findOrder(s, d.orderId) : null;
  if (!prev) {
    const open = sales(s).find((o) => o.status === 'draft' && o.contactId === d.contactId && o.conversationId === d.conversationId);
    if (open) throw fail('CAKE_ORDER_DRAFT_EXISTS');
  }
  const lines = d.lines ?? priceWanted(s, d.wants, prev?.lines);
  const sum = sumLines(lines);
  const id = prev?.orderId ?? ulid(s);
  const now = iso(s.now());
  const o: SalesOrder = {
    orderId: id, code: salesOrderCode(id), contactId: d.contactId, conversationId: d.conversationId, status: 'draft', version: prev?.version ?? 1, rev: prev ? prev.rev + 1 : 1,
    branchCode: null, channelCode: d.channelCode ?? prev?.channelCode ?? channelOf(s, d.conversationId), customer: customer(s, d.contactId), shipTo: d.shipTo ?? null,
    fulfilment: d.fulfilment, payment: d.payment, carrier: d.carrier ?? null, trackingCode: null, shipFee: d.shipFee, note: d.note,
    lines, total: sum.total, net: sum.net, tax: sum.tax, payable: 0, paid: 0, due: 0, codHeld: 0, moneyStatus: 'unpaid', ledgerStatus: 'not_configured',
    receipts: prev?.receipts ?? [], claims: prev?.claims ?? [], returns: prev?.returns ?? [], sourceQuoteId: prev?.sourceQuoteId ?? d.sourceQuoteId ?? null,
    allowed: [], history: prev?.history ?? [], soldAt: null, createdAt: prev?.createdAt ?? now, updatedAt: now,
  };
  if (prev) Object.assign(prev, o); else sales(s).unshift(o);
  return settle(s, prev ?? o, 'draft');
}

export function locked(s: SalesStore, i: Any, command: OrderCommand | null) {
  const o = findOrder(s, i.orderId);
  if (i.expectedRev !== undefined && i.expectedRev !== o.rev) throw fail('CAKE_ORDER_STALE');
  const next = command ? nextOrderStatus(o.status, command) : o.status;
  if (!next) throw fail('CAKE_ORDER_TRANSITION');
  return { o, next };
}
export function move(s: Store, o: SalesOrder, next: SalesOrder['status'], verb: string, patch: Partial<SalesOrder> = {}, reason?: string) {
  if (next === 'draft' && o.status !== 'draft') o.version += 1;
  Object.assign(o, patch, { status: next, rev: o.rev + 1 });
  return settle(s, o, verb, reason);
}

export type Back = { cause: 'return' | 'delivery_failed' | 'cancel'; reason: string; want: { lineKey: string; qty: number }[]; refundMethod: 'none' | 'TM' | 'CK' | 'credit'; refundAmount: number };
export function addReturn(s: Store, o: SalesOrder, b: Back) {
  const lines = returnLines(o.lines, o.returns, b.want);
  if (!lines) throw fail('CAKE_RETURN_TOO_MANY');
  if (b.refundAmount > o.paid + 1e-9 || (b.refundAmount > 0 && (b.refundMethod === 'none' || b.refundMethod === 'credit'))) throw fail('CAKE_REFUND_TOO_MUCH');
  o.returns.push({ returnId: ulid(s), cause: b.cause, reason: b.reason, refundMethod: b.refundMethod, refundAmount: b.refundAmount, businessDate: today(s), createdBy: 'user:7', createdAt: iso(s.now()), lines });
}

export const salesOrderHandlers: Record<string, (s: Store, i: Any) => unknown> = {
  'cake.order.list': (st, i) => {
    const s = st as SalesStore;
    const ids = i.contactId ? family(s, i.contactId) : null;
    return sales(s).filter((o) => (!i.orderId || o.orderId === i.orderId) && (!ids || ids.includes(o.contactId)) && (!i.conversationId || o.conversationId === i.conversationId));
  },
  'cake.order.journey': (st, i) => {
    const s = st as SalesStore;
    const ids = family(s, i.contactId);
    const orders = sales(s).filter((o) => ids.includes(o.contactId));
    const live = orders.filter((o) => o.status !== 'draft' && o.status !== 'cancelled');
    const total = (k: 'payable' | 'paid' | 'due') => money(live.reduce((a, o) => a + o[k], 0));
    return { orders, quotes: quotes(s).filter((q) => ids.includes(q.contactId)), totals: { ordered: total('payable'), paid: total('paid'), due: total('due'), orderCount: live.length } };
  },
  'cake.order.prefill': (st, i) => {
    const s = st as SalesStore;
    const ids = family(s, i.contactId);
    const o = sales(s).find((x) => ids.includes(x.contactId) && x.status !== 'draft' && x.status !== 'cancelled');
    if (!o) return { shipTo: null, lines: [], fromCode: null };
    return { shipTo: o.shipTo, fromCode: o.code, lines: o.lines.map((l) => ({ itemId: l.itemId, qty: l.unitQty, name: l.name, sku: l.sku, unit: l.unit, price: l.unitPrice })) };
  },
  'cake.order.save': (st, i) => {
    const s = st as SalesStore;
    let conversationId: string | null = i.conversationId ?? null;
    if (i.orderId) {
      const { o } = locked(s, i, null);
      if (o.status !== 'draft') throw fail('CAKE_ORDER_TRANSITION');
      if (o.contactId !== i.contactId) throw fail('CAKE_ORDER_CONTACT_FIXED');
      conversationId = o.conversationId;
    }
    return writeDraft(s, { ...i, orderId: i.orderId ?? null, conversationId, wants: i.lines, lines: undefined });
  },
  'cake.order.reorder': (st, i) => {
    const s = st as SalesStore;
    if (i.orderId) {
      const o = findOrder(s, i.orderId);
      return writeDraft(s, { contactId: o.contactId, conversationId: i.conversationId ?? o.conversationId, wants: o.lines.map((l) => ({ itemId: l.itemId, qty: l.unitQty })), shipTo: o.shipTo, fulfilment: o.fulfilment, payment: o.payment, carrier: o.carrier, shipFee: o.shipFee, note: '', channelCode: i.conversationId ? null : o.channelCode });
    }
    const q = ((s as Store & { orders?: Any[] }).orders ?? []).find((x) => x.orderRequestId === i.orderRequestId);
    if (!q) throw missing('Không tìm thấy yêu cầu đặt hàng.');
    return writeDraft(s, { contactId: q.contactId, conversationId: i.conversationId ?? q.conversationId, wants: (q.lines as Any[]).map((l) => ({ itemId: l.itemId, qty: l.qty })), shipTo: q.shipTo, fulfilment: q.shipping, payment: q.payment === 'cod' ? 'cod' : 'prepaid', carrier: q.preferredCarrier, shipFee: 0, note: q.note });
  },
  'cake.order.confirm': (st, i) => {
    const { o, next } = locked(st as SalesStore, i, 'confirm');
    const need = o.fulfilment === 'carrier' && !o.shipTo ? 'shipTo' : null;
    if (need) throw fail('CAKE_ORDER_INCOMPLETE', undefined, { field: need });
    return move(st, o, next, 'confirmed', { channelCode: o.channelCode ?? 'KHAC' });
  },
  'cake.order.reopen': (st, i) => { const { o, next } = locked(st as SalesStore, i, 'reopen'); return move(st, o, next, 'reopened'); },
  'cake.order.hand-over': (st, i) => {
    const pickup = findOrder(st as SalesStore, i.orderId).fulfilment === 'pickup';
    const { o, next } = locked(st as SalesStore, i, pickup ? 'pickup' : 'hand-over');
    return move(st, o, next, pickup ? 'delivered' : 'shipped', { soldAt: iso(st.now()), carrier: i.carrier ?? o.carrier, trackingCode: i.trackingCode ?? null });
  },
  'cake.order.deliver': (st, i) => { const { o, next } = locked(st as SalesStore, i, 'deliver'); return move(st, o, next, 'delivered'); },
  'cake.order.fail-delivery': (st, i) => {
    const { o, next } = locked(st as SalesStore, i, 'fail-delivery');
    if (o.paid > 0 && i.refundMethod === 'none') throw fail('CAKE_ORDER_HAS_MONEY');
    addReturn(st, o, { cause: 'delivery_failed', reason: i.reason, want: o.lines.map((l) => ({ lineKey: l.lineKey, qty: l.unitQty })), refundMethod: i.refundMethod, refundAmount: i.refundMethod === 'TM' || i.refundMethod === 'CK' ? o.paid : 0 });
    return move(st, o, next, 'returned', {}, i.reason);
  },
  'cake.order.cancel': (st, i) => {
    const { o, next } = locked(st as SalesStore, i, 'cancel');
    if (o.paid > 0) {
      if (!i.refundMethod || i.refundMethod === 'none') throw fail('CAKE_ORDER_HAS_MONEY');
      addReturn(st, o, { cause: 'cancel', reason: i.reason, want: [], refundMethod: i.refundMethod, refundAmount: i.refundMethod === 'credit' ? 0 : o.paid });
    }
    return move(st, o, next, 'cancelled', {}, i.reason);
  },
};
