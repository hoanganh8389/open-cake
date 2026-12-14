// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 10:11 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — MỌI action của cake chạy qua defineAction / runAction của lõi; thay core-bridge.ts (kho tạm toàn cục) và đường chạy riêng
//   trong runtime.ts. Lõi lo: quyền, kiểm đầu vào, chống gửi lặp, bằng chứng (chuỗi băm), span, số đo. Handler giữ nguyên chữ ký (ctx: Ctx, input).
/**
 * Lệnh GHI: lõi lưu đầu vào vào bằng chứng và lưu phản hồi để trả lại khi gửi lặp. Nội dung của cake là dữ liệu cá nhân (tin, tên khách, mã xác minh, tệp),
 * nên lõi chỉ nhận một cặp { phần được phép băm / lưu, Held(dữ liệu thật) }. Held giữ giá trị ở trường riêng: JSON.stringify và Object.keys chỉ thấy {}.
 *   - đầu vào: mật khẩu / mã / cookie ⇒ "[ẩn]", byte ⇒ băm (tệp tới 26 MB không bị chép thành JSON). Bằng chứng chỉ giữ băm (evidenceInput 'hash').
 *   - phản hồi lưu lại: chỉ che trường `secret` (khoá hiện một lần). Lõi che mọi trường tên `key`, nên khoá vai `r-truong-ca` gửi lặp sẽ thành "***" và sai khuôn.
 */
import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { defineAction, runAction, type ActionContext, type AnyActionDef } from '@bizcity/platform/core/actions';
import { authOf } from '@bizcity/platform/core/auth';
import { metrics } from '@bizcity/platform/core/metrics';
import { db } from '@bizcity/platform/db/client';
import { actionIdAliases, type ActionSpec } from '@open-cake/contracts';
import { fromKernel, objectIdOf, PAGED, type Any, type Ctx, type Handler, type Paged } from './runtime.js';
import { notifyChanged } from './stream.js';

/** Hộp giữ giá trị ngoài tầm JSON / Object.keys. */
class Held<T> {
  #v: T;
  constructor(v: T) { this.#v = v; }
  get value(): T { return this.#v; }
}
type WriteInput = { view: unknown; raw: Held<Any> };
type WriteOutput = { saved: string; live: Held<unknown> };

const SECRET_INPUT_KEYS = new Set(['password', 'answers', 'cookies']);
/** Đầu vào đã che, dạng chuỗi — cũng là thứ đường chạy trước 2026-12-14 đem băm (không đổi: còn dùng để nhận khoá cũ). */
function inputView(input: Any): string {
  const flat = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v instanceof Uint8Array ? `sha256:${createHash('sha256').update(v).digest('hex')}` : v]));
  return JSON.stringify(flat, (k, v) => (SECRET_INPUT_KEYS.has(k) ? '[ẩn]' : v));
}
export const legacyInputHash = (input: Any): string => createHash('sha256').update(inputView(input)).digest('hex');
const outputView = (out: unknown): string => JSON.stringify(out ?? null, (k, v) => (k === 'secret' ? '[đã ẩn — khoá chỉ hiện một lần]' : v));

/** Ctx của cake dựng từ ngữ cảnh lõi. */
function cakeCtx(ctx: ActionContext): Ctx {
  const id = ctx.actor.id;
  return { tx: ctx.data.tx, tenantId: ctx.tenant.id, actor: id, userId: ctx.actor.kind === 'user' && id.startsWith('user:') ? id.slice('user:'.length) : null, can: (p) => ctx.can(p as never) };
}

