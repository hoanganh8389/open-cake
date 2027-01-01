// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413: mỗi mốc của đơn là một dấu `document` trên trục contact_id và một sự kiện outbox, cùng giao dịch với lần ghi. Chỉ mã, không tên, không số.
import { recordRefTouch, type KernelDeps } from '@open-cake/care-kernel';
import { emitEvent } from '@bizcity/platform/core/events';
import { newUlid, type Ctx } from '../runtime.js';
import { PgCareRepo } from '../care/pg-care-repo.js';
import { fromKernel } from '../runtime.js';

const deps = ({ tx, tenantId }: Ctx): KernelDeps => ({ repo: new PgCareRepo(tenantId, tx), now: () => new Date().toISOString(), newId: () => newUlid() });

export async function emit(ctx: Ctx, type: string, subject: string, data: Record<string, unknown>): Promise<void> {
  const kind = ctx.actor.startsWith('apikey:') ? 'apikey' as const : 'user' as const;
  await emitEvent(ctx.tx, { tenantId: ctx.tenantId, type: `bizcity.cake.${type}`, subject, source: 'cake', actor: { kind, id: ctx.actor }, data });
}

export type Mark = { ref: string; contactId: string; conversationId: string | null; verb: string; rev: number };
export async function mark(ctx: Ctx, m: Mark): Promise<void> {
  try {
    await recordRefTouch(deps(ctx), { contactId: m.contactId, conversationId: m.conversationId, kind: 'document', source: 'system:don-hang', docKey: `${m.ref}#${m.verb}`, version: m.rev, ref: m.ref, verb: m.verb, actor: ctx.actor });
  } catch (e) { throw fromKernel(e); }
}
