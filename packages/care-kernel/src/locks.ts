// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-002: thứ tự khoá DUY NHẤT của mọi lệnh ghi (giữ tới hết giao dịch), để không hai lệnh chờ nhau vòng tròn:
//   1. cổng "people" (lệnh thường: chung · ghép / tách: riêng — không lệnh ghi nào chạy khi đang đổi người) → 2. doc_key → 3. luồng → 4. danh tính → 5. khách (xếp theo mã).
//   Dẫn xuất contact_state đọc cả sổ rồi ghi đè ⇒ mọi nơi gọi refreshState phải giữ khoá của đúng khách đó.
import { KernelError } from './errors.js';
import type { CareRepo, ConversationRow } from './types.js';

export const PEOPLE_GATE = 'people';
export const lockPeople = (repo: CareRepo, mode: 'shared' | 'exclusive' = 'shared') => repo.lock(PEOPLE_GATE, mode);

export async function lockContacts(repo: CareRepo, contactIds: readonly string[]): Promise<void> {
  for (const id of [...new Set(contactIds)].sort()) await repo.lock(`contact|${id}`);
}

/** Cổng chung + khoá khách của hội thoại, rồi ĐỌC LẠI hội thoại (bản đọc trước khi có khoá có thể đã cũ). */
export async function lockConversation(repo: CareRepo, conversationId: string): Promise<ConversationRow> {
  await lockPeople(repo);
  const found = await repo.getConversation(conversationId);
  if (!found) throw new KernelError('NOT_FOUND', 'Không tìm thấy hội thoại.');
  await lockContacts(repo, [found.contactId]);
  return (await repo.getConversation(conversationId))!;
}
