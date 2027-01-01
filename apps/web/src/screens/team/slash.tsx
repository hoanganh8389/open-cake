// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-315: gõ "/mã" trong ô soạn ⇒ gợi ý tin nhắn nhanh; chọn thì thay "/mã" bằng nội dung đã điền biến.
import { useState, type KeyboardEvent } from 'react';
import { fillTemplate, recordList, TEMPLATE_VARS, type TemplateValues } from '@open-cake/contracts';
import { useQueryAction } from '@open-cake/action-client';
import { cx } from '@open-cake/ui-kit';
import { t } from '../../i18n/index.js';

const TOKEN = /(^|\s)(\/[^\s/]*)$/;

export function useSlash(text: string, setText: (v: string) => void, values: TemplateValues) {
  const token = TOKEN.exec(text)?.[2];
  const [at, setAt] = useState(0);
  const [closed, setClosed] = useState<string>();
  const replies = useQueryAction(recordList, { type: 'cake.quick_reply', includeArchived: false }, { enabled: !!token });
  const matches = !token || closed === token ? [] : (replies.data ?? []).filter((r) => token === '/' || String(r.data.shortcut ?? '').toLowerCase().startsWith(token.toLowerCase())).slice(0, 6);
  const cur = Math.min(at, matches.length - 1);
  const pick = (i: number) => {
    const r = matches[i];
    if (r) setText(text.replace(TOKEN, (_m, sp: string) => sp + fillTemplate(String(r.data.body ?? ''), values).text));
    setAt(0);
  };
  /** true = phím đã dùng cho bảng gợi ý, ô soạn đừng xử lý tiếp. */
  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (!matches.length) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setAt(Math.max(0, Math.min(matches.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))));
    else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') pick(cur);
    else if (e.key === 'Escape') { setClosed(token); e.stopPropagation(); }
    else return false;
    e.preventDefault();
    return true;
  };
  const menu = matches.length ? (
    <div className="card slash" role="listbox" aria-label={t.team.template.menu}>
      {matches.map((r, i) => {
        const filled = fillTemplate(String(r.data.body ?? ''), values);
        return (
          <button type="button" key={r.recordId} role="option" aria-selected={i === cur} className={cx('pick-row', i === cur && 'on')} onMouseDown={(e) => { e.preventDefault(); pick(i); }}>
            <b>{String(r.data.shortcut ?? '')}</b><span className="tx">{filled.text}</span>
            {filled.missing.length > 0 && <span className="badge warn">{t.team.template.missingShort}: {filled.missing.map((v) => TEMPLATE_VARS[v]).join(', ')}</span>}
          </button>
        );
      })}
      <div className="xs subtle" style={{ padding: '4px 12px' }}>{t.team.template.hint}</div>
    </div>
  ) : null;
  return { onKeyDown, menu };
}
