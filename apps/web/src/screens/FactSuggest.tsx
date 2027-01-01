// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:42 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: thẻ "Lưu thông tin từ tin này?" (theo mockup). Chỉ gợi ý: người bán sửa rồi bấm Lưu;
//   số đã thuộc khách khác thì không lưu, hiện lối sang so hai khách. Bỏ qua ⇒ nhớ theo ngăn của hội thoại, không hỏi lại tin đó.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FactInputSchema, contactFactSave, contactFacts, contactGet, findFacts, type Conversation, type Found, type FoundFact, type Message } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Btn, Card } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../app/QueryView.js';
import { go } from '../app/route.js';
import { useCan } from '../app/permissions.js';
import { t } from '../i18n/index.js';
import { field, type Kept, type Keep } from './kept.js';

type Conflict = { kind: 'phone' | 'email'; contactId: string; displayName: string; eventId: string };
export type Suggestion = { messageId: string; facts: FoundFact[]; recipient: boolean; conflicts: Conflict[]; skip: () => void; note: (c: Conflict[]) => void };

/** Tin MỚI NHẤT của khách còn thông tin chưa lưu; đã bỏ qua tin nào thì không lục tiếp tin cũ hơn. */
export function useFactSuggestion(conv: Conversation, messages: Message[] | undefined, kept: Kept, keep: Keep): Suggestion | null {
  const can = useCan('cake:contacts-sua') && conv.kind !== 'group_thread';
  const found = useMemo(() => (messages ?? []).filter((m) => m.direction === 'in' && !m.revokedAt)
    .map((m): Found & { messageId: string } => ({ messageId: m.messageId, ...findFacts(m.text) })).filter((f) => f.facts.length).reverse(), [messages]);
  const enabled = can && found.length > 0;
  const contact = useQueryAction(contactGet, { contactId: conv.contactId }, { enabled });
  const saved = useQueryAction(contactFacts, { contactId: conv.contactId }, { enabled });
  const [skipped, setSkipped] = field<string[]>(kept, keep, 'factSkip', []);
  const [conflict, setConflict] = field<{ messageId: string; list: Conflict[] } | null>(kept, keep, 'factConflict', null);
  if (!enabled || !contact.data || !saved.data) return null;
  const known = new Set<string>(contact.data.identities.filter((i) => i.channel === 'phone' || i.channel === 'email').map((i) => `${i.channel}:${i.externalId}`));
  for (const r of saved.data.filter((x) => !x.validTo)) {
    const key = r.key.replace('cake.contact.', '');
    if (key === 'recipient') for (const [k, v] of Object.entries(r.value as Record<string, string>)) known.add(`${k}:${v}`);
    else known.add(`${key}:${String(r.value)}`);
  }
  for (const f of found) {
    if (skipped.includes(f.messageId)) return null;
    const mine = conflict?.messageId === f.messageId ? conflict.list : [];
    const facts = f.facts.filter((x) => !known.has(`${x.kind}:${x.value}`));
    if (facts.length || mine.length) {
      return { messageId: f.messageId, facts, recipient: f.recipient, conflicts: mine, skip: () => setSkipped((s) => [...s, f.messageId]), note: (list) => setConflict({ messageId: f.messageId, list }) };
    }
  }
  return null;
}

export function FactSuggest({ conv, s }: { conv: Conversation; s: Suggestion }) {
  const save = useAction(contactFactSave);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(s.facts.map((f) => [f.kind, f.value])));
  const [role, setRole] = useState<'self' | 'recipient'>(s.recipient ? 'recipient' : 'self');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const conflicted = new Set(s.conflicts.map((c) => c.kind));
  const rows = s.facts.filter((f) => !conflicted.has(f.kind as 'phone'));
  const inputs = rows.flatMap((f) => {
    const value = (values[f.kind] ?? f.value).trim();
    return value ? [{ kind: f.kind, value, role: f.kind === 'phone' || f.kind === 'address' ? role : ('self' as const), remove: false }] : [];
  });
  const bad = inputs.map((f) => FactInputSchema.safeParse(f)).find((r) => !r.success);
  const doSave = () => save.mutate(
    { contactId: conv.contactId, facts: inputs, conversationId: conv.conversationId, sourceMessageId: s.messageId },
    { onSuccess: (r) => s.note(r.conflicts) },
  );
  return (
    <div ref={box} style={{ margin: '8px 0 8px 48px', maxWidth: 440 }}>
      <Card>
        {rows.length > 0 && <b>{t.inbox.facts.suggestTitle}</b>}
        {rows.map((f) => (
          <label key={f.kind} className="col gap8 mt8">
            <span className="xs subtle">{t.inbox.facts.kind[f.kind]}</span>
            <input className="input" value={values[f.kind] ?? f.value} onChange={(e) => setValues((v) => ({ ...v, [f.kind]: e.target.value }))} />
          </label>
        ))}
        {rows.some((f) => f.kind === 'phone' || f.kind === 'address') && (
          <div className="row wrap gap16 mt8 sm">
            {(['self', 'recipient'] as const).map((r) => (
              <label key={r} className="row gap8"><input type="radio" name={`role-${s.messageId}`} checked={role === r} onChange={() => setRole(r)} />{t.inbox.facts[rows.some((f) => f.kind === 'phone') ? (r === 'self' ? 'roleSelf' : 'roleRecipient') : (r === 'self' ? 'roleSelfAddress' : 'roleRecipientAddress')]}</label>
            ))}
          </div>
        )}
        {s.conflicts.map((c) => (
          <div key={c.eventId} className="note warn sm mt8">
            {t.inbox.facts.conflict(c.kind, c.displayName)}{' '}
            <button type="button" className="link" onClick={() => go(`contacts/${conv.contactId}`, { with: c.contactId, conflict: c.eventId, kind: c.kind })}>{t.inbox.facts.compare}</button>
          </div>
        ))}
        {bad && !bad.success && <div className="note warn sm mt8">{bad.error.issues[0]?.message}</div>}
        <ActionErrorNote error={save.error} />
        <div className="row gap8 mt8">
          {rows.length > 0 && <Btn pri sm disabled={save.isPending || !inputs.length || !!bad} onClick={doSave}>{save.isPending ? t.inbox.facts.saving : t.inbox.facts.save}</Btn>}
          <Btn sm out onClick={s.skip}>{rows.length ? t.inbox.facts.skip : t.inbox.facts.close}</Btn>
        </div>
      </Card>
    </div>
  );
}
