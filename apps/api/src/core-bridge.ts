// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-29 11:18 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — bộ chuyển đổi: ActionSpec của cake chạy qua defineAction / runAction của lõi Open Silk
/**
 * Bật theo nhóm năng lực bằng biến môi trường (đọc lúc gọi, test bật / tắt được):
 *   CAKE_CORE_RUNTIME=''               đường cũ (runtime.ts) cho mọi action — mặc định
 *   CAKE_CORE_RUNTIME='cake.catalog'   nhóm đó đi qua lõi (B1); nhiều nhóm cách nhau dấu phẩy
 *   CAKE_CORE_RUNTIME='all'            mọi action (B2)
 *   CAKE_CORE_RUNTIME='reads'          mọi action ĐỌC (action ghi vẫn đường cũ); kết hợp được: 'reads,cake.catalog'
 *
 * Handler của cake KHÔNG đổi: chữ ký (ctx: Ctx, input) giữ nguyên, cakeCtx() dựng Ctx cũ từ ngữ cảnh lõi.
 * Route REST, phong bì { ok, data, meta } giữ nguyên ⇒ web và bộ giả lập không đổi. Lõi lo: kiểm quyền, kiểm vào / ra, idempotency,
 * bằng chứng (audit_logs, chuỗi băm), span `action <id>`, số đo bizcity_actions_total, Bàn soi.
 *
 * Năm chỗ khớp với đường cũ (mỗi chỗ có test):
 *   1. meta: lõi trả `idempotency: 'replayed'` ⇒ đổi về `replayed: true` như cũ; `receipt` giữ nguyên.
 *   2. bằng chứng: object_type = spec.capability (như cũ, không phải phần giữa của mã); object_id theo objectIdOf như cũ.
 *   3. khoá chống gửi lặp do ĐƯỜNG CŨ ghi (băm đầu vào kiểu cake, có thể dưới tên cũ có gạch dưới) ⇒ so bằng băm kiểu cake, trả lại kết quả cũ;
 *      không thì để lõi tự xử lý khoá của nó. Không có bước này, yêu cầu gửi lại lúc chuyển đường sẽ bị báo nhầm IDEMPOTENCY_CONFLICT.
 *   4. danh sách phân trang (paged): dữ liệu trả qua lõi, meta (nextCursor, total…) qua ctx.meta.
 *   5. lỗi KernelError đổi thành lỗi nền NGAY TRONG handler ⇒ bằng chứng thất bại ghi đúng mã (CONFLICT…), không phải INTERNAL_ERROR.
 */
import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { defineAction, runAction, type ActionContext, type AnyActionDef } from '@bizcity/platform/core/actions';
import { authOf } from '@bizcity/platform/core/auth';
import { db } from '@bizcity/platform/db/client';
import { actionIdAliases, type ActionSpec } from '@open-cake/contracts';
import { fromKernel, objectIdOf, PAGED, type Ctx, type Handler, type Paged } from './runtime.js';
import { notifyChanged } from './stream.js';

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod của spec

/** Nhóm năng lực này có đi qua lõi không (đọc biến môi trường mỗi lần gọi). */
export function coreRuntimeOn(spec: ActionSpec): boolean {
  const v = (process.env.CAKE_CORE_RUNTIME ?? '').trim();
  if (!v) return false;
  if (v === 'all') return true;
  // [2026-11-29 11:27 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — 'reads': mọi action ĐỌC qua lõi (không có bằng chứng ⇒ không vướng STD-EVD-5); action ghi vẫn đường cũ
  const parts = v.split(',').map((s) => s.trim());
  if (parts.includes('reads') && spec.kind !== 'command') return true;
  return parts.includes(spec.capability);
}

/** Ctx cũ của cake dựng từ ngữ cảnh lõi. */
export function cakeCtx(ctx: ActionContext): Ctx {
  const id = ctx.actor.id;
  return { tx: ctx.data.tx, tenantId: ctx.tenant.id, actor: id, userId: ctx.actor.kind === 'user' && id.startsWith('user:') ? id.slice('user:'.length) : null, can: (p) => ctx.can(p as never) };
}

