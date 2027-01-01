// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-410: trạng thái đơn bán cake.order là một bảng duy nhất (máy chủ, bộ giả lập và màn cùng dùng). Tiền và giao chứng từ là hai trục khác, không nằm ở đây.
export const SALES_ORDER_STATUSES = ['draft', 'confirmed', 'shipping', 'delivered', 'returned', 'cancelled'] as const;
export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];

/** Lệnh đổi trạng thái. `pickup` = khách cầm hàng tại chỗ (bàn giao và giao xong cùng lúc); `return-all` = phiếu trả hết hàng. */
export const ORDER_COMMANDS = ['save', 'confirm', 'reopen', 'hand-over', 'pickup', 'deliver', 'fail-delivery', 'return-all', 'cancel'] as const;
export type OrderCommand = (typeof ORDER_COMMANDS)[number];

const TABLE: Record<SalesOrderStatus, Partial<Record<OrderCommand, SalesOrderStatus>>> = {
  draft: { save: 'draft', confirm: 'confirmed', cancel: 'cancelled' },
  confirmed: { reopen: 'draft', 'hand-over': 'shipping', pickup: 'delivered', cancel: 'cancelled' },
  shipping: { deliver: 'delivered', 'fail-delivery': 'returned' },
  delivered: { 'return-all': 'returned' },
  returned: {},
  cancelled: {},
};

/** Trạng thái sau lệnh; tổ hợp không có trong bảng ⇒ null (người gọi trả CAKE_ORDER_TRANSITION). */
export const nextOrderStatus = (status: SalesOrderStatus, command: OrderCommand): SalesOrderStatus | null => TABLE[status][command] ?? null;

/** Việc màn được phép bày nút: lệnh trạng thái cộng việc về tiền / hàng. Màn không tự suy — đọc `allowed[]` máy chủ trả. */
export const ORDER_ACTS = ['save', 'confirm', 'reopen', 'hand-over', 'deliver', 'fail-delivery', 'cancel', 'receipt', 'return', 'reorder'] as const;
export type OrderAct = (typeof ORDER_ACTS)[number];

/** Quyền cần cho từng việc. */
export const ACT_PERMISSION: Record<OrderAct, string> = {
  save: 'cake:don-lap', confirm: 'cake:don-lap', reopen: 'cake:don-lap', cancel: 'cake:don-lap', reorder: 'cake:don-lap',
  'hand-over': 'cake:don-giao', deliver: 'cake:don-giao', 'fail-delivery': 'cake:don-giao', receipt: 'cake:don-thu', return: 'cake:don-tra',
};

export function allowedActs(o: { status: SalesOrderStatus; fulfilment: 'carrier' | 'pickup'; due: number; returnableQty: number }, can: (permission: string) => boolean): OrderAct[] {
  const acts: OrderAct[] = [];
  const t = TABLE[o.status];
  if (t.save) acts.push('save');
  if (t.confirm) acts.push('confirm');
  if (t.reopen) acts.push('reopen');
  if (t['hand-over'] || t.pickup) acts.push('hand-over');
  if (t.deliver) acts.push('deliver');
  if (t['fail-delivery']) acts.push('fail-delivery');
  if (t.cancel) acts.push('cancel');
  if (['confirmed', 'shipping', 'delivered'].includes(o.status) && o.due > 0) acts.push('receipt');
  if (o.status === 'delivered' && o.returnableQty > 0) acts.push('return');
  if (o.status !== 'draft') acts.push('reorder');
  return acts.filter((a) => can(ACT_PERMISSION[a]));
}

/** Mã ngắn để đọc: `DH-` + 6 ký tự cuối của id. */
export const salesOrderCode = (id: string) => `DH-${id.slice(-6)}`;
export const quoteCode = (id: string) => `BG-${id.slice(-6)}`;
