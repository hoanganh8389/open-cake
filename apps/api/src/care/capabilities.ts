// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 11:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-210: MỘT chỗ trả lời "tài khoản này làm được gì" cho cả máy chủ (chặn) lẫn màn (ẩn / mờ nút).
//   Máy kết nối đã khai (account.status) ⇒ theo lời khai. Chưa khai ⇒ chỉ gửi chữ; Zalo cá nhân gửi được ảnh / tệp khi người cài bật CAKE_CONNECTOR_ATTACHMENTS=1.
import { CapabilitiesSchema, type Capabilities } from '@open-cake/contracts';

export function effectiveCapabilities(a: { channel: string; capabilities?: unknown }): Capabilities {
  const declared = CapabilitiesSchema.safeParse(a.capabilities);
  if (declared.success) return declared.data;
  const legacy = a.channel === 'zalo_personal' && process.env.CAKE_CONNECTOR_ATTACHMENTS === '1';
  return { operations: { 'message.send': { limits: { attachments: legacy ? ['image', 'file'] : [] } } } };
}
