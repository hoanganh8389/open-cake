// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413…418: action đơn bán. Mỗi lệnh ghi đòi khoá chống lặp; `expectedRev` khác bản máy chủ ⇒ CAKE_ORDER_STALE (hai người cùng sửa không đè nhau).
import { z } from 'zod';
import { defineActionSpec } from '../base/action.js';
import { DayVN, LineInput, OrderJourneySchema, OrderPrefillSchema, SalesQuoteSchema, SalesOrderSchema, ShipToInput, Ulid } from './sales.js';

const CAP = 'cake.order.manage';
const ev = (v: string) => `bizcity.cake.${v}`;
const Rev = z.number().int().min(1).optional();
const Reason = z.string().trim().min(1, 'CAKE_REASON_REQUIRED').max(300);
const STALE = 'CAKE_ORDER_STALE';
const TRANS = 'CAKE_ORDER_TRANSITION';

const cmd = <I extends z.ZodTypeAny>(a: { id: string; title: string; permission: string; input: I; rest: `POST /api/v1/${string}`; emits: string[]; reasons: string[]; mcp?: 'propose' }) =>
  defineActionSpec({ id: a.id, capability: CAP, title: a.title, kind: 'command', input: a.input, output: SalesOrderSchema, permission: a.permission, risk: 'medium', idempotent: true,
    emits: a.emits, reasons: a.reasons, expose: { rest: a.rest, ui: true, ...(a.mcp ? { mcp: a.mcp } : {}) } });
const onOrder = { orderId: Ulid, expectedRev: Rev };

