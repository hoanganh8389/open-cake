// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3/S006-6 · PHASE-007 S007-3/S007-6 — tin ra kênh thật (contracts/BIZCITY-CHANNEL-COMMAND-v1):
//   cake.message.send ⇒ kernel requestSend (dòng sổ + tin "đang gửi") + lệnh bizcity_channel_command@1 vào hàng chờ channel_commands CÙNG giao dịch ⇒ gọi máy kết nối ngay.
//   202 ⇒ accepted (kết quả thật về bằng delivery.updated) · 4xx ⇒ rejected, tin "lỗi" · mạng / 5xx ⇒ queued, gửi lại CÙNG Idempotency-Key mỗi 15 giây (giãn dần);
//   quá 10 phút ⇒ given_up, tin "chưa rõ đã gửi" — KHÔNG tự gửi bằng khoá mới (R-CAKE-SEND-2), nhân viên xem rồi bấm gửi lại.
//   cake.channel.test ⇒ lệnh account.test gọi thẳng (không xếp hàng); máy kết nối nhận ⇒ channel_accounts.tested_at. Chưa có máy kết nối ⇒ NOT_READY, không giả là đã gửi.
// [2027-01-01 02:04 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — đích lệnh DUY NHẤT là máy kết nối của đơn vị (ADR-0005, bỏ Hub); một đơn vị chưa có máy kết nối không làm dừng vòng gửi lại của đơn vị khác.
import { sql } from 'kysely';
import { db, type Db } from '@bizcity/platform/db/client';
import { withTenant } from '../with-tenant.js';
import { dueChannelCommands } from '../moi-don-vi.js';
import { requestSend, type KernelDeps } from '@open-cake/care-kernel';
import { ChannelCommandSchema, missingVarsMessage, unresolvedVars, type ChannelCommand } from '@open-cake/contracts';
import { cakeError, failure, newUlid, type Ctx, type Handler } from '../runtime.js';
import { signBody } from '../orders/clients.js';
import { notifyChanged } from '../stream.js';
import { PgCareRepo } from './pg-care-repo.js';
import { channelTarget, type ChannelTarget } from './channel-link.js'; // [2026-11-26 09:55 PM Johnny Chu - Chu Hoàng Anh] KN K5 — máy kết nối của đơn vị
import { assertConversationVisible } from './scope.js';
import { assertNoNewerReply } from './team.js';
import { resolveOutgoing, withFileLinks } from '../storage/attach.js';

const GIVE_UP_MS = 10 * 60_000;
export const CAPS = ['cake.conversation.manage', 'cake.message.send'];

/**
 * [2026-11-26 11:08 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-6 — "Đã thử hai chiều" CHỈ khi có bằng chứng thật trên tài khoản kênh này (không hiện sẵn):
 *   chiều ra = một tin do LỆNH Cake gửi (có dòng channel_commands) mà Cell đã báo delivery.updated sent / delivered / read — tin chủ gõ trên điện thoại không tính (không đi đường lệnh);
 *   chiều vào = có ít nhất một tin khách vào qua cổng nhận. Cả hai ⇒ đường Cake ⇄ kênh thông cả hai hướng; thiếu một ⇒ false (nhắn thử một tin rồi nhờ khách / số thứ hai nhắn lại).
 */
export async function twoWayEvidence(tx: Db, tenantId: string, channelAccountId: string): Promise<boolean> {
  const { rows: [r] } = await sql<{ out_ok: boolean | null; in_ok: boolean | null }>`
    SELECT bool_or(m.direction = 'out' AND m.delivery IN ('sent', 'delivered', 'read') AND EXISTS (SELECT 1 FROM channel_commands k WHERE k.tenant_id = m.tenant_id AND k.message_id = m.message_id)) AS out_ok,
           bool_or(m.direction = 'in') AS in_ok
      FROM messages m JOIN conversations c ON c.conversation_id = m.conversation_id
     WHERE m.tenant_id = ${tenantId} AND c.channel_account_id = ${channelAccountId}`.execute(tx);
  return r?.out_ok === true && r?.in_ok === true;
}

