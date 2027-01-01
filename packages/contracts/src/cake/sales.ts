// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-411…419: khuôn đơn bán, phiếu thu, phiếu trả và báo giá của CRM (chạy một mình, S0). Chưa gửi gì sang Kế toán.
import { z } from 'zod';
import { ORDER_ACTS, SALES_ORDER_STATUSES } from './order-state.js';

export const Ulid = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/);
const Iso = z.string();
export const DayVN = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const ShipToInput = z.object({ name: z.string().trim().min(1).max(120), phone: z.string().regex(/^\+?[0-9]{8,15}$/), address: z.string().trim().min(5).max(300) });
export const LineInput = z.object({ lineKey: Ulid.optional(), itemId: Ulid, qty: z.number().positive().max(100000) });

export const SalesLineSchema = z.object({
  lineKey: Ulid, itemId: Ulid, sku: z.string(), name: z.string(), unit: z.string(), unitQty: z.number().positive(), unitRatio: z.number().positive(), qtyBase: z.number().positive(),
  unitPrice: z.number().min(0), discount: z.number().min(0), gross: z.number(), taxCode: z.string(), net: z.number(), tax: z.number(),
});
export type SalesLine = z.infer<typeof SalesLineSchema>;

export const SalesReceiptSchema = z.object({
  receiptId: Ulid, method: z.enum(['TM', 'CK']), via: z.enum(['direct', 'carrier']), amount: z.number().positive(), receivedAt: Iso, businessDate: DayVN,
  reference: z.string().nullable(), note: z.string(), receivedBy: z.string(), voidedAt: Iso.nullable(), voidReason: z.string().nullable(),
});
export const ClaimSchema = z.object({ claimId: Ulid, amount: z.number().positive(), note: z.string(), createdAt: Iso, receiptId: Ulid.nullable() });
export const ReturnSchema = z.object({
  returnId: Ulid, cause: z.enum(['return', 'delivery_failed', 'cancel']), reason: z.string(), refundMethod: z.enum(['none', 'TM', 'CK', 'credit']), refundAmount: z.number().min(0),
  businessDate: DayVN, createdBy: z.string(), createdAt: Iso, lines: z.array(z.object({ lineKey: Ulid, qty: z.number().positive(), gross: z.number() })),
});

export const SalesOrderSchema = z.object({
  orderId: Ulid, code: z.string(), contactId: Ulid, conversationId: Ulid.nullable(), status: z.enum(SALES_ORDER_STATUSES),
  version: z.number().int().min(1), rev: z.number().int().min(1), branchCode: z.string().nullable(), channelCode: z.string().nullable(),
  customer: z.object({ name: z.string(), phone: z.string().nullable(), partnerCode: z.string(), verified: z.boolean() }),
  shipTo: ShipToInput.nullable(), fulfilment: z.enum(['carrier', 'pickup']), payment: z.enum(['cod', 'prepaid']),
  carrier: z.string().nullable(), trackingCode: z.string().nullable(), shipFee: z.number().min(0), note: z.string(),
  lines: z.array(SalesLineSchema), total: z.number(), net: z.number(), tax: z.number(),
  payable: z.number(), paid: z.number(), due: z.number(), codHeld: z.number(), moneyStatus: z.enum(['unpaid', 'partial', 'paid', 'over']),
  ledgerStatus: z.literal('not_configured'),
  receipts: z.array(SalesReceiptSchema), claims: z.array(ClaimSchema), returns: z.array(ReturnSchema),
  sourceQuoteId: Ulid.nullable(), allowed: z.array(z.enum(ORDER_ACTS)),
  history: z.array(z.object({ verb: z.string(), at: Iso, by: z.string(), reason: z.string().nullable() })),
  soldAt: Iso.nullable(), createdAt: Iso, updatedAt: Iso,
});
export type SalesOrder = z.infer<typeof SalesOrderSchema>;

export const SalesQuoteSchema = z.object({
  quoteId: Ulid, code: z.string(), contactId: Ulid, conversationId: Ulid.nullable(), status: z.enum(['draft', 'sent', 'accepted', 'expired']),
  validUntil: DayVN, rev: z.number().int().min(1), lines: z.array(SalesLineSchema), total: z.number(), note: z.string(), orderId: Ulid.nullable(),
  createdAt: Iso, updatedAt: Iso,
});
export type Quote = z.infer<typeof SalesQuoteSchema>;

/** Gợi ý điền sẵn cho sheet đơn: người nhận / địa chỉ / món của đơn gần nhất của khách. */
export const OrderPrefillSchema = z.object({
  shipTo: ShipToInput.nullable(), lines: z.array(z.object({ itemId: Ulid, qty: z.number().positive(), name: z.string(), sku: z.string(), unit: z.string(), price: z.number() })),
  fromCode: z.string().nullable(),
});
export type OrderPrefill = z.infer<typeof OrderPrefillSchema>;

export const OrderJourneySchema = z.object({
  orders: z.array(SalesOrderSchema), quotes: z.array(SalesQuoteSchema),
  totals: z.object({ ordered: z.number(), paid: z.number(), due: z.number(), orderCount: z.number().int() }),
});
export type OrderJourney = z.infer<typeof OrderJourneySchema>;
