// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-30 10:36 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 — gắn action ĐỌC của lõi Open Silk (core.meta.about, core.inspect.*) lên API của cake
// [2026-12-14 11:06 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — `createServer` của lõi tự gắn các route này; tệp chỉ còn bảng tuyến cho action-client của web-shell (route công khai /api/v1/system/core-routes).
//   Không liệt kê `core.inspect.sample` (action GHI đặt cờ lấy mẫu — chỉ qua công cụ vận hành).
import type { AnyActionDef } from '@bizcity/platform/core/actions';
import { aboutMetaAction } from '@bizcity/platform/core/about';
import { INSPECTOR_ACTIONS } from '@bizcity/platform/inspect/actions';

const CORE_READS: AnyActionDef[] = [aboutMetaAction as AnyActionDef, ...INSPECTOR_ACTIONS.filter((a) => a.effect === 'read')];

/** Mã ⇒ method + đường dẫn. */
export const coreRoutes = () =>
  Object.fromEntries(CORE_READS.filter((d) => d.expose.http).map((d) => [d.id, { method: d.expose.http!.method, path: d.expose.http!.path, write: false }]));
