// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: đọc / lưu thông tin khách, xác nhận số. Ghi đi qua care-kernel trên PgCareRepo chung giao dịch của lệnh.
//   Lấy từ tin ⇒ hội thoại phải trong phạm vi xem, của đúng khách, không phải nhóm, và tin thuộc hội thoại đó.
import { confirmIdentity, familyOf, recordFacts, type KernelDeps } from '@open-cake/care-kernel';
import { failure, newUlid, type Ctx, type Handler } from '../runtime.js';
import { PgCareRepo } from './pg-care-repo.js';
import { assertConversationVisible } from './scope.js';

const deps = ({ tx, tenantId }: Ctx): KernelDeps => ({ repo: new PgCareRepo(tenantId, tx), now: () => new Date().toISOString(), newId: () => newUlid() });

async function sourceRefOf(ctx: Ctx, contactId: string, conversationId?: string, messageId?: string): Promise<string | null> {
  if (!conversationId && !messageId) return null;
  if (!conversationId || !messageId) throw failure('VALIDATION_ERROR', 'Thiếu hội thoại hoặc tin nguồn.');
  await assertConversationVisible(ctx, conversationId);
  const row = await ctx.tx.selectFrom('conversations as v').innerJoin('messages as m', 'm.conversation_id', 'v.conversation_id').select(['v.contact_id', 'v.kind'])
    .where('v.tenant_id', '=', ctx.tenantId).where('v.conversation_id', '=', conversationId).where('m.message_id', '=', messageId).executeTakeFirst();
  if (!row) throw failure('NOT_FOUND', 'Không tìm thấy tin nguồn trong hội thoại này.');
  if (row.kind === 'group_thread') throw failure('CONFLICT', 'Tin của nhóm không gắn vào một khách — mở hội thoại riêng rồi lưu.');
  if (!(await familyOf(deps(ctx).repo, contactId)).includes(row.contact_id)) throw failure('CONFLICT', 'Hội thoại này là của khách khác — tải lại rồi lưu.');
  return `message:${conversationId}:${messageId}`;
}

export const factHandlers: Record<string, Handler> = {
  'cake.contact.facts': async (ctx, i) => {
    const repo = deps(ctx).repo;
    if (!(await repo.getContact(i.contactId))) throw failure('NOT_FOUND', 'Không tìm thấy khách.');
    return (await repo.factsOf(await familyOf(repo, i.contactId))).reverse().map((f) => ({
      factId: String(f.factId), contactId: f.contactId, key: f.key, value: f.value, source: f.source, sourceRef: f.sourceRef, validFrom: f.validFrom, validTo: f.validTo,
    }));
  },
  'cake.contact.fact-save': async (ctx, i) => recordFacts(deps(ctx), {
    contactId: i.contactId, facts: i.facts, sourceRef: await sourceRefOf(ctx, i.contactId, i.conversationId, i.sourceMessageId), actor: ctx.actor,
  }),
  'cake.contact.identity-confirm': (ctx, i) => confirmIdentity(deps(ctx), { contactId: i.contactId, channel: i.channel, externalId: i.externalId, actor: ctx.actor }),
};