/** Một lần gọi máy kết nối. null = không tới được (mạng / hết giờ). */
export async function callConnector(h: ChannelTarget, cmd: ChannelCommand): Promise<{ status: number; error: string | null } | null> {
  const raw = JSON.stringify(cmd);
  try {
    const res = await fetch(h.url, {
      method: 'POST', body: raw, signal: AbortSignal.timeout(8000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${h.key}`, 'idempotency-key': cmd.idempotencyKey, 'x-bizcity-contract': 'bizcity_channel_command@1', 'x-bizcity-signature': signBody(h.secret, raw) },
    });
    let error: string | null = null;
    if (res.status !== 202) { const j = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null; error = j?.error ? `${j.error.code ?? res.status}: ${j.error.message ?? ''}` : `Máy kết nối trả ${res.status}`; }
    return { status: res.status, error };
  } catch { return null; } // nuot-loi: mạng / hết giờ ⇒ queued (gửi lại cùng khoá)
}

export type CmdRow = { tenant_id: string; command_key: string; message_id: string | null; body: unknown; attempts: number; created_at: Date };

/** Gửi một lệnh trong hàng chờ và ghi kết quả. */
export async function dispatch(tx: Db, r: CmdRow): Promise<'accepted' | 'rejected' | 'queued' | 'given_up'> {
  // [2026-11-27 11:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-018 — file:<id> ⇒ đường dẫn ký MỚI mỗi lần gửi (bản lưu trong hàng chờ giữ nguyên)
  const target = await channelTarget(tx, r.tenant_id).catch(() => null); // nuot-loi: chưa có máy kết nối ⇒ coi như không tới được, giữ trong hàng chờ
  const res = target && await callConnector(target, await withFileLinks(tx, r.tenant_id, r.body as ChannelCommand));
  const now = new Date();
  const where = <Q extends { where: (...a: any[]) => Q }>(q: Q) => q.where('tenant_id', '=', r.tenant_id).where('command_key', '=', r.command_key); // eslint-disable-line @typescript-eslint/no-explicit-any
  const msg = (delivery: string) => r.message_id ? tx.updateTable('messages').set({ delivery }).where('tenant_id', '=', r.tenant_id).where('message_id', '=', r.message_id).where('delivery', '=', 'accepted').execute() : null;
  if (res?.status === 202) {
    await where(tx.updateTable('channel_commands').set({ state: 'accepted', attempts: r.attempts + 1, last_error: null, done_at: now })).execute();
    return 'accepted';
  }
  if (res && res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
    await where(tx.updateTable('channel_commands').set({ state: 'rejected', attempts: r.attempts + 1, last_error: res.error, done_at: now })).execute();
    await msg('failed'); // máy kết nối từ chối hẳn ⇒ chắc chắn chưa tới kênh
    return 'rejected';
  }
  const attempts = r.attempts + 1;
  if (now.getTime() - new Date(r.created_at).getTime() >= GIVE_UP_MS) {
    await where(tx.updateTable('channel_commands').set({ state: 'given_up', attempts, last_error: res?.error ?? 'Không tới được máy kết nối', done_at: now })).execute();
    await msg('unknown'); // có thể máy kết nối đã nhận mà trả lời bị mất ⇒ chưa rõ
    return 'given_up';
  }
  await where(tx.updateTable('channel_commands').set({ attempts, last_error: res?.error ?? 'Không tới được máy kết nối', next_at: new Date(now.getTime() + Math.min(60_000, 5000 * 2 ** Math.min(attempts, 4))) })).execute();
  return 'queued';
}

/** Gửi lại các lệnh queued đến hạn (mọi đơn vị; mỗi lệnh trong ngữ cảnh đơn vị của nó, khoá dòng để hai bản API không gửi trùng lượt). */
export async function retryChannelCommands(limit = 50): Promise<number> {
  // [2027-01-01 10:44 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: tìm việc của mọi đơn vị qua phạm vi hệ thống (RLS đóng); mỗi lệnh chạy trong đơn vị của nó.
  const due = await dueChannelCommands(limit);
  for (const d of due) {
    await withTenant(d.tenant_id, () => db.transaction().execute(async (tx) => {
      const r = await tx.selectFrom('channel_commands').select(['tenant_id', 'command_key', 'message_id', 'body', 'attempts', 'created_at']).where('tenant_id', '=', d.tenant_id).where('command_key', '=', d.command_key)
        .where('state', '=', 'queued').forUpdate().skipLocked().executeTakeFirst();
      if (r && (await dispatch(tx, r as CmdRow)) !== 'queued') await notifyChanged(tx, d.tenant_id, CAPS);
    }));
  }
  return due.length;
}

export async function accountOf(tx: Db, tenantId: string, channelAccountId: string) {
  const a = await tx.selectFrom('channel_accounts').select(['channel_account_id', 'channel', 'external_account_id', 'cell_ref', 'status', 'capabilities']).where('tenant_id', '=', tenantId).where('channel_account_id', '=', channelAccountId).executeTakeFirst();
  if (!a) throw failure('NOT_FOUND', 'Không tìm thấy tài khoản kênh.');
  if (a.status !== 'connected' || !a.cell_ref) throw cakeError('CAKE_CHANNEL_NOT_CONNECTED');
  return a as typeof a & { cell_ref: string };
}

const deps = ({ tx, tenantId }: Ctx): KernelDeps => ({ repo: new PgCareRepo(tenantId, tx), now: () => new Date().toISOString(), newId: () => newUlid() });

export const sendHandlers: Record<string, Handler> = {
  'cake.message.send': async (ctx, i) => {
    await assertConversationVisible(ctx, i.conversationId);
    // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-315: chữ còn biến chưa điền ⇒ không gửi cho khách.
    const missing = unresolvedVars(i.text);
    if (missing.length) throw cakeError('CAKE_TEMPLATE_MISSING', missingVarsMessage(missing));
    const { tx, tenantId } = ctx;
    const conv = await tx.selectFrom('conversations').select(['channel_account_id', 'external_thread_id', 'kind', 'window_until']).where('tenant_id', '=', tenantId).where('conversation_id', '=', i.conversationId).executeTakeFirstOrThrow();
    const acc = await accountOf(tx, tenantId, conv.channel_account_id);
    if (conv.kind === 'comment_thread') throw failure('VALIDATION_ERROR', 'Hội thoại bình luận trả lời bằng "Trả lời bình luận".');
    if (acc.channel === 'facebook_page' && conv.window_until && new Date(conv.window_until).getTime() < Date.now()) throw cakeError('CAKE_WINDOW_CLOSED');
    // [2026-11-27 01:26 PM Johnny Chu - Chu Hoàng Anh] PHASE-018 / S007-3 — tệp phải là file:<id> đã tải lên của đơn vị (thông tin lấy từ bảng files); kiểm TRƯỚC khi ghi tin ⇒ lỗi không để tin treo
    const attachments = await resolveOutgoing(tx, tenantId, acc, i.attachments as ChannelCommand['content']['attachments']);
    await channelTarget(tx, tenantId); // chưa có đích lệnh ⇒ báo ngay, không ghi tin "đang gửi" mãi
    const r = await requestSend(deps(ctx), { conversationId: i.conversationId, text: i.text, actor: ctx.actor, userId: ctx.userId,
      ...(i.seenMessageId ? { guard: () => assertNoNewerReply(ctx, i.conversationId, i.seenMessageId) } : {}) }); // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-314
    const body = ChannelCommandSchema.parse({
      contract: 'bizcity_channel_command@1', operation: 'message.send', idempotencyKey: r.commandKey, channel: acc.channel,
      channelAccount: { cellRef: acc.cell_ref, externalAccountId: acc.external_account_id }, target: { externalThreadId: conv.external_thread_id, anchor: null },
      content: { type: attachments.length ? (['image', 'video', 'audio'].find((k) => k === attachments[0]!.type) ?? 'file') as 'file' : 'text', text: i.text || null, attachments },
      options: { messageTag: null, quoteExternalMessageId: null }, requestedBy: { kind: 'user', id: ctx.userId ?? ctx.actor },
    });
    if (attachments.length) await tx.updateTable('messages').set({ attachments: JSON.stringify(attachments) }).where('tenant_id', '=', tenantId).where('message_id', '=', r.messageId).execute();
    const created_at = new Date();
    await tx.insertInto('channel_commands').values({ tenant_id: tenantId, command_key: r.commandKey, operation: 'message.send', channel_account_id: acc.channel_account_id, message_id: r.messageId, body: JSON.stringify(body), created_by: ctx.actor, created_at }).execute();
    await dispatch(tx, { tenant_id: tenantId, command_key: r.commandKey, message_id: r.messageId, body, attempts: 0, created_at });
    await notifyChanged(tx, tenantId, CAPS);
    const m = await tx.selectFrom('messages').select(['delivery']).where('tenant_id', '=', tenantId).where('message_id', '=', r.messageId).executeTakeFirstOrThrow();
    return { messageId: r.messageId, conversationId: i.conversationId, direction: 'out', text: i.text, attachments, at: r.at, e2ee: false, delivery: m.delivery, reaction: null, sentByUserId: ctx.userId };
  },
  'cake.channel.test': async ({ tx, tenantId, actor, userId }, i) => {
    const acc = await accountOf(tx, tenantId, i.channelAccountId);
    const cmd = ChannelCommandSchema.parse({
      contract: 'bizcity_channel_command@1', operation: 'account.test', idempotencyKey: `cake:0:account_test:${Math.floor(Date.now() / 1000)}`, channel: acc.channel,
      channelAccount: { cellRef: acc.cell_ref, externalAccountId: acc.external_account_id }, target: { externalThreadId: null, anchor: null },
      content: { type: 'none', text: null, attachments: [] }, options: { messageTag: null, quoteExternalMessageId: null }, requestedBy: { kind: 'user', id: userId ?? actor },
    });
    const res = await callConnector(await channelTarget(tx, tenantId), cmd);
    if (res?.status !== 202) throw cakeError('CAKE_CHANNEL_NOT_CONNECTED', res ? `Máy kết nối không nhận lệnh gửi thử (${res.error}).` : 'Không tới được máy kết nối.');
    const testedAt = new Date();
    await tx.updateTable('channel_accounts').set({ tested_at: testedAt }).where('tenant_id', '=', tenantId).where('channel_account_id', '=', acc.channel_account_id).execute();
    await notifyChanged(tx, tenantId, ['cake.channel.manage']);
    return { testedAt: testedAt.toISOString(), twoWay: await twoWayEvidence(tx, tenantId, acc.channel_account_id) };
  },
};
