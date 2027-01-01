// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:01 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311: dòng ghi chú nội bộ trong dòng chat và ô soạn ghi chú (nhắc đồng nghiệp). Không dính tới lệnh gửi cho khách.
import { conversationNoteAdd, type Note } from '@open-cake/contracts';
import { useAction } from '@open-cake/action-client';
import { Btn, Chip } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../app/QueryView.js';
import { when } from '../app/format.js';
import { t } from '../i18n/index.js';
import { field, type Kept, type Keep } from './kept.js';

export function NoteLine({ n }: { n: Note }) {
  return (
    <div className="note warn sm" style={{ alignSelf: 'flex-end', maxWidth: '75%', whiteSpace: 'pre-wrap' }}>
      <div className="xs subtle">{t.inbox.chat.noteLine(n.byName, when(n.at))}</div>
      {n.body}
      {n.mentioned.length > 0 && <div className="xs subtle">{t.inbox.chat.noteMentioned(n.mentioned.join(', '))}</div>}
    </div>
  );
}

export function NoteComposer({ conversationId, people, kept, keep, disabled, why }: { conversationId: string; people: { userId: string; name: string }[]; kept: Kept; keep: Keep; disabled: boolean; why?: string }) {
  const add = useAction(conversationNoteAdd);
  const [body, setBody] = field(kept, keep, 'innerNote', '');
  const [picked, setPicked] = field<string[]>(kept, keep, 'mentions', []);
  const save = () => {
    if (!body.trim() || disabled || add.isPending) return;
    add.mutateAsync({ conversationId, body: body.trim(), mentionUserIds: picked.filter((id) => people.some((p) => p.userId === id)) })
      .then(() => { setBody(''); setPicked([]); }, () => {});
  };
  return (
    <div style={{ padding: '4px 16px' }}>
      {people.length > 0 && (
        <div className="row wrap gap8 sm"><span className="subtle">{t.inbox.chat.mention}</span>
          {people.map((p) => <Chip key={p.userId} on={picked.includes(p.userId)} onClick={() => setPicked((x) => (x.includes(p.userId) ? x.filter((i) => i !== p.userId) : [...x, p.userId]))}>@{p.name}</Chip>)}
        </div>
      )}
      <ActionErrorNote error={add.error} />
      <div className="row gap8 mt8">
        <textarea id="composer" className="input" style={{ flex: 1, minHeight: 44, resize: 'none', fontSize: 16 }} value={body} disabled={add.isPending}
          placeholder={t.inbox.chat.notePlaceholder} aria-label={t.inbox.chat.noteAria} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } }} />
        <Btn pri sm disabled={disabled || add.isPending || !body.trim()} title={why} onClick={save}>{t.inbox.chat.noteSave}</Btn>
      </div>
    </div>
  );
}
