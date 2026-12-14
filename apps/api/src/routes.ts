// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — phần RIÊNG của open-cake trên API: route đăng nhập, action, tệp, cổng nhận, stream… Tách khỏi server.ts, không đổi hành vi,
//   để hai đường khởi động (runner của lõi, đường cũ) gắn đúng CÙNG một bộ. Thứ lõi lo (Fastify, ngữ cảnh, lỗi, quan sát, xác thực, health) không ở đây.
import type { FastifyInstance } from 'fastify';
import { authOf, requirePermission } from '@bizcity/platform/core/auth';
import { db } from '@bizcity/platform/db/client';
import { ALL_ACTIONS } from '@open-cake/contracts';
import { registerIngress } from './care/ingress.js';
import { registerClientErrors } from './client-errors.js'; // [2026-11-25 09:57 AM Johnny Chu - Chu Hoàng Anh] PHASE-007 — R-WEB-8
import { registerStream } from './stream.js'; // [2026-11-25 10:02 AM Johnny Chu - Chu Hoàng Anh] PHASE-007 — R-WEB-9
import { registerAuthRoutes } from './auth/routes.js';
import { cakeActions } from './handlers.js';
import { registerActions } from './action-routes.js';
import { failure } from './runtime.js';
import { registerPosEvents } from './orders/pos-events.js';
import { registerFileRoutes } from './storage/routes.js'; // [2026-11-27 11:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-018 S018-4
import { registerDiagnostics } from './care/diagnose.js'; // [2026-11-26 02:10 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 S005-7
import { coreRoutes } from './core-reads.js';

export const VERSION = '0.1.0';
export const APP_ID = 'open-cake';

export interface CakeAppOptions {
  tenant?: string;
  logger?: boolean;
  hub?: { key: string; secret: string; now?: () => number };
  stream?: { maxMs?: number; pingMs?: number };
}

/** Gắn mọi route của open-cake. Gọi sau khi xác thực (authPlugin của lõi) đã gắn. */
export function mountCakeRoutes(app: FastifyInstance, opts: CakeAppOptions = {}): void {
  registerAuthRoutes(app, { devTenant: opts.tenant });
  registerFileRoutes(app); // bộ đọc thân nhị phân phải có trước route POST /api/v1/files của action
  registerActions(app, ALL_ACTIONS, cakeActions());
  // [2026-11-24 09:42 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-6 — tra một bằng chứng theo meta.receipt.evidenceId (trong đơn vị; không có nội dung, chỉ băm).
  app.get<{ Params: { id: string } }>('/api/v1/evidence/:id', { preHandler: requirePermission('reports:read') }, async (req) => {
    if (!/^[1-9][0-9]{0,18}$/.test(req.params.id)) throw failure('VALIDATION_ERROR', 'Mã bằng chứng không hợp lệ.', { field: 'id' });
    const r = await db.selectFrom('audit_logs').select(['id', 'created_at', 'actor', 'actor_kind', 'action', 'object_type', 'object_id', 'result_ok', 'result_code', 'request_id', 'idempotency_key', 'input_hash', 'chain_seq', 'prev_hash', 'hash'])
      .where('tenant_id', '=', authOf(req).tenantId).where('id', '=', req.params.id).executeTakeFirst();
    if (!r) throw failure('NOT_FOUND', 'Không tìm thấy bằng chứng.');
    return { ok: true, data: { ...r, id: String(r.id), created_at: new Date(r.created_at).toISOString() } };
  });
  app.get('/api/v1/system/actions', { config: { public: true } }, async () => ({ ok: true, data: { implemented: [...cakeActions().keys()].sort(), total: ALL_ACTIONS.length } }));
  app.get('/api/v1/system/core-routes', { config: { public: true } }, async () => ({ ok: true, data: coreRoutes() }));
  registerIngress(app, opts.hub);
  registerClientErrors(app);
  registerPosEvents(app);
  registerDiagnostics(app);
  registerStream(app, opts.stream);
}
