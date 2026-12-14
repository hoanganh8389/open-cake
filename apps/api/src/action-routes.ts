// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 10:19 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — gắn route REST của action (tách từ runtime.ts để hết vòng phụ thuộc runtime ⇄ actions).
//   Ép kiểu query của GET theo schema zod, chạy qua runAction của lõi, kiểm đầu ra bằng chính spec.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AnyActionDef } from '@bizcity/platform/core/actions';
import { requirePermission } from '@bizcity/platform/core/auth';
import { ok } from '@bizcity/platform/core/http';
import type { ActionSpec } from '@open-cake/contracts';
import { runCakeAction } from './actions.js';
import { cakeError, type Any } from './runtime.js';

/** Ép chuỗi query về đúng kiểu theo schema (số, đúng-sai); trường khác để nguyên cho zod kiểm. */
function coerceQuery(schema: z.ZodTypeAny, q: Any): Any {
  let s: z.ZodTypeAny = schema;
  while (s instanceof z.ZodPipe) s = s.in as z.ZodTypeAny; // [2026-12-07 12:30 AM Johnny Chu - Chu Hoàng Anh] CLL-06 — zod 4.6.7 cùng lõi 0.8: transform là ZodPipe, refine không bọc
  if (!(s instanceof z.ZodObject)) return q;
  const out: Any = {};
  for (const [k, v] of Object.entries(q)) {
    let f = s.shape[k] as z.ZodTypeAny | undefined;
    while (f && (f instanceof z.ZodOptional || f instanceof z.ZodDefault || f instanceof z.ZodNullable)) f = f.unwrap() as z.ZodTypeAny;
    out[k] = f instanceof z.ZodNumber ? Number(v) : f instanceof z.ZodBoolean ? v === 'true' : v;
  }
  return out;
}

/** Gắn route REST của từng spec. Action chưa có trong `actions` ⇒ 501 CAPABILITY_MISSING. */
export function registerActions(app: FastifyInstance, specs: readonly ActionSpec[], actions: ReadonlyMap<string, AnyActionDef>): void {
  for (const spec of specs) {
    const rest = spec.expose.rest;
    if (!rest) continue;
    const [method, url] = rest.split(' ') as ['GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', string];
    app.route({
      method, url,
      preHandler: requirePermission(spec.permission as never), // [2026-11-24 09:07 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 — quyền lấy từ CHÍNH spec (một nguồn); chặn trước cả 501
      handler: async (req) => {
        const def = actions.get(spec.id);
        if (!def) throw cakeError('CAKE_NOT_ON_SERVER', `Máy chủ chưa có ${spec.id}.`);
        const body = method === 'GET' ? coerceQuery(spec.input, (req.query ?? {}) as Any) : ((req.body ?? {}) as Any);
        const { out, meta } = await runCakeAction(spec, def, req, { ...body, ...((req.params ?? {}) as Any) });
        return ok(spec.output.parse(out), meta as never);
      },
    });
  }
}
