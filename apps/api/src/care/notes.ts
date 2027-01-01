// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 11:00 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311: ghi chú nội bộ dùng bảng hoạt động của nền (entity_activities, chỉ thêm) + thông báo trong ứng dụng cho người được nhắc.
//   Sổ chạm khách chỉ ghi "có ghi chú" (không chữ). Nhắc được đúng những người xem được hội thoại.
import { listActivities, logActivity } from '@bizcity/platform/entity/entity';
import { sendNotification } from '@bizcity/platform/core/notify';
import { recordNote } from '@open-cake/care-kernel';
import '../db-types.js';
import { failure, newUlid, type Ctx, type Handler } from '../runtime.js';
import { usersWith } from '../auth/staff.js';
import { PgCareRepo } from './pg-care-repo.js';
import { ALL_INBOX, assertConversationVisible } from './scope.js';

const KEY = 'cake.conversation';

async function conversationOf({ tx, tenantId }: Ctx, conversationId: string) {
  return tx.selectFrom('conversations').select(['channel_account_id', 'assignee_user_id']).where('tenant_id', '=', tenantId).where('conversation_id', '=', conversationId).executeTakeFirstOrThrow();
}
/** Đồng nghiệp đang hoạt động xem được hội thoại này (trừ chính mình). */
async function peopleOf(ctx: Ctx, conversationId: string) {
  const conv = await conversationOf(ctx, conversationId);
  const all = await usersWith(ctx);
  return all.filter((u) => u.userId !== ctx.userId && u.perms.has('cake:inbox-xem')
    && (u.perms.has(ALL_INBOX) || u.userId === conv.assignee_user_id || u.accounts.includes(conv.channel_account_id)))
    .map((u) => ({ userId: u.userId, name: u.name }));
}

export const noteHandlers: Record<string, Handler> = {
  'cake.conversation.notes': async (ctx, i) => {
    await assertConversationVisible(ctx, i.conversationId);
    const [rows, people, everyone] = [await listActivities(ctx.tx, String(ctx.tenantId), KEY, i.conversationId), await peopleOf(ctx, i.conversationId), await usersWith(ctx)];
    const nameOf = (id: string) => everyone.find((u) => u.userId === id)?.name ?? id;
    return {
      notes: rows.filter((r) => r.kind === 'note').map((r) => ({ body: r.body, byName: r.actorName ?? r.actor, at: r.at, mentioned: ((r.data.mentions ?? []) as string[]).map(nameOf) })),
      people,
    };
  },
  'cake.conversation.note-add': async (ctx, i) => {
    await assertConversationVisible(ctx, i.conversationId);
    const people = await peopleOf(ctx, i.conversationId);
    const wanted = [...new Set<string>(i.mentionUserIds)];
    if (wanted.some((id) => !people.some((p) => p.userId === id))) throw failure('VALIDATION_ERROR', 'Người được nhắc không xem được hội thoại này.', { field: 'mentionUserIds' });
    await recordNote({ repo: new PgCareRepo(ctx.tenantId, ctx.tx), now: () => new Date().toISOString(), newId: () => newUlid() }, { conversationId: i.conversationId, actor: ctx.actor });
    await logActivity(ctx.tx, String(ctx.tenantId), KEY, i.conversationId, 'note', ctx.actor, { body: i.body, data: { mentions: wanted } });
    // thông báo KHÔNG chép chữ của ghi chú (chữ có thể chứa dữ liệu khách; người nhận mở hội thoại mới đọc được, đúng phạm vi).
    const key = newUlid();
    for (const userId of wanted) {
      await sendNotification(ctx.tx as never, String(ctx.tenantId), 'core.mention', { to: { userId }, title: 'Bạn được nhắc trong một ghi chú', link: `/#/inbox?conv=${i.conversationId}`, dedupeKey: `note:${key}:${userId}` });
    }
    return { ok: true as const, mentioned: wanted.length };
  },
};
