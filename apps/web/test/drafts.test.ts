// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:57 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-303: nháp theo hội thoại còn sau khi tải lại, không lẫn giữa hai khách, xoá là sạch.
import { describe, expect, it } from 'vitest';
import { createDraftStore } from '../src/app/drafts.js';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
};

describe('kho nháp', () => {
  it('giữ riêng theo hội thoại, qua tải lại; không mang trạng thái đang gửi; xoá là sạch', () => {
    const box = memory();
    const a = createDraftStore(box);
    a.set('A:1', 'text', () => 'chào chị');
    a.set('A:1', 'sending', () => true);
    a.set('B:2', 'text', () => 'dạ');
    a.set('B:2', 'text', () => '');
    const reloaded = createDraftStore(box).snapshot();
    expect(reloaded['A:1']).toEqual({ text: 'chào chị' });
    expect(reloaded['B:2']).toEqual({ text: '' });
    a.clear();
    expect(createDraftStore(box).snapshot()).toEqual({});
  });
  it('kho hỏng hoặc không có ⇒ vẫn chạy', () => {
    const box = memory();
    box.setItem('cake.drafts', '{hỏng');
    expect(createDraftStore(box).snapshot()).toEqual({});
    const none = createDraftStore(null);
    none.set('A:1', 'text', () => 'x');
    expect(none.snapshot()['A:1']).toEqual({ text: 'x' });
  });
});
