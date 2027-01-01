// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:57 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-303: kho nháp theo (hội thoại, khách) sống NGOÀI màn Hộp thư và được ghi xuống máy: qua F5 còn, đổi màn còn, lệnh gửi về muộn
//   vẫn xoá đúng chữ đã gửi. Ghi vào sessionStorage — cùng đời với phiên đăng nhập (đóng tab là sạch), vì web chưa có nút đăng xuất và nháp có thể chứa số / địa chỉ khách.
import type { Kept } from '../screens/kept.js';

const KEY = 'cake.drafts';
/** Trạng thái nhất thời, không mang qua F5. */
const TRANSIENT = new Set(['sending', 'factConflict']);
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function createDraftStore(storage: Box | null) {
  let all: Record<string, Kept> = {};
  try { all = JSON.parse(storage?.getItem(KEY) ?? '{}') as Record<string, Kept>; } catch { /* nháp hỏng: bắt đầu trống */ }
  const listeners = new Set<() => void>();
  const write = () => {
    try { storage?.setItem(KEY, JSON.stringify(all, (k, v: unknown) => (TRANSIENT.has(k) ? undefined : v))); } catch { /* kho đầy / bị chặn: nháp chỉ sống trong trang */ }
    listeners.forEach((f) => f());
  };
  return {
    snapshot: () => all,
    subscribe: (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; },
    set: (chat: string, name: string, next: (prev: unknown) => unknown) => { all = { ...all, [chat]: { ...all[chat], [name]: next(all[chat]?.[name]) } }; write(); },
    clear: () => { all = {}; try { storage?.removeItem(KEY); } catch { /* như trên */ } listeners.forEach((f) => f()); },
  };
}

const box = (): Box | null => { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; } };
export const drafts = createDraftStore(box());
