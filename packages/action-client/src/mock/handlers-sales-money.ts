// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-419: phiếu thu, phiếu trả, báo giá giả lập — theo luật máy chủ.
import { quoteCode, returnable, sumLines, type Quote } from '@open-cake/contracts';
import { addReturn, locked, move, writeDraft } from './handlers-sales.js';
import { fail, findOrder, missing, priceWanted, quotes, today, ulid, type Any, type SalesStore } from './sales-store.js';
import { iso, type Store } from './store.js';

const OPEN = ['confirmed', 'shipping', 'delivered'];
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const findQuote = (s: SalesStore, id: string) => {
  const q = quotes(s).find((x) => x.quoteId === id);
  if (!q) throw missing('Không tìm thấy báo giá.');
  if (q.status !== 'accepted' && q.validUntil < today(s)) q.status = 'expired';
  return q;
};

export const salesMoneyHandlers: Record<string, (s: Store, i: Any) => unknown> = {
  'cake.receipt.record': (st, i) => {
    const { o } = locked(st as SalesStore, i, null);
    if (!OPEN.includes(o.status)) throw fail('CAKE_ORDER_TRANSITION');
    if (i.amount > o.due + 1e-9) throw fail('CAKE_ORDER_OVERPAID', `Số thu lớn hơn số còn thiếu (${o.due.toLocaleString('vi-VN')} đ).`, { field: 'amount' });
    const claim = i.claimId ? o.claims.find((c) => c.claimId === i.claimId && !c.receiptId) : null;
    if (i.claimId && !claim) throw missing('Không tìm thấy lời báo chuyển khoản còn chờ.');
    const receiptId = ulid(st);
    o.receipts.push({ receiptId, method: i.method, via: i.via, amount: i.amount, receivedAt: iso(st.now()), businessDate: i.businessDate ?? today(st), reference: i.reference ?? null, note: i.note, receivedBy: 'user:7', voidedAt: null, voidReason: null });
    if (claim) claim.receiptId = receiptId;
    return move(st, o, o.status, 'paid');
  },
  'cake.receipt.void': (st, i) => {
    const { o } = locked(st as SalesStore, i, null);
    const r = o.receipts.find((x) => x.receiptId === i.receiptId);
    if (!r) throw missing('Không tìm thấy phiếu thu.');
    if (r.voidedAt) return o;
    if (o.paid - r.amount < -1e-9) throw fail('CAKE_REFUND_TOO_MUCH', 'Tiền của phiếu này đã được hoàn, không bỏ được.');
    Object.assign(r, { voidedAt: iso(st.now()), voidReason: i.reason });
    return move(st, o, o.status, 'receipt-voided');
  },
  'cake.receipt.claim': (st, i) => {
    const { o } = locked(st as SalesStore, i, null);
    if (!OPEN.includes(o.status)) throw fail('CAKE_ORDER_TRANSITION');
    o.claims.push({ claimId: ulid(st), amount: i.amount, note: i.note, createdAt: iso(st.now()), receiptId: null });
    return o;
  },
  'cake.return.create': (st, i) => {
    const { o } = locked(st as SalesStore, i, null);
    if (o.status !== 'delivered') throw fail('CAKE_ORDER_TRANSITION');
    addReturn(st, o, { cause: 'return', reason: i.reason, want: i.lines, refundMethod: i.refundMethod, refundAmount: i.refundAmount });
    const left = [...returnable(o.lines, o.returns).values()].reduce((a, x) => a + x.qty, 0);
    return left > 0 ? move(st, o, o.status, 'partly-returned') : move(st, o, 'returned', 'returned', {}, i.reason);
  },
  'cake.quote.save': (st, i) => {
    const s = st as SalesStore;
    const prev = i.quoteId ? findQuote(s, i.quoteId) : null;
    if (prev && (prev.status === 'accepted' || prev.contactId !== i.contactId)) throw fail('CAKE_QUOTE_STATE');
    const lines = priceWanted(st, i.lines, prev?.lines);
    const quoteId = prev?.quoteId ?? ulid(st);
    const now = iso(st.now());
    const q: Quote = {
      quoteId, code: quoteCode(quoteId), contactId: i.contactId, conversationId: prev?.conversationId ?? i.conversationId ?? null, status: 'draft', validUntil: i.validUntil ?? addDays(today(st), 7),
      rev: prev ? prev.rev + 1 : 1, lines, total: sumLines(lines).total, note: i.note, orderId: null, createdAt: prev?.createdAt ?? now, updatedAt: now,
    };
    if (prev) Object.assign(prev, q); else quotes(s).unshift(q);
    return prev ?? q;
  },
  'cake.quote.send': (st, i) => {
    const q = findQuote(st as SalesStore, i.quoteId);
    if (q.status === 'accepted' || q.status === 'expired') throw fail('CAKE_QUOTE_STATE');
    return Object.assign(q, { status: 'sent', updatedAt: iso(st.now()) });
  },
  'cake.quote.accept': (st, i) => {
    const s = st as SalesStore;
    const q = findQuote(s, i.quoteId);
    if (q.orderId) return findOrder(s, q.orderId);
    if (q.status === 'expired') throw fail('CAKE_QUOTE_STATE');
    const o = writeDraft(s, { contactId: q.contactId, conversationId: q.conversationId, lines: q.lines.map((l) => ({ ...l })), shipTo: null, fulfilment: 'carrier', payment: 'cod', shipFee: 0, note: q.note, sourceQuoteId: q.quoteId });
    Object.assign(q, { status: 'accepted', orderId: o.orderId, updatedAt: iso(st.now()) });
    return o;
  },
};