export const salesOrderList = defineActionSpec({
  id: 'cake.order.list', capability: CAP, title: 'Đơn bán', kind: 'query',
  input: z.object({ contactId: Ulid.optional(), conversationId: Ulid.optional(), orderId: Ulid.optional() }).refine((v) => !!(v.contactId ?? v.conversationId ?? v.orderId), { message: 'cần contactId, conversationId hoặc orderId' }),
  output: z.array(SalesOrderSchema), permission: 'cake:don-xem', risk: 'read', expose: { rest: 'GET /api/v1/orders', mcp: 'read', ui: true },
});
export const salesOrderPrefill = defineActionSpec({
  id: 'cake.order.prefill', capability: CAP, title: 'Điền sẵn đơn từ lần trước', kind: 'query',
  input: z.object({ contactId: Ulid }), output: OrderPrefillSchema, permission: 'cake:don-xem', risk: 'read', expose: { rest: 'GET /api/v1/orders/prefill', ui: true },
});
export const salesOrderJourney = defineActionSpec({
  id: 'cake.order.journey', capability: CAP, title: 'Vòng đời đơn của khách', kind: 'query',
  input: z.object({ contactId: Ulid }), output: OrderJourneySchema, permission: 'cake:don-xem', risk: 'read', expose: { rest: 'GET /api/v1/orders/journey', mcp: 'read', ui: true },
});
export const salesOrderSave = cmd({
  id: 'cake.order.save', title: 'Lưu đơn nháp', permission: 'cake:don-lap', rest: 'POST /api/v1/orders', emits: [ev('order.saved')], mcp: 'propose',
  reasons: [STALE, TRANS, 'CAKE_ORDER_CONTACT_FIXED', 'CAKE_ORDER_DRAFT_EXISTS', 'CAKE_ITEM_NO_PRICE'],
  input: z.object({
    orderId: Ulid.optional(), expectedRev: Rev, contactId: Ulid, conversationId: Ulid.optional(), lines: z.array(LineInput).min(1).max(200),
    shipTo: ShipToInput.optional(), fulfilment: z.enum(['carrier', 'pickup']).default('carrier'), payment: z.enum(['cod', 'prepaid']).default('cod'),
    carrier: z.string().regex(/^[A-Z0-9_]{2,20}$/).optional(), shipFee: z.number().min(0).max(1e9).default(0), note: z.string().max(500).default(''),
    channelCode: z.string().regex(/^[A-Z0-9_]{2,20}$/).optional(),
  }),
});
export const salesOrderConfirm = cmd({ id: 'cake.order.confirm', title: 'Chốt đơn', permission: 'cake:don-lap', rest: 'POST /api/v1/orders/:orderId/confirm', emits: [ev('order.confirmed')], reasons: [STALE, TRANS, 'CAKE_ORDER_INCOMPLETE'], input: z.object(onOrder) });
export const salesOrderReopen = cmd({ id: 'cake.order.reopen', title: 'Sửa lại đơn đã chốt', permission: 'cake:don-lap', rest: 'POST /api/v1/orders/:orderId/reopen', emits: [ev('order.reopened')], reasons: [STALE, TRANS], input: z.object(onOrder) });
export const salesOrderHandOver = cmd({
  id: 'cake.order.hand-over', title: 'Bàn giao hàng', permission: 'cake:don-giao', rest: 'POST /api/v1/orders/:orderId/hand-over', emits: [ev('order.shipped'), ev('order.delivered')], reasons: [STALE, TRANS],
  input: z.object({ ...onOrder, carrier: z.string().trim().max(40).optional(), trackingCode: z.string().trim().max(60).optional() }),
});
export const salesOrderDeliver = cmd({ id: 'cake.order.deliver', title: 'Đã giao', permission: 'cake:don-giao', rest: 'POST /api/v1/orders/:orderId/deliver', emits: [ev('order.delivered')], reasons: [STALE, TRANS], input: z.object(onOrder) });
export const salesOrderFailDelivery = cmd({
  id: 'cake.order.fail-delivery', title: 'Giao hỏng, hàng về', permission: 'cake:don-giao', rest: 'POST /api/v1/orders/:orderId/fail-delivery', emits: [ev('order.returned'), ev('return.created')],
  reasons: [STALE, TRANS, 'CAKE_ORDER_HAS_MONEY'], input: z.object({ ...onOrder, reason: Reason, refundMethod: z.enum(['none', 'TM', 'CK', 'credit']).default('none') }),
});
export const salesOrderCancel = cmd({
  id: 'cake.order.cancel', title: 'Huỷ đơn', permission: 'cake:don-lap', rest: 'POST /api/v1/orders/:orderId/cancel', emits: [ev('order.cancelled')], reasons: [STALE, TRANS, 'CAKE_ORDER_HAS_MONEY'],
  input: z.object({ ...onOrder, reason: Reason, refundMethod: z.enum(['none', 'TM', 'CK', 'credit']).optional() }),
});
export const salesOrderReorder = cmd({
  id: 'cake.order.reorder', title: 'Lập đơn mới từ đơn cũ', permission: 'cake:don-lap', rest: 'POST /api/v1/orders/reorder', emits: [ev('order.saved')], reasons: ['CAKE_ORDER_DRAFT_EXISTS', 'CAKE_ITEM_NO_PRICE'],
  input: z.object({ orderId: Ulid.optional(), orderRequestId: Ulid.optional(), conversationId: Ulid.optional() }).refine((v) => !!v.orderId !== !!v.orderRequestId, { message: 'cần đúng một đơn nguồn' }),
});
export const salesReceiptRecord = cmd({
  id: 'cake.receipt.record', title: 'Ghi thu tiền', permission: 'cake:don-thu', rest: 'POST /api/v1/receipts', emits: [ev('receipt.recorded')], reasons: [STALE, TRANS, 'CAKE_ORDER_OVERPAID'],
  input: z.object({ ...onOrder, amount: z.number().positive().max(1e12), method: z.enum(['TM', 'CK']), via: z.enum(['direct', 'carrier']).default('direct'), businessDate: DayVN.optional(), reference: z.string().trim().max(80).optional(), note: z.string().max(300).default(''), claimId: Ulid.optional() }),
});
export const salesReceiptVoid = cmd({ id: 'cake.receipt.void', title: 'Bỏ phiếu thu ghi nhầm', permission: 'cake:don-thu', rest: 'POST /api/v1/receipts/void', emits: [ev('receipt.voided')], reasons: [STALE], input: z.object({ ...onOrder, receiptId: Ulid, reason: Reason }) });
export const salesClaimRecord = cmd({
  id: 'cake.receipt.claim', title: 'Ghi lời khách báo đã chuyển khoản', permission: 'cake:don-lap', rest: 'POST /api/v1/receipts/claims', emits: [], reasons: [TRANS],
  input: z.object({ ...onOrder, amount: z.number().positive().max(1e12), note: z.string().max(300).default('') }),
});
export const salesReturnCreate = cmd({
  id: 'cake.return.create', title: 'Nhận trả hàng', permission: 'cake:don-tra', rest: 'POST /api/v1/returns', emits: [ev('return.created'), ev('order.returned')],
  reasons: [STALE, TRANS, 'CAKE_RETURN_TOO_MANY', 'CAKE_REFUND_TOO_MUCH'],
  input: z.object({ ...onOrder, lines: z.array(z.object({ lineKey: Ulid, qty: z.number().positive() })).min(1).max(200), reason: Reason, refundMethod: z.enum(['none', 'TM', 'CK', 'credit']).default('none'), refundAmount: z.number().min(0).default(0) }),
});

