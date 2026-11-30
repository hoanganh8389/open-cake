// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-30 05:17 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B3 — cổng gọi action CỦA LÕI Open Silk cho thành phần @bizcity/web-shell (chân trang).
//   Chỉ mở đúng action lõi web đã dùng; action của cake vẫn đi qua @open-cake/action-client. Chế độ giả lập: máy chủ không có ⇒ lỗi ⇒ chân trang để trống (không bịa số phiên bản).
import type { Call } from '@bizcity/web-shell';

const ROUTES: Record<string, string> = { 'core.meta.about': '/api/v1/meta/about' };

export const coreCall: Call = async (actionId) => {
  const url = ROUTES[actionId];
  if (!url) throw new Error(`core action not exposed to web: ${actionId}`); // lỗi nội bộ, không hiện cho người dùng
  const r = await fetch(url, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};
