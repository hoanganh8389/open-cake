// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2026-11-29 10:48 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — chủ chốt 2026-11-29 "đổi hẳn": mã action theo khuôn của lõi <module>.<thực-thể>.<động-từ>, gạch nối
/**
 * Mã action CŨ (gạch dưới, trước 2026-11-29) ⇒ mã MỚI. Lõi Open Silk chỉ nhận gạch nối (ID_RE của core/actions.ts), nên 26 mã đã đổi hẳn.
 *
 * Dùng cho hai việc, KHÔNG dùng để gọi action:
 *   1. Dữ liệu đã ghi bằng tên cũ: dòng audit_logs cũ GIỮ NGUYÊN (bảng có chuỗi băm — sửa một dòng là gãy bằng chứng); báo cáo / bộ lọc
 *      theo tên action đọc qua actionIdAliases() để gộp tên cũ và mới.
 *   2. Chống gửi trùng lúc chuyển: action_requests có thể còn khoá ghi bằng tên cũ ⇒ runtime tìm theo cả hai tên.
 */
export const LEGACY_ACTION_IDS: Readonly<Record<string, string>> = Object.freeze({
  'cake.catalog_category.list': 'cake.catalog-category.list',
  'cake.catalog_item.create': 'cake.catalog-item.create',
  'cake.catalog_item.get': 'cake.catalog-item.get',
  'cake.catalog_item.list': 'cake.catalog-item.list',
  'cake.catalog_item.update': 'cake.catalog-item.update',
  'cake.catalog_price.list': 'cake.catalog-price.list',
  'cake.catalog_price.set': 'cake.catalog-price.set',
  'cake.catalog_price_list.list': 'cake.catalog-price-list.list',
  'cake.catalog_source.get': 'cake.catalog-source.get',
  'cake.channel.connect_finish': 'cake.channel.connect-finish',
  'cake.channel.connect_start': 'cake.channel.connect-start',
  'cake.channel.connect_status': 'cake.channel.connect-status',
  'cake.channel.fb_login': 'cake.channel.fb-login',
  'cake.channel.members_set': 'cake.channel.members-set',
  'cake.channel_link.get': 'cake.channel-link.get',
  'cake.channel_link.set': 'cake.channel-link.set',
  'cake.channel_link.test': 'cake.channel-link.test',
  'cake.order_request.cancel': 'cake.order-request.cancel',
  'cake.order_request.list': 'cake.order-request.list',
  'cake.order_request.save': 'cake.order-request.save',
  'cake.order_request.send': 'cake.order-request.send',
  'cake.pos_link.get': 'cake.pos-link.get',
  'cake.pos_link.set': 'cake.pos-link.set',
  'cake.pos_link.test': 'cake.pos-link.test',
  'cake.role.rule_set': 'cake.role.rule-set',
  'cake.staff.set_active': 'cake.staff.set-active',
});

const BY_NEW: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(Object.entries(LEGACY_ACTION_IDS).map(([o, n]) => [n, o])));

/** Mọi tên của một action (mới trước, cũ sau nếu có). Truyền tên cũ cũng được. */
export function actionIdAliases(id: string): string[] {
  const now = LEGACY_ACTION_IDS[id] ?? id;
  const old = BY_NEW[now];
  return old ? [now, old] : [now];
}
