// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-116: danh sách action đã khai hợp đồng mà máy chủ CHƯA làm (trả 501), mỗi mã một chủ.
//   Khai action mới mà không làm ⇒ đỏ; làm xong một mã ⇒ phải xoá khỏi danh sách này.
import { describe, expect, it } from 'vitest';
import { ALL_ACTIONS } from '@open-cake/contracts';
import { cakeActions } from '../src/handlers.js';

const PENDING: Record<string, string> = {
  'cake.message.draft': 'L3 (chăm sóc khách)',
  'cake.comment.reply': 'L2 (kênh, PHASE-008)',
  'cake.contact.lookup': 'L0 (trục contact)',
  'cake.contact.resolve': 'L0 (trục contact)',
  'cake.contact.link': 'L0 (trục contact)',
};

describe('action chưa có máy chủ', () => {
  it('đúng bằng danh sách đã chốt', () => {
    const missing = ALL_ACTIONS.filter((a) => !cakeActions().has(a.id)).map((a) => a.id).sort();
    expect(missing).toEqual(Object.keys(PENDING).sort());
  });
});
