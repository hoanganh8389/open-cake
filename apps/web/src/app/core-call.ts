// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-30 05:17 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B3 — cổng gọi action CỦA LÕI Open Silk cho thành phần @bizcity/web-shell (chân trang).
// [2026-11-30 10:37 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 — dùng action-client của web-shell (0.7.2): bảng tuyến lấy từ API (/api/v1/system/core-routes),
//   kèm phiên đăng nhập ⇒ gọi được cả action cần quyền (Bàn soi, devtools:read). Action của cake vẫn đi qua @open-cake/action-client.
//   Giả lập (không máy chủ): lỗi ⇒ chân trang để trống, thanh Bàn soi không gắn (Shell kiểm).
import type { Call } from '@bizcity/web-shell';
import { createHttpCall, type ActionRoutes } from '@bizcity/web-shell/action-client';
import { getToken } from './session.js';

let routes: Promise<ActionRoutes> | null = null;
const loadRoutes = (): Promise<ActionRoutes> => (routes ??= fetch('/api/v1/system/core-routes', { headers: { accept: 'application/json' } })
  .then((r) => r.json()).then((j: { ok?: boolean; data?: ActionRoutes }) => (j?.ok && j.data ? j.data : {}))
  .catch(() => { routes = null; return {}; }));

const authHeaders = (): Record<string, string> => { const t = getToken(); return t ? { authorization: `Bearer ${t}` } : {}; };

export const coreCall: Call = async (actionId, input) => createHttpCall(await loadRoutes(), { headers: authHeaders })(actionId, input ?? {});
