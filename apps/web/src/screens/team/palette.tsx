// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-317: Ctrl+K — tìm khách và chạy lệnh của hội thoại đang mở chỉ bằng bàn phím.
//   Lệnh của khung chat bấm đúng nút đang có (data-cmd) ⇒ một đường, cùng quyền, cùng trạng thái khoá; nút không có / đang khoá thì lệnh không hiện.
import { useEffect, useState } from 'react';
import { conversationList } from '@open-cake/contracts';
import { useQueryAction } from '@open-cake/action-client';
import { cx } from '@open-cake/ui-kit';
import { useRoute } from '../../app/route.js';
import { t } from '../../i18n/index.js';

const L = t.team.palette;
const CHAT = ['assign', 'quick', 'price', 'order', 'open360', 'info'] as const;
const FILTERS = ['all', 'mine', 'unread', 'unanswered'] as const;
const button = (cmd: string) => document.querySelector<HTMLButtonElement>(`[data-cmd="${cmd}"]:not(:disabled)`);
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/gi, 'd').toLowerCase();

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  return open ? <Panel close={() => setOpen(false)} /> : null;
}

function Panel({ close }: { close: () => void }) {
  const { setQuery } = useRoute();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const found = useQueryAction(conversationList, { filter: 'all', q: q.trim() || undefined, limit: 8 }, { enabled: !!q.trim() });
  const compose = document.getElementById('composer');
  const commands = [
    ...(compose ? [{ key: 'compose', label: L.compose, run: () => compose.focus() }] : []),
    ...CHAT.filter(button).map((c) => ({ key: c, label: L[c], run: () => button(c)?.click() })),
    ...FILTERS.map((f) => ({ key: f, label: L[f], run: () => setQuery({ filter: f === 'all' ? null : f, conv: null }) })),
  ].filter((c) => fold(c.label).includes(fold(q.trim())));
  const rows = [...commands, ...(q.trim() ? (found.data ?? []).map((c) => ({ key: c.conversationId, label: L.customer(c.title), run: () => setQuery({ account: null, filter: null, q: null, conv: c.conversationId }) })) : [])];
  const cur = Math.max(0, Math.min(at, rows.length - 1));
  // lệnh chạy SAU khi bảng đóng ⇒ con trỏ nhảy vào ô soạn / bảng giao không bị bảng lệnh giữ lại.
  const run = (i: number) => { const r = rows[i]; if (r) { close(); setTimeout(r.run); } };
  return (
    <div className="sheet-bg" onClick={close}>
      <div className="sheet palette" role="dialog" aria-modal="true" aria-label={L.title} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, Math.min(rows.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1)))); }
        else if (e.key === 'Enter') { e.preventDefault(); run(cur); }
      }}>
        <input className="input" autoFocus placeholder={L.search} aria-label={L.search} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
        <div role="listbox">
          {rows.map((r, i) => <button type="button" key={r.key} role="option" aria-selected={i === cur} className={cx('pick-row', i === cur && 'on')} onMouseEnter={() => setAt(i)} onClick={() => run(i)}>{r.label}</button>)}
          {!rows.length && <div className="muted" style={{ padding: 12 }}>{L.empty}</div>}
        </div>
        <div className="xs subtle" style={{ padding: '6px 12px' }}>{L.hint}</div>
      </div>
    </div>
  );
}
