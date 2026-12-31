// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 02:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-102/103: gắn đơn vị cho mã chạy NGOÀI yêu cầu đã đăng nhập (đăng nhập, cổng máy kết nối, job cài đặt, gieo dữ liệu).
//   RLS đóng khi thiếu đơn vị (lõi ≥ 0.9.18): pool của nền đặt bizcity.tenant_id theo ngữ cảnh này mỗi lần mượn kết nối. Chỉ gọi với đơn vị ĐÃ được xác định đáng tin
//   (vé đã kiểm chữ ký, khoá nối, mã đơn vị của người cài) và gọi TRƯỚC khi mở giao dịch. Giữ nguyên requestId / site của yêu cầu đang chạy.
import { randomUUID } from 'node:crypto';
import { currentRequest, withRequestContext } from '@bizcity/platform/core/request-context';

export function withTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
  const cur = currentRequest();
  const id = cur?.requestId ?? randomUUID();
  return withRequestContext({ ...cur, requestId: id, correlationId: cur?.correlationId ?? id, tenantId: String(tenantId) }, async () => await fn());
}
