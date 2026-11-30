// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-30 10:36 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 — gắn action ĐỌC của lõi Open Silk (core.meta.about, core.inspect.*) lên API của cake
/**
 * Fastify của cake chưa có bộ kiểm schema zod của lõi (LOI-DA-GAP L-05) nên không dùng `mountActions`. Tệp này tự đăng ký route GET
 * theo đúng `expose.http` của action lõi, chạy bằng `runAction` (quyền, đầu vào, Bàn soi do lõi lo). Đường dẫn và phong bì giống hệt
 * route lõi tự gắn ⇒ action-client của web-shell gọi được bằng bảng tuyến `coreRoutes()`.
 *
 * Bàn soi (`core.inspect.*`, quyền devtools:read): luôn gắn; INSPECTOR tắt ⇒ lõi trả `enabled:false` / NOT_READY, web không vẽ thanh.
 * Không gắn `core.inspect.sample` (action GHI đặt cờ lấy mẫu — chỉ qua công cụ vận hành).
 */
import type { FastifyInstance } from 'fastify';
import { runAction, type AnyActionDef } from '@bizcity/platform/core/actions';
import { aboutMetaAction } from '@bizcity/platform/core/about';
import { INSPECTOR_ACTIONS } from '@bizcity/platform/inspect/actions';

export const CORE_READS: AnyActionDef[] = [aboutMetaAction as AnyActionDef, ...INSPECTOR_ACTIONS.filter((a) => a.effect === 'read')];

export function mountCoreReads(app: FastifyInstance, defs: AnyActionDef[] = CORE_READS): void {
  for (const def of defs) {
    const http = def.expose.http;
    if (!http || http.method !== 'GET') continue;
    app.get(http.path, { config: def.permission === 'public' ? { public: true } : {} }, async (req) => {
      const input = { ...(req.query as Record<string, unknown>), ...(req.params as Record<string, unknown>) };
      const r = await runAction(def, input, { auth: req.auth, requestId: String(req.id) });
      return { ok: true, data: r.data, meta: { requestId: String(req.id) } };
    });
  }
}

/** Bảng tuyến cho action-client của web-shell: mã ⇒ method + đường dẫn. */
export const coreRoutes = (defs: AnyActionDef[] = CORE_READS) =>
  Object.fromEntries(defs.filter((d) => d.expose.http).map((d) => [d.id, { method: d.expose.http!.method, path: d.expose.http!.path, write: d.effect === 'write' }]));
