// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:57 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-303: máy còn mạng không. Mất mạng thì khoá nút gửi (không để lệnh gửi nằm chờ ngầm rồi tự bắn đi sau).
import { useSyncExternalStore } from 'react';

const subscribe = (f: () => void) => {
  addEventListener('online', f);
  addEventListener('offline', f);
  return () => { removeEventListener('online', f); removeEventListener('offline', f); };
};
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
