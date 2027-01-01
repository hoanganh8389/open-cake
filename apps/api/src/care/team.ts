// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314: làm chung một hộp thư.
//   · Người nhận hội thoại = nhân viên đang hoạt động, đọc được tin (cake:inbox-xem) và thấy được tài khoản kênh đó (thành viên, hoặc cake:all-inbox-xem).
//   · "Đang soạn" giữ trong bộ nhớ tiến trình (như presence của lõi): khởi động lại thì mất, tự đầy lại sau vài giây; nhiều bản API thì mỗi bản chỉ thấy phần của mình.
//     Đây chỉ là lời báo; chỗ CHẶN trả lời trùng là assertNoNewerReply, chạy trong giao dịch gửi, sau khoá khách.
import { sql } from 'kysely';
import { TYPING_TTL_MS } from '@open-cake/contracts';
import { permissionResolver } from '../auth/staff.js';
import { cakeError, failure, type Ctx, type Handler } from '../runtime.js';
import { ALL_INBOX, assertConversationVisible } from './scope.js';

type Person = { userId: string; name: string; active: boolean; canSee: boolean };

/** Mọi nhân viên của đơn vị, kèm việc họ có thấy được hội thoại này không. */
async function people(ctx: Ctx, conversationId: string): Promise<Person[]> {
  const { rows } = await sql<{ id: string; full_name: string; role: string; is_active: boolean; custom: string | null; member: boolean }>`
    SELECT u.id::text AS id, u.full_name, u.role, u.is_active,
      (SELECT r.code FROM user_role_assignments a JOIN tenant_roles r ON r.id = a.tenant_role_id AND r.tenant_id = a.tenant_id
        WHERE a.tenant_id = u.tenant_id AND a.user_id = u.id AND a.revoked_at IS NULL ORDER BY a.granted_at DESC LIMIT 1) AS custom,
      EXISTS (SELECT 1 FROM channel_account_members m JOIN conversations v ON v.tenant_id = m.tenant_id AND v.channel_account_id = m.channel_account_id
        WHERE v.tenant_id = u.tenant_id AND v.conversation_id = ${conversationId} AND m.user_id = u.id::text) AS member
    FROM users u WHERE u.tenant_id = ${ctx.tenantId} ORDER BY u.full_name`.execute(ctx.tx);
  const permsOf = await permissionResolver(ctx);
  // [2027-01-01 11:09 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312: người quản được nhân viên (users:write — chủ, quản lý) vốn gắn được tài khoản kênh, nên được giao MỘT hội thoại
  // cho người ngoài kênh và người đó thấy đúng hội thoại ấy (PHASE-004, NT-NV-006). Người khác chỉ chuyển cho người đã thấy kênh.
  const grants = ctx.can('users:write');
  return rows.map((u) => {
    const perms = permsOf(u.role, u.custom);
    return { userId: u.id, name: u.full_name, active: u.is_active, canSee: perms.has('cake:inbox-xem') && (grants || u.member || perms.has(ALL_INBOX)) };
  });
}

/** Giao cho người đã ngưng / không thấy kênh ⇒ từ chối TRƯỚC khi chạm sổ. */
export async function assertAssignable(ctx: Ctx, conversationId: string, userId: string): Promise<void> {
  const p = (await people(ctx, conversationId)).find((x) => x.userId === userId);
  if (!p) throw failure('VALIDATION_ERROR', 'Không có nhân viên này trong đơn vị.', { field: 'userId' });
  if (!p.active) throw cakeError('CAKE_ASSIGNEE_INACTIVE');
  if (!p.canSee) throw cakeError('CAKE_ASSIGNEE_NO_ACCESS');
}

/**
 * Sau tin người gửi đã xem, có ai khác trả lời chưa (đồng nghiệp, hoặc chủ gõ trên điện thoại)? Có ⇒ CAKE_REPLY_COLLISION.
 * Gọi SAU khi đã khoá khách: hai người bấm cùng lúc thì người sau đọc được tin của người trước.
 * "Sau" = ghi vào sổ sau (touch_id) và không cũ hơn về giờ — tin lịch sử kéo về muộn không tính. Tin gửi lỗi không tính.
 */
export async function assertNoNewerReply(ctx: Ctx, conversationId: string, seenMessageId: string): Promise<void> {
  const { rows: [r] } = await sql<{ name: string | null }>`
    SELECT u.full_name AS name FROM messages seen
      JOIN messages m ON m.tenant_id = seen.tenant_id AND m.conversation_id = seen.conversation_id AND m.touch_id > seen.touch_id AND m.at >= seen.at
      LEFT JOIN users u ON u.tenant_id = m.tenant_id AND u.id::text = m.sent_by
    WHERE seen.tenant_id = ${ctx.tenantId} AND seen.conversation_id = ${conversationId} AND seen.message_id = ${seenMessageId}
      AND m.direction = 'out' AND m.delivery IS DISTINCT FROM 'failed' AND m.revoked_at IS NULL
      ${ctx.userId ? sql`AND m.sent_by IS DISTINCT FROM ${ctx.userId}` : sql``}
    ORDER BY m.touch_id DESC LIMIT 1`.execute(ctx.tx);
  if (r) throw cakeError('CAKE_REPLY_COLLISION', r.name ? `${r.name} vừa trả lời khách này.` : undefined);
}

/** (đơn vị | hội thoại) ⇒ người đang soạn. */
const typing = new Map<string, Map<string, { name: string; until: number }>>();

export const teamHandlers: Record<string, Handler> = {
  'cake.conversation.assignees': async (ctx, i) => {
    await assertConversationVisible(ctx, i.conversationId);
    return (await people(ctx, i.conversationId)).filter((p) => p.active && p.canSee).map((p) => ({ userId: p.userId, name: p.name, me: p.userId === ctx.userId }));
  },
  'cake.conversation.presence': async (ctx, i) => {
    await assertConversationVisible(ctx, i.conversationId);
    const key = `${ctx.tenantId}|${i.conversationId}`, now = Date.now();
    const here = typing.get(key) ?? new Map<string, { name: string; until: number }>();
    for (const [id, p] of here) if (p.until <= now) here.delete(id);
    if (ctx.userId) {
      if (i.typing && ctx.can('cake:inbox-lap')) {
        const name = here.get(ctx.userId)?.name
          ?? (await sql<{ full_name: string }>`SELECT full_name FROM users WHERE tenant_id = ${ctx.tenantId} AND id::text = ${ctx.userId}`.execute(ctx.tx)).rows[0]?.full_name ?? '';
        here.set(ctx.userId, { name, until: now + TYPING_TTL_MS });
      } else here.delete(ctx.userId);
    }
    if (here.size) typing.set(key, here); else typing.delete(key);
    return [...here].filter(([id]) => id !== ctx.userId).map(([userId, p]) => ({ userId, name: p.name }));
  },
};
