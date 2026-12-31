// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 10:53 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — mã action đổi hẳn sang gạch nối: bảng tên cũ đủ, mã mới đúng khuôn lõi, mọi action trong hợp đồng đúng khuôn
import { describe, expect, it } from 'vitest';
import { ALL_ACTIONS, LEGACY_ACTION_IDS, actionIdAliases } from '../src/index.js';

// Khuôn của lõi Open Silk (core/actions.ts ID_RE) và bizcity_action@1: gạch nối, không gạch dưới.
const CORE_ID_RE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*){2,}$/;

describe('mã action theo khuôn lõi', () => {
  it('mọi action trong hợp đồng đúng khuôn lõi (không còn gạch dưới)', () => {
    const sai = ALL_ACTIONS.map((a) => a.id).filter((id) => !CORE_ID_RE.test(id));
    expect(sai).toEqual([]);
  });
  it('bảng tên cũ: đủ 22 mục, tên cũ có gạch dưới, tên mới = tên cũ đổi _ → - và là action có thật', () => {
    const ids = new Set(ALL_ACTIONS.map((a) => a.id));
    const cap = Object.entries(LEGACY_ACTION_IDS);
    expect(cap).toHaveLength(22); // [2027-01-01 02:43 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: bỏ tên cũ của 4 action đã gỡ
    for (const [cu, moi] of cap) {
      expect(cu).toMatch(/_/);
      expect(moi).toBe(cu.replace(/_/g, '-'));
      expect(ids.has(moi)).toBe(true);
    }
  });
  it('actionIdAliases: tên mới ⇒ [mới, cũ]; tên cũ ⇒ cùng kết quả; mã không đổi ⇒ một tên', () => {
    expect(actionIdAliases('cake.catalog-item.create')).toEqual(['cake.catalog-item.create', 'cake.catalog_item.create']);
    expect(actionIdAliases('cake.catalog_item.create')).toEqual(['cake.catalog-item.create', 'cake.catalog_item.create']);
    expect(actionIdAliases('cake.contact.link')).toEqual(['cake.contact.link']);
  });
});
