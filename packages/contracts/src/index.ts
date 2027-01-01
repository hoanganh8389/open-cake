// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2026-11-24 03:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-002 — mặt công khai duy nhất của @open-cake/contracts.
//   base/ là bản đầu của hợp đồng nền (sẽ chuyển sang @bizcity/contracts — ADR-0003); cake/ và flex/ là của open-cake.
export * from './base/api.js';
export * from './base/errors.js';
export * from './base/event.js';
export * from './base/action.js';
export * from './cake/channel.js';
export * from './cake/entities.js';
export * from './cake/files.js'; // [2026-11-27 11:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-018 S018-4
export * from './cake/touch.js';
export * from './cake/channel-command.js';
export * from './cake/contact-contract.js';
export * from './cake/actions.js';
export * from './cake/facts.js'; // [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006
export * from './cake/templates.js'; // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-315
export * from './cake/team.js'; // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314
export * from './cake/orders.js'; // [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010
export * from './cake/partner.js';
// [2027-01-01 10:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-410…419: đơn bán
export * from './cake/order-state.js';
export * from './cake/sales-lines.js';
export * from './cake/sales-rules.js';
export * from './cake/sales.js';
export * from './cake/sales-actions.js';
export * from './cake/channel-ops.js';
export * from './cake/channel-link.js'; // [2026-11-26 09:55 PM Johnny Chu - Chu Hoàng Anh] KN K5 // [2026-11-26 08:43 PM Johnny Chu - Chu Hoàng Anh] KN K2b-3 // [2026-11-26 12:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-2/3
export * from './cake/staff.js'; // [2026-11-24 11:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-7 — nhân viên + vai & quyền
export * from './cake/apikeys.js'; // [2026-11-24 11:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-3 — khoá API
export * from './flex/registry.js';
export * from './flex/records.js';
export * from './catalog/standard.js';
export * from './catalog/entities.js';
export * from './catalog/actions.js';
export * from './catalog.js';
export * from './cake/legacy-action-ids.js'; // [2026-11-29 10:48 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — tên action cũ ⇒ mới
export * from './cake/find-facts.js';
export * from './cake/search.js';
export * from './cake/notes.js';
