// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:42 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: mục "Thông tin đã lưu" của Contact 360 — giá trị đang hiệu lực, lịch sử, nhảy về tin nguồn, thêm / bỏ.
import { useState } from 'react';
import { FACT_KINDS, FactInputSchema, contactFactSave, contactFacts, type FactInput, type FactKind, type FactRow } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Btn, Card, Ic, Sheet } from '@open-cake/ui-kit';
import { ActionErrorNote, QueryView } from '../app/QueryView.js';
import { when } from '../app/format.js';
import { go } from '../app/route.js';
import { needPermission, useCan } from '../app/permissions.js';
import { t } from '../i18n/index.js';

const shown = (r: FactRow) => {
  if (r.key !== 'cake.contact.recipient') return String(r.value);
  const v = r.value as { phone?: string; address?: string };
  return t.inbox.facts.phoneValue(v.phone, v.address);
};
/** Dòng đang hiệu lực ⇒ các mục "bỏ" tương ứng gửi lên máy chủ. */
const removal = (r: FactRow): FactInput[] => {
  if (r.key === 'cake.contact.recipient') return Object.entries(r.value as Record<string, string>).map(([kind, value]) => ({ kind: kind as 'phone' | 'address', value, role: 'recipient', remove: true }));
  const kind = (r.key === 'cake.contact.real_name' ? 'name' : r.key.replace('cake.contact.', '')) as FactKind;
  return [{ kind, value: String(r.value), role: 'self', remove: true }];
};

export function ContactFacts({ contactId, name }: { contactId: string; name: string }) {
  const q = useQueryAction(contactFacts, { contactId });
  const save = useAction(contactFactSave);
  const can = useCan('cake:contacts-sua');
  const why = can ? undefined : needPermission('cake:contacts-sua');
  const [history, setHistory] = useState(false);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<FactKind>('address');
  const [value, setValue] = useState('');
  const [recipient, setRecipient] = useState(false);
  const canRecipient = kind === 'phone' || kind === 'address';
  const input = { kind, value: value.trim(), role: canRecipient && recipient ? ('recipient' as const) : ('self' as const), remove: false };
  const check = FactInputSchema.safeParse(input);
  const add = () => save.mutate({ contactId, facts: [input] }, { onSuccess: (r) => { if (!r.conflicts.length) { setAdding(false); setValue(''); } } });
  const row = (r: FactRow) => {
    const from = r.sourceRef?.startsWith('message:') ? r.sourceRef.split(':')[1] : undefined;
    return (
      <div key={r.factId} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', opacity: r.validTo ? 0.6 : 1 }}>
        <div className="row gap8">
          <div className="grow"><span className="xs subtle">{t.inbox.facts.key[r.key] ?? r.key}</span><div className="sm" style={{ wordBreak: 'break-word' }}>{shown(r)}</div></div>
          {!r.validTo && <Btn sm ghost disabled={!can || save.isPending} title={why} onClick={() => save.mutate({ contactId, facts: removal(r) })}>{t.inbox.facts.remove}</Btn>}
        </div>
        <div className="xs subtle">
          {from ? t.inbox.facts.fromMessage(when(r.validFrom)) : t.inbox.facts.typed(when(r.validFrom))}
          {r.validTo && ` · ${t.inbox.facts.closedAt(when(r.validTo))}`}
          {from && <> · <button type="button" className="link" onClick={() => go('inbox', { conv: from })}>{t.inbox.facts.jump}</button></>}
        </div>
      </div>
    );
  };
  return (
    <Card>
      <h3 className="h3 mb16">{t.inbox.facts.cardTitle}</h3>
      <QueryView q={q}>
        {(rows) => {
          const live = rows.filter((r) => !r.validTo);
          const old = rows.filter((r) => r.validTo);
          return (
            <>
              {live.length ? live.map(row) : <div className="muted sm">{t.inbox.facts.empty}</div>}
              {old.length > 0 && <button type="button" className="link mt8" onClick={() => setHistory(!history)}>{t.inbox.facts.history(old.length)}</button>}
              {history && old.map(row)}
            </>
          );
        }}
      </QueryView>
      <Btn sm out className="mt16" disabled={!can} title={why} onClick={() => { save.reset(); setAdding(true); }}>{t.inbox.facts.add}</Btn>
      {!adding && <ActionErrorNote error={save.error} />}
      <Sheet open={adding} onClose={() => setAdding(false)} icon={Ic.user} title={t.inbox.facts.addTitle(name)} sub={t.inbox.facts.addSub}
        footer={<><Btn onClick={() => setAdding(false)}>{t.inbox.c360.cancel}</Btn><Btn pri disabled={save.isPending || !check.success} onClick={add}>{t.inbox.facts.save}</Btn></>}>
        <label className="col gap8"><span className="xs subtle">{t.inbox.facts.field}</span>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as FactKind)}>{FACT_KINDS.map((k) => <option key={k} value={k}>{t.inbox.facts.kind[k]}</option>)}</select></label>
        <label className="col gap8 mt8"><span className="xs subtle">{t.inbox.facts.value}</span>
          <input className="input" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        {canRecipient && <label className="row gap8 mt8 sm"><input type="checkbox" checked={recipient} onChange={(e) => setRecipient(e.target.checked)} />{t.inbox.facts.forRecipient}</label>}
        {value.trim() && !check.success && <div className="note warn sm mt8">{check.error.issues[0]?.message}</div>}
        {save.data?.conflicts.map((c) => <div key={c.eventId} className="note warn sm mt8">{t.inbox.facts.conflict(c.kind, c.displayName)}{' '}
          <button type="button" className="link" onClick={() => { setAdding(false); go(`contacts/${contactId}`, { with: c.contactId, conflict: c.eventId, kind: c.kind }); }}>{t.inbox.facts.compare}</button></div>)}
        <ActionErrorNote error={save.error} />
      </Sheet>
    </Card>
  );
}
