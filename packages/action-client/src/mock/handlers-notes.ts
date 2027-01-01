// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:01 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311: ghi chú nội bộ trên máy giả lập (cùng luật: chỉ nhắc người xem được hội thoại; không tạo tin nhắn).
import { ApiError } from '../client.js';
import { iso, type Store } from './store.js';

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod ở adapter
const peopleOf = (s: Store, conversationId: string) => {
  const c = s.conversations.find((x) => x.conversationId === conversationId);
  if (!c) throw new ApiError({ code: 'NOT_FOUND', message: 'Không tìm thấy hội thoại.' });
  const ids = new Set([...(s.members[c.channelAccountId] ?? []), ...(c.assigneeUserId ? [c.assigneeUserId] : [])]);
  const staff = s.staff ?? [{ userId: '2', name: 'Lan (chăm sóc khách)' }, { userId: '3', name: 'Minh (bán hàng)' }];
  return staff.filter((u) => u.userId !== '7' && ids.has(u.userId)).map((u) => ({ userId: u.userId, name: u.name }));
};

export const noteHandlers: Record<string, (s: Store, input: Any) => unknown> = {
  'cake.conversation.notes': (s, i) => ({ notes: s.notes?.[i.conversationId] ?? [], people: peopleOf(s, i.conversationId) }),
  'cake.conversation.note-add': (s, i) => {
    const people = peopleOf(s, i.conversationId);
    const mentioned = [...new Set<string>(i.mentionUserIds)].map((id) => {
      const u = people.find((x) => x.userId === id);
      if (!u) throw new ApiError({ code: 'VALIDATION_ERROR', message: 'Người được nhắc không xem được hội thoại này.', field: 'mentionUserIds' });
      return u.name;
    });
    ((s.notes ??= {})[i.conversationId] ??= []).push({ body: i.body, byName: 'Chủ shop', at: iso(s.now()), mentioned });
    return { ok: true, mentioned: mentioned.length };
  },
};
