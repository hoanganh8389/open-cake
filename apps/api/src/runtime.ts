// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 S016-1/5 — action spec → route REST (R-CANON-14: một spec, nhiều cửa; web gọi cùng spec qua createHttpClient):
//   lỗi Cake theo CAKE_REASONS → details { reason, hint, field } (đúng chỗ ApiError phía web đọc). Action chưa có máy chủ ⇒ 501 CAPABILITY_MISSING.
// [2026-12-14 10:19 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — tệp này chỉ còn phần dùng chung (Ctx, lỗi, paged, ULID). Chạy action: actions.ts; gắn route: action-routes.ts. Đã bỏ runCommand / evidence riêng và cờ CAKE_CORE_RUNTIME.
import { randomBytes } from 'node:crypto';
import { AppError } from '@bizcity/platform/core/errors';
import type { Db } from '@bizcity/platform/db/client';
import { KernelError } from '@open-cake/care-kernel';
import { CAKE_REASONS, ERROR_CATALOG, type CakeReason, type ErrorCode } from '@open-cake/contracts';

// [2026-11-24 09:07 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 — ngữ cảnh mang NGƯỜI THAO TÁC thật (authPlugin của nền): actor ghi sổ / bằng chứng, userId cho "của tôi".
// [2026-11-24 09:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-5 — can(): quyền của người thao tác, cho phạm vi xem (care/scope.ts).
export type Ctx = { tx: Db; tenantId: string; actor: string; userId: string | null; can: (permission: string) => boolean };
export type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod của spec
export type Handler = (ctx: Ctx, input: Any) => Promise<unknown>;

// [2026-11-29 11:18 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — xuất cho actions.ts
export const PAGED = Symbol('paged');
export type Paged = { [PAGED]: true; data: unknown; meta: Record<string, unknown> };
export const paged = (data: unknown, meta: Record<string, unknown>): Paged => ({ [PAGED]: true, data, meta });

/** Lỗi theo lý do của Cake (một bảng CAKE_REASONS cho máy chủ, giả lập, giao diện). */
export function cakeError(reason: CakeReason, message?: string, extra: Record<string, unknown> = {}): AppError {
  const r = CAKE_REASONS[reason];
  return new AppError(r.code as never, message ?? r.message, ERROR_CATALOG[r.code], { reason, hint: r.hint, ...extra });
}
export const failure = (code: ErrorCode, message: string, extra: Record<string, unknown> = {}) => new AppError(code as never, message, ERROR_CATALOG[code], extra);
// [2026-11-24 08:49 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — lỗi của kernel ⇒ phong bì chung (cùng reason / hint), một chỗ cho mọi action và cổng nhận.
export const fromKernel = (e: unknown) => (e instanceof KernelError ? failure(e.code, e.message, { ...(e.reason ? { reason: e.reason } : {}), ...(e.hint ? { hint: e.hint } : {}) }) : e);

/** ULID Crockford: 48 bit thời gian + 80 bit ngẫu nhiên (khoá cục bộ của Cake — R-CAKE-MASTER-6). */
const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newUlid(now = Date.now()): string {
  let t = '';
  for (let i = 0, n = now; i < 10; i++, n = Math.floor(n / 32)) t = CROCK[n % 32] + t;
  const r = randomBytes(16);
  let s = '';
  for (let i = 0; i < 16; i++) s += CROCK[r[i]! % 32];
  return t + s;
}

// [2026-11-24 09:42 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-6 — bằng chứng (bizcity_evidence@1, 40-SECURITY §4): mỗi lệnh ghi = MỘT dòng audit_logs (chuỗi băm do trigger
//   của nền), cùng giao dịch với việc ghi khi thành công; thất bại ghi sau khi đã quay lui (không che lỗi gốc). Không lưu nội dung — chỉ sha256 của đầu vào (PII).
export const objectIdOf = (input: Any, out: unknown): string | null => {
  const o = (out ?? {}) as Any;
  return input.conversationId ?? input.contactId ?? input.itemId ?? input.recordId ?? input.userId ?? input.roleKey ?? input.keyId ?? o.itemId ?? o.recordId ?? o.userId ?? o.key ?? null; // [2026-11-24 11:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-7 — + nhân viên / vai
};