const quoteCmd = <I extends z.ZodTypeAny>(a: { id: string; title: string; input: I; rest: `POST /api/v1/${string}`; emits: string[]; reasons: string[] }) =>
  defineActionSpec({ id: a.id, capability: CAP, title: a.title, kind: 'command', input: a.input, output: SalesQuoteSchema, permission: 'cake:don-lap', risk: 'medium', idempotent: true, emits: a.emits, reasons: a.reasons, expose: { rest: a.rest, ui: true } });
export const quoteSave = quoteCmd({
  id: 'cake.quote.save', title: 'Lưu báo giá', rest: 'POST /api/v1/quotes', emits: [], reasons: ['CAKE_QUOTE_STATE', 'CAKE_ITEM_NO_PRICE'],
  input: z.object({ quoteId: Ulid.optional(), contactId: Ulid, conversationId: Ulid.optional(), lines: z.array(LineInput).min(1).max(200), validUntil: DayVN.optional(), note: z.string().max(500).default('') }),
});
export const quoteSend = quoteCmd({ id: 'cake.quote.send', title: 'Đánh dấu đã gửi báo giá', rest: 'POST /api/v1/quotes/:quoteId/send', emits: [ev('quote.sent')], reasons: ['CAKE_QUOTE_STATE'], input: z.object({ quoteId: Ulid }) });
export const quoteAccept = defineActionSpec({
  id: 'cake.quote.accept', capability: CAP, title: 'Khách đồng ý: lập đơn theo giá đã báo', kind: 'command', input: z.object({ quoteId: Ulid }), output: SalesOrderSchema,
  permission: 'cake:don-lap', risk: 'medium', idempotent: true, emits: [ev('quote.accepted'), ev('order.saved')], reasons: ['CAKE_QUOTE_STATE', 'CAKE_ORDER_DRAFT_EXISTS'],
  expose: { rest: 'POST /api/v1/quotes/:quoteId/accept', ui: true },
});

export const SALES_ACTIONS = [
  salesOrderList, salesOrderPrefill, salesOrderJourney, salesOrderSave, salesOrderConfirm, salesOrderReopen, salesOrderHandOver, salesOrderDeliver, salesOrderFailDelivery,
  salesOrderCancel, salesOrderReorder, salesReceiptRecord, salesReceiptVoid, salesClaimRecord, salesReturnCreate, quoteSave, quoteSend, quoteAccept,
] as const;