/** Băm đầu vào đúng như đường cũ (runtime.ts runCommand) — để nhận ra khoá do đường cũ ghi. */
export function cakeInputHash(input: Any): string {
  const SECRET = new Set(['password', 'answers', 'cookies']);
  const hashable = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v instanceof Uint8Array ? `sha256:${createHash('sha256').update(v).digest('hex')}` : v]));
  return createHash('sha256').update(JSON.stringify(hashable, (k, v) => (SECRET.has(k) ? '[ẩn]' : v))).digest('hex');
}

const SIDE_EFFECT: Record<string, 'masterdata' | 'documents' | 'settings' | 'external'> = { 'cake.catalog': 'masterdata' };

// [2026-11-30 12:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — trường NHỊ PHÂN (tải tệp ≤ 26 MB) qua lõi: lõi stringify cả đầu vào ở ba chỗ (băm, khoá, bằng chứng)
//   ⇒ tệp 12 MB quá thời gian. Thay byte bằng chỗ giữ THEO NỘI DUNG trước khi vào lõi; byte cất tạm theo băm, handler nhận lại byte thật.
// [2026-11-30 06:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — mở rộng: lệnh GHI đưa TOÀN BỘ đầu vào vào chỗ giữ (không riêng byte).
//   Lõi 0.7.1 ghi `after = { input }` vào audit_logs của mọi bằng chứng (chỉ che trường tên mật khẩu / khoá) ⇒ mã xác minh, nội dung tin nhắn,
//   tên khách nằm nguyên trong bằng chứng — trái STD-EVD-5 và trái hành vi cũ của cake (không lưu nội dung). Lõi chưa có tuỳ chọn (yêu cầu lane R ở
//   open-silk LANES §9.4) ⇒ bộ chuyển đổi chỉ đưa lõi một chỗ giữ theo nội dung: bằng chứng chỉ có băm; cùng nội dung ⇒ cùng băm ⇒ chống gửi lặp đúng;
//   handler nhận lại đầu vào thật. Route đã kiểm ĐÚNG spec.input ngay trước khi gọi lõi.
const IN_RE = /^in:sha256:([0-9a-f]{64})$/;
const stash = new Map<string, { input: Any; refs: number }>();
/** Dạng chuẩn để băm: khoá sắp xếp, byte thay bằng băm + độ dài (không masking — khác nội dung là khác băm). */
const canon = (x: unknown): unknown => {
  if (x instanceof Uint8Array) return `bytes:sha256:${createHash('sha256').update(x).digest('hex')}:${x.length}`;
  if (Array.isArray(x)) return x.map(canon);
  if (x && typeof x === 'object' && !(x instanceof Date)) return Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon((x as Any)[k])]));
  return x;
};
/** Cất đầu vào, trả chỗ giữ `in:sha256:<băm nội dung>`. */
export function inputRef(input: Any): string {
  const hex = createHash('sha256').update(JSON.stringify(canon(input))).digest('hex');
  const got = stash.get(hex);
  if (got) got.refs++; else stash.set(hex, { input, refs: 1 });
  return `in:sha256:${hex}`;
}
const inputOf = (ref: unknown): Any | undefined => {
  const hex = typeof ref === 'string' ? IN_RE.exec(ref)?.[1] : undefined;
  return hex ? stash.get(hex)?.input : undefined;
};
const release = (ref: string): void => {
  const hex = IN_RE.exec(ref)?.[1];
  const got = hex ? stash.get(hex) : undefined;
  if (got && --got.refs <= 0) stash.delete(hex!);
};
export const inputStashSize = (): number => stash.size;
const OPAQUE = z.object({ ref: z.string().regex(IN_RE) });