/** ActionSpec + handler ⇒ action của lõi. Không khai expose.http: route do registerActions gắn (đường dẫn, phong bì, 501 theo hợp đồng của cake). */
export function specToAction(spec: ActionSpec, h: Handler): AnyActionDef {
  const write = spec.kind === 'command';
  const run = async (ctx: ActionContext, input: Any): Promise<unknown> => {
    // KernelError đổi thành lỗi nền NGAY đây ⇒ bằng chứng thất bại ghi đúng mã (CONFLICT…), không phải INTERNAL_ERROR
    try { return await h(cakeCtx(ctx), input); } catch (e) { throw fromKernel(e); }
  };
  const common = { id: spec.id, title: spec.title, permission: spec.permission, expose: {} };
  if (!write) {
    return defineAction({
      ...common, effect: 'read', idempotency: 'natural', input: spec.input, output: spec.output,
      async handler(ctx: ActionContext, input: Any) {
        const out = await run(ctx, input);
        if (typeof out !== 'object' || out === null || !(PAGED in out)) return out;
        for (const [k, v] of Object.entries((out as Paged).meta)) ctx.meta(k, v);
        return (out as Paged).data;
      },
    } as never) as AnyActionDef;
  }
  return defineAction({
    ...common, effect: 'write', idempotency: spec.idempotent ? 'required' : 'natural', evidenceInput: 'hash',
    sideEffects: [spec.capability === 'cake.catalog' ? 'masterdata' : 'documents'],
    input: spec.input.transform((i): WriteInput => ({ view: JSON.parse(inputView(i as Any)), raw: new Held(i as Any) })),
    output: z.object({ saved: z.string(), live: z.unknown() }),
    evidence: { objectType: spec.capability, objectId: (i: WriteInput, o: WriteOutput) => objectIdOf(i.raw.value, o.live.value) ?? undefined },
    async handler(ctx: ActionContext, input: WriteInput): Promise<WriteOutput> {
      const out = await run(ctx, input.raw.value);
      await notifyChanged(ctx.data.tx, ctx.tenant.id, [spec.capability]); // R-WEB-9: phát khi commit
      return { saved: outputView(out), live: new Held(out) };
    },
  } as never) as AnyActionDef;
}

/**
 * Khoá chống gửi lặp do bản TRƯỚC ghi (băm kiểu cũ, có thể dưới mã action cũ có gạch dưới): trả lại kết quả cũ, không chạy lần hai.
 * Lõi giữ khoá 7 ngày ⇒ xoá hàm này khi mọi bản chạy thật đã ở bản này quá 7 ngày.
 */
async function legacyReplay(spec: ActionSpec, req: FastifyRequest, rawInput: Any, key: string): Promise<{ out: unknown } | null> {
  const auth = authOf(req);
  const prev = await db.selectFrom('action_requests').select(['request_hash', 'response'])
    .where('tenant_id', '=', auth.tenantId).where('action_id', 'in', actionIdAliases(spec.id)).where('idem_key', '=', key).where('actor', '=', auth.actor).executeTakeFirst();
  if (!prev) return null;
  const input = spec.input.safeParse(rawInput);
  if (!input.success || prev.request_hash !== legacyInputHash(input.data as Any)) return null;
  metrics.idempotency.inc({ result: 'replayed' });
  return { out: prev.response };
}

/** Chạy một action cho một yêu cầu REST. Trả dữ liệu thật và meta theo phong bì của cake (`replayed: true`). */
export async function runCakeAction(spec: ActionSpec, def: AnyActionDef, req: FastifyRequest, rawInput: Any): Promise<{ out: unknown; meta?: Record<string, unknown> }> {
  const write = spec.kind === 'command';
  const raw = req.headers['idempotency-key'];
  const key = write && typeof raw === 'string' && raw ? raw : undefined;
  if (key) {
    const old = await legacyReplay(spec, req, rawInput, key);
    if (old) return { out: old.out, meta: { replayed: true } };
  }
  const res = await runAction(def, rawInput, { auth: authOf(req), requestId: String(req.id), ...(key ? { idempotencyKey: key } : {}) });
  const { requestId: _r, idempotency, dryRun: _d, ...rest } = res.meta as Record<string, unknown>;
  const meta = { ...rest, ...(idempotency === 'replayed' ? { replayed: true } : {}) };
  const data = res.data as WriteOutput;
  const out = !write ? res.data : data.live instanceof Held ? data.live.value : JSON.parse(data.saved);
  return { out, ...(Object.keys(meta).length ? { meta } : {}) };
}
