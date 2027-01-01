// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-316: "đang ở điện thoại" — một mốc, trùng với ui-kit/phone.css.
import { useEffect, useState } from 'react';

const QUERY = '(max-width: 640px)';

export function usePhone(): boolean {
  const [phone, set] = useState(() => matchMedia(QUERY).matches);
  useEffect(() => {
    const m = matchMedia(QUERY);
    const h = () => set(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return phone;
}
