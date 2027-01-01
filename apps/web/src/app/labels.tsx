// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:06 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-318: bộ nhãn của shop đọc từ danh mục cake.label (một chỗ cho mọi màn). Shop chưa tạo nhãn nào, hoặc người này không được xem
//   bản ghi ⇒ dùng bộ nhãn mặc định.
import type { ReactNode } from 'react';
import { recordList } from '@open-cake/contracts';
import { useQueryAction } from '@open-cake/action-client';
import { TAG_LOOK, TagTones } from '@open-cake/ui-kit';

export function useLabels(): { names: string[]; tones: Record<string, string> } {
  const q = useQueryAction(recordList, { type: 'cake.label', includeArchived: false });
  const own = (q.data ?? []).flatMap((r) => {
    const name = String(r.data.name ?? r.title).trim();
    return name ? [[name, String(r.data.tone ?? 'none')] as const] : [];
  });
  return { names: own.length ? [...new Set(own.map(([n]) => n))] : Object.keys(TAG_LOOK), tones: Object.fromEntries(own) };
}

/** Cho mọi thẻ nhãn bên trong biết màu đã chọn trong danh mục. */
export function LabelTones({ children }: { children: ReactNode }) {
  return <TagTones.Provider value={useLabels().tones}>{children}</TagTones.Provider>;
}
