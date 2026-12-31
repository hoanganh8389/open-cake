// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-1/5/7 — đọc tồn Kế Toán (cake.stock.read), yêu cầu đặt hàng cake.order_request (nháp / huỷ; KHÔNG phải chứng từ kế toán).
//   Giá trên yêu cầu lấy từ bảng giá công ty, nhân viên CRM không sửa.
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: gửi sang Open POS và kết nối cửa hàng đã gỡ. Các trường sendState / posRef / orderRef / rejectReason / expiresAt chỉ còn để đọc lịch sử.
import { z } from 'zod';
import { defineActionSpec } from '../base/action.js';

const Ulid = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/);
const BranchCode = z.string().regex(/^[A-Z0-9_.-]{1,20}$/);
const Iso = z.string();

export const ORDER_STATUSES = ['draft', 'pending', 'confirmed', 'shipped', 'delivered', 'returned', 'rejected', 'expired', 'cancelled'] as const;
export const OrderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const StockRowSchema = z.object({
  itemId: Ulid, onHand: z.number(), pendingOut: z.number(), held: z.number(), available: z.number(), error: z.string().nullable(),
});
export const StockReadSchema = z.object({
  /** `none`: đơn vị chưa nối Kế Toán hoặc Kế Toán không trả lời ⇒ giao diện không hiện nhãn tồn. */
  source: z.enum(['ketoan', 'none']), branchCode: BranchCode.nullable(), asOf: Iso.nullable(), rows: z.array(StockRowSchema),
});
export type StockRead = z.infer<typeof StockReadSchema>;

export const ShipToSchema = z.object({ name: z.string().trim().min(1).max(120), phone: z.string().regex(/^\+?[0-9]{8,15}$/), address: z.string().trim().min(5).max(300) });
export const OrderLineSchema = z.object({
  line: z.number().int().min(1), itemId: Ulid, sku: z.string(), name: z.string(), uom: z.string(), qty: z.number().positive(), price: z.number().min(0), amount: z.number().min(0),
});
export const OrderEventSchema = z.object({ type: z.string(), at: Iso, data: z.record(z.string(), z.unknown()) });
export const OrderRequestSchema = z.object({
  orderRequestId: Ulid,
  /** Mã ngắn để đọc: `YC-` + 6 ký tự cuối của id. */
  code: z.string(),
  contactId: Ulid, conversationId: Ulid.nullable(),
  status: OrderStatusSchema,
  /** lịch sử của đường cửa hàng đã gỡ: `queued` = chưa tới được, `sent` = cửa hàng đã nhận. */
  sendState: z.enum(['none', 'queued', 'sent']), lastError: z.string().nullable(),
  version: z.number().int().min(1), branchCode: BranchCode.nullable(),
  customer: z.object({ name: z.string(), phone: z.string().nullable(), partnerCode: z.string(), verified: z.boolean() }),
  shipTo: ShipToSchema.nullable(),
  lines: z.array(OrderLineSchema),
  payment: z.enum(['cod', 'bank_transfer']), shipping: z.enum(['carrier', 'pickup']), preferredCarrier: z.string().nullable(),
  note: z.string(), total: z.number(),
  posRef: z.string().nullable(), orderRef: z.string().nullable(), rejectReason: z.string().nullable(),
  events: z.array(OrderEventSchema),
  createdAt: Iso, updatedAt: Iso, expiresAt: Iso.nullable(),
  // [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: yêu cầu đã rời nháp khi đường cửa hàng bị gỡ — chỉ đọc.
  legacyClosedAt: Iso.nullable(),
});
export type OrderRequest = z.infer<typeof OrderRequestSchema>;

export const stockRead = defineActionSpec({
  id: 'cake.stock.read', capability: 'cake.order.manage', title: 'Tồn kho theo Kế Toán', kind: 'query',
  input: z.object({ itemIds: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}(,[0-9A-HJKMNP-TV-Z]{26}){0,49}$/, 'tối đa 50 mã hàng, cách nhau dấu phẩy') }),
  output: StockReadSchema, permission: 'cake:catalog-xem', risk: 'read', expose: { rest: 'GET /api/v1/stock', mcp: 'read', ui: true },
});
export const orderRequestList = defineActionSpec({
  id: 'cake.order-request.list', capability: 'cake.order.manage', title: 'Yêu cầu đặt hàng', kind: 'query',
  // [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: legacyPending = mọi yêu cầu bị đóng khi đang chờ cửa hàng (phải hỏi cửa hàng).
  input: z.object({ contactId: Ulid.optional(), conversationId: Ulid.optional(), legacyPending: z.boolean().optional() }).refine((v) => !!(v.contactId ?? v.conversationId ?? v.legacyPending), { message: 'cần contactId hoặc conversationId' }),
  output: z.array(OrderRequestSchema), permission: 'cake:don-xem', risk: 'read', expose: { rest: 'GET /api/v1/order-requests', mcp: 'read', ui: true },
});
export const orderRequestSave = defineActionSpec({
  id: 'cake.order-request.save', capability: 'cake.order.manage', title: 'Lưu yêu cầu đặt hàng (nháp)', kind: 'command',
  input: z.object({
    orderRequestId: Ulid.optional(), contactId: Ulid, conversationId: Ulid.optional(),
    lines: z.array(z.object({ itemId: Ulid, qty: z.number().positive().max(100000), note: z.string().max(200).optional() })).min(1).max(200),
    shipTo: ShipToSchema.optional(), payment: z.enum(['cod', 'bank_transfer']).default('cod'),
    shipping: z.enum(['carrier', 'pickup']).default('carrier'), preferredCarrier: z.string().regex(/^[A-Z0-9_]{2,20}$/).optional(), note: z.string().max(500).default(''),
  }).refine((v) => v.shipping === 'pickup' || !!v.shipTo, { message: 'gửi hãng vận chuyển cần địa chỉ giao', path: ['shipTo'] }),
  output: OrderRequestSchema, permission: 'cake:don-lap', risk: 'medium', idempotent: true, reasons: ['CAKE_ORDER_LOCKED', 'CAKE_ORDER_CONTACT_FIXED', 'CAKE_ITEM_NO_PRICE'],
  emits: ['bizcity.cake.order_request.saved'], expose: { rest: 'POST /api/v1/order-requests', mcp: 'propose', ui: true },
});
export const orderRequestCancel = defineActionSpec({
  id: 'cake.order-request.cancel', capability: 'cake.order.manage', title: 'Huỷ yêu cầu đặt hàng', kind: 'command',
  input: z.object({ orderRequestId: Ulid, reason: z.string().max(300).default('') }), output: OrderRequestSchema, permission: 'cake:don-lap', risk: 'medium', idempotent: true,
  reasons: ['CAKE_ORDER_LOCKED'], emits: ['bizcity.cake.order_request.cancelled'], expose: { rest: 'POST /api/v1/order-requests/:orderRequestId/cancel', ui: true },
});
export const ORDER_ACTIONS = [stockRead, orderRequestList, orderRequestSave, orderRequestCancel] as const;

/** Mã ngắn hiển thị (mockup đã duyệt): `YC-` + 6 ký tự cuối. */
export const orderCode = (orderRequestId: string) => `YC-${orderRequestId.slice(-6)}`;
