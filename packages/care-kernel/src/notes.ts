// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2027-01-01 11:00 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311: dòng sổ "đã có ghi chú" (không chữ). Chữ của ghi chú do tầng gọi giữ; không đổi trạng thái chờ trả lời.
import { KernelError } from './errors.js';
import { lockContacts, lockPeople } from './locks.js';
import { assertSource } from './source.js';
import type { KernelDeps } from './types.js';

export async function recordNote({ repo, now, newId }: KernelDeps, input: { conversationId: string; actor: string }): Promise<{ contactId: string }> {
  assertSource(input.actor, 'note');
  return repo.tx(async () => {
    await lockPeople(repo);
    const conv = await repo.getConversation(input.conversationId);
    if (!conv) throw new KernelError('NOT_FOUND', 'Không tìm thấy hội thoại.');
    await lockContacts(repo, [conv.contactId]);
    const at = now();
    const eventId = newId('event');
    await repo.insertEvent({ eventId, source: input.actor, docKey: `note|${conv.conversationId}|${eventId}`, version: 1, type: 'conversation.note', payload: { conversationId: conv.conversationId }, receivedAt: at, actor: input.actor });
    await repo.appendLedger({ eventId, contactId: conv.contactId, conversationId: conv.conversationId, channelAccountId: conv.channelAccountId, channel: null, kind: 'note', direction: 'none', qty: 1, isReversal: false, reversesId: null,
      dims: { by: input.actor }, at });
    return { contactId: conv.contactId };
  });
}