const defs = new Map<string, AnyActionDef>();
/**
 * ActionSpec + handler ⇒ defineAction của lõi (một lần mỗi mã).
 * Lệnh GHI: lõi nhận `{ ref }` (chỗ giữ của toàn bộ đầu vào) — bằng chứng, khoá chống gửi lặp chỉ thấy băm. Action ĐỌC: lõi kiểm bằng chính spec.input.
 */
export function specToAction(spec: ActionSpec, h: Handler): AnyActionDef {
  const had = defs.get(spec.id);
  if (had) return had;
  const write = spec.kind === 'command';
  const real = (i: Any): Any => {
    if (!write) return i;
    const got = inputOf(i.ref);
    if (!got) throw new Error(`core-bridge: mất đầu vào đã cất của ${spec.id}`);
    return got;
  };
  const def = defineAction({
    id: spec.id, title: spec.title, permission: spec.permission as never,
    effect: write ? 'write' : 'read',
    idempotency: write && spec.idempotent ? 'required' : 'natural',
    ...(write ? { sideEffects: [SIDE_EFFECT[spec.capability] ?? 'documents'] } : {}),
    input: (write ? OPAQUE : spec.input) as never, output: spec.output as never, expose: {},
    evidence: { objectType: spec.capability, objectId: (i: Any, o: unknown) => objectIdOf(write ? inputOf(i.ref) ?? {} : i, o) ?? undefined },
    async handler(ctx: ActionContext, input: Any) {
      let out: unknown;
      try { out = await h(cakeCtx(ctx), real(input)); } catch (e) { throw fromKernel(e); }
      if (write) await notifyChanged(ctx.data.tx, ctx.tenant.id, [spec.capability]);
      if (typeof out === 'object' && out !== null && PAGED in out) {
        for (const [k, v] of Object.entries((out as Paged).meta)) ctx.meta(k, v);
        return (out as Paged).data;
      }
      return out;
    },
  } as never) as AnyActionDef;
  defs.set(spec.id, def);
  return def;
}

/** Chạy một action của cake qua lõi; trả { out, meta } đúng dạng đường cũ. */
export async function runViaCore(spec: ActionSpec, req: FastifyRequest, input: Any, h: Handler): Promise<{ out: unknown; meta?: Record<string, unknown> }> {
  const raw = req.headers['idempotency-key'];
  const key = spec.kind === 'command' && typeof raw === 'string' && raw ? raw : undefined;
  const auth = authOf(req);
  if (key) {
    // Khoá do ĐƯỜNG CŨ ghi (băm kiểu cake, có thể dưới tên cũ) ⇒ trả lại như đường cũ.
    const cu = await db.selectFrom('action_requests').select(['action_id', 'request_hash', 'response'])
      .where('tenant_id', '=', auth.tenantId).where('action_id', 'in', actionIdAliases(spec.id)).where('idem_key', '=', key).executeTakeFirst();
    if (cu && cu.request_hash === cakeInputHash(input)) return { out: cu.response, meta: { replayed: true } };
  }
  // [2026-11-30 12:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — byte ⇒ chỗ giữ trước khi vào lõi, gỡ bản cất khi xong (kể cả khi lỗi)
  // [2026-11-30 06:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 — lệnh GHI: cả đầu vào ⇒ chỗ giữ (bằng chứng không còn nội dung)
  const ref = spec.kind === 'command' ? inputRef(input) : undefined;
  let res: Awaited<ReturnType<typeof runAction>>;
  try {
    res = await runAction(specToAction(spec, h), ref ? { ref } : input, { auth, requestId: String(req.id), ...(key ? { idempotencyKey: key } : {}) });
  } finally {
    if (ref) release(ref);
  }
  const { requestId: _r, idempotency, receipt, dryRun: _d, ...rest } = (res.meta ?? {}) as Record<string, unknown>;
  const meta: Record<string, unknown> = { ...rest, ...(idempotency === 'replayed' ? { replayed: true } : {}), ...(receipt ? { receipt } : {}) };
  return { out: res.data, meta: Object.keys(meta).length ? meta : undefined };
}
