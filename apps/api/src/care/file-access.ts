// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 11:02 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-204: ai xem được một tệp chat = người xem được hội thoại mang tệp đó (cùng phạm vi với tin);
//   tệp vừa tải lên chưa gắn tin nào thì chỉ người tải; cake:all-inbox-xem thấy hết. Ngoài phạm vi ⇒ 404. Kèm: tải lại tệp đến bị hỏng (S020-203).
import { sql } from 'kysely';
import type { Attachment } from '@open-cake/contracts';
import { failure, type Ctx, type Handler } from '../runtime.js';
import { fileLink } from '../storage/routes.js';
import { notifyChanged } from '../stream.js';
import { ALL_INBOX, assertConversationVisible, scopeSql } from './scope.js';

const LINK_TTL_SEC = 10 * 60;

export async function assertFileVisible(ctx: Ctx, fileId: string): Promise<void> {
  if (ctx.can(ALL_INBOX)) return; // có hay không đã do câu đọc tệp (theo đơn vị) quyết
  const has = JSON.stringify([{ ref: `file:${fileId}` }]);
  const cond = scopeSql(ctx)!;
  const seen = await ctx.tx.selectFrom('messages as m').innerJoin('conversations as v', 'v.conversation_id', 'm.conversation_id').select('m.message_id')
    .where('m.tenant_id', '=', ctx.tenantId).where('v.tenant_id', '=', ctx.tenantId).where(sql<boolean>`m.attachments @> ${has}::jsonb`).where(cond).limit(1).executeTakeFirst();
  if (seen) return;
  const used = await ctx.tx.selectFrom('messages').select('message_id').where('tenant_id', '=', ctx.tenantId).where(sql<boolean>`attachments @> ${has}::jsonb`).limit(1).executeTakeFirst();
  const own = used ? undefined : await ctx.tx.selectFrom('files').select('file_id').where('tenant_id', '=', ctx.tenantId).where('file_id', '=', fileId).where('created_by', '=', ctx.actor).executeTakeFirst();
  if (!own) throw failure('NOT_FOUND', 'Không có tệp này.');
}

export const fileAccessHandlers: Record<string, Handler> = {
  'cake.file.link': async (ctx, i) => {
    await assertFileVisible(ctx, i.fileId);
    const { url, file } = await fileLink(ctx.tx, ctx.tenantId, i.fileId, LINK_TTL_SEC);
    // bộ đĩa: đường dẫn tương đối cho trình duyệt (cùng nguồn với app), kèm tên gốc để tải về đúng tên
    const local = url.indexOf('/files/v1/');
    return { url: local >= 0 ? `${url.slice(local)}?name=${encodeURIComponent(file.name)}` : url, ...file };
  },
  'cake.file.retry': async (ctx, i) => {
    const { tx, tenantId } = ctx;
    const m = await tx.selectFrom('messages').select(['conversation_id', 'attachments']).where('tenant_id', '=', tenantId).where('message_id', '=', i.messageId).forUpdate().executeTakeFirst();
    if (!m) throw failure('NOT_FOUND', 'Không tìm thấy tin.');
    await assertConversationVisible(ctx, m.conversation_id);
    const row = await tx.updateTable('attachment_fetches').set({ state: 'pending', attempts: 0, next_at: new Date(), last_error: null })
      .where('tenant_id', '=', tenantId).where('message_id', '=', i.messageId).where('idx', '=', i.index).executeTakeFirst();
    if (!Number(row.numUpdatedRows)) throw failure('NOT_FOUND', 'Không có tệp nào đang chờ tải lại.');
    const list = (m.attachments ?? []) as Attachment[];
    if (list[i.index]) delete list[i.index]!.state;
    await tx.updateTable('messages').set({ attachments: JSON.stringify(list) }).where('tenant_id', '=', tenantId).where('message_id', '=', i.messageId).execute();
    await notifyChanged(tx, tenantId, ['cake.conversation.manage']);
    return { ok: true as const };
  },
};
