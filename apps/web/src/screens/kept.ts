// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-427: trạng thái soạn dở (chữ, giỏ, nháp đơn) giữ ở màn Hộp thư, một ngăn cho mỗi (hội thoại, khách). Ghi qua `keep` đã gắn khoá của ngăn
//   ⇒ lệnh gọi về muộn (đã chuyển sang khách khác) vẫn ghi đúng ngăn của khách cũ.
export type Kept = Record<string, unknown>;
export type Keep = (name: string, next: (prev: unknown) => unknown) => void;

/** Một ô của ngăn, dùng như useState. */
export function field<T>(kept: Kept, keep: Keep, name: string, init: T): [T, (v: T | ((prev: T) => T)) => void] {
  const set = (v: T | ((prev: T) => T)) => keep(name, (p) => (typeof v === 'function' ? (v as (prev: T) => T)((p ?? init) as T) : v));
  return [(kept[name] ?? init) as T, set];
}
