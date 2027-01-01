// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-24 04:00 PM Johnny Chu - Chu Hoàng Anh] PHASE-003 — S003-6: Contact 360 (màn mới) — một contact_id, dòng thời gian mọi kênh (cake.contact.timeline),
//   danh tính + độ tin + bằng chứng (R-CAKE-UI-6), gợi ý cùng người (cake.contact.suggestions) và Ghép có bằng chứng / Tách lại (cake.contact.merge / unmerge).
// [2026-11-25 12:06 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — R-WEB-11: chữ hiển thị chuyển sang i18n/vi/inbox.ts.
// [2026-11-25 07:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-5 — cột phải có hai tab: Dòng thời gian · Đơn (mockup-don-360); tab ở URL (?tab=orders, R-WEB-2).
import { useEffect, useState } from 'react';
import { contactGet, contactIdentityConfirm, conversationList, contactMerge, contactSuggestions, contactTimeline, contactUnmerge, salesOrderList, orderRequestList, type Identity } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Badge, Btn, Card, ChannelBadge, CHANNEL_LABEL, Face, Ic, Sheet, Tabs, Tag, cx } from '@open-cake/ui-kit';
import { ActionErrorNote, QueryView } from '../app/QueryView.js';
import { when } from '../app/format.js';
import { go, useRoute } from '../app/route.js';
import { SalesJourney } from './orders/SalesJourney.js'; // [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-418
import { ContactFacts } from './ContactFacts.js'; // [2027-01-01 10:42 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309
import { ContactDebt } from './orders/ContactDebt.js'; // [2026-11-26 12:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-2/3
import { needPermission, useCan } from '../app/permissions.js';
import { t } from '../i18n/index.js';

const ME = '7'; // người dùng giả lập (PHASE-004 thay bằng phiên thật)
// [2027-01-01 03:14 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 S020-005 — chỉ còn người xác nhận: máy chủ từ chối ghép theo số / email khi chưa có sự việc identity.conflict của cặp khách (S020-006).
const PROOF = [['human', t.inbox.c360.proof.human]] as const;
const DIR = t.inbox.c360.dir;
const KIND = t.inbox.c360.kind;

function IdentityRow({ x, contactId }: { x: Identity; contactId: string }) {
  const proven = x.confidence === 'proven';
  // [2027-01-01 10:42 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: số / email khách khai ⇒ người kiểm xác nhận.
  const confirm = useAction(contactIdentityConfirm);
  const canConfirm = useCan('cake:contacts-sua');
  const channel = x.channel === 'phone' || x.channel === 'email' ? x.channel : null;
  return (
    <div style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
      <div className="row gap8">
        <ChannelBadge channel={x.channel} /><span className="grow" />
        {proven ? <Badge tone="ok" title={t.inbox.c360.provenTitle}>{t.inbox.c360.proven(x.proof?.kind)}</Badge> : <Badge title={t.inbox.c360.unprovenTitle}>{t.inbox.c360.unproven}</Badge>}
      </div>
      <div className="sm mt8" style={{ fontStyle: proven ? 'normal' : 'italic', wordBreak: 'break-all' }}>{x.externalId}{x.scope !== 'global' && <span className="xs subtle"> · {x.scope}</span>}</div>
      {!proven && channel && <Btn sm ghost disabled={!canConfirm || confirm.isPending} title={canConfirm ? t.inbox.facts.confirmTitle : needPermission('cake:contacts-sua')} onClick={() => confirm.mutate({ contactId, channel, externalId: x.externalId })}>{t.inbox.facts.confirm}</Btn>}
      <ActionErrorNote error={confirm.error} />
    </div>
  );
}

export function Contact360({ contactId }: { contactId: string }) {
  const c = useQueryAction(contactGet, { contactId });
  const tl = useQueryAction(contactTimeline, { contactId, limit: 200 });
  const sug = useQueryAction(contactSuggestions, { contactId });
  // [2027-01-01 10:57 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-303: "Nhắn tin" mở đúng hội thoại mới nhất của khách (1-1 trước nhóm).
  const chats = useQueryAction(conversationList, { contactId, filter: 'all', limit: 20 });
  const chat = chats.data?.find((x) => x.kind !== 'group_thread') ?? chats.data?.[0];
  const canOrders = useCan('cake:don-xem');
  const orders = useQueryAction(orderRequestList, { contactId }, { enabled: canOrders });
  const sales = useQueryAction(salesOrderList, { contactId });
  const { query, setQuery } = useRoute();
  const tab = (['orders', 'debt'] as const).find((x) => x === query.get('tab')) ?? 'timeline';
  const merge = useAction(contactMerge);
  const unmerge = useAction(contactUnmerge);
  const canMerge = useCan('cake:contacts-gop'); // R-WEB-7: ghép / tách là quyền rủi ro cao
  const whyMerge = canMerge ? undefined : needPermission('cake:contacts-gop');
  const [pick, setPick] = useState<{ id: string; name: string } | null>(null);
  const [proof, setProof] = useState<'human' | 'phone' | 'email'>('human');
  // [2027-01-01 10:42 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: đi từ thẻ "số này đang thuộc khách khác" ⇒ mở sẵn phiếu ghép, thêm bằng chứng trùng số / email (máy chủ kiểm lại sự việc).
  const other = query.get('with'), conflictId = query.get('conflict');
  const conflictKind = query.get('kind') === 'email' ? ('email' as const) : ('phone' as const);
  const fromConflict = other && conflictId ? { id: other, eventId: conflictId } : null;
  const otherContact = useQueryAction(contactGet, { contactId: fromConflict?.id ?? contactId }, { enabled: !!fromConflict });
  const otherName = fromConflict ? otherContact.data?.contact.displayName : undefined;
  useEffect(() => { if (fromConflict && otherName) { setPick({ id: fromConflict.id, name: otherName }); setProof(conflictKind); } }, [fromConflict?.id, otherName]); // eslint-disable-line react-hooks/exhaustive-deps
  const closePick = () => { setPick(null); setProof('human'); if (fromConflict) setQuery({ with: null, conflict: null, kind: null }); };
  const [merged, setMerged] = useState<{ id: string; name: string; until: string } | null>(null);
  const doMerge = () => pick && merge.mutate(
    { contactId: pick.id, intoContactId: contactId, proof: proof === 'human' || !fromConflict ? { kind: 'human', userId: ME } : { kind: proof, eventId: fromConflict.eventId } },
    { onSuccess: (r) => { setMerged({ ...pick, until: r.unmergeUntil }); closePick(); } },
  );
  return (
    <div className="page">
      <QueryView q={c}>
        {(d) => (
          <>
            <div className="row gap16 mb24">
              <Btn ghost icon title={t.inbox.c360.back} onClick={() => go('contacts')}><Ic.back /></Btn>
              <Face name={d.contact.displayName} size={72} />
              <div className="grow">
                <h1 className="h1">{d.contact.displayName}</h1>
                <div className="row wrap gap8 mt8">
                  {d.contact.status === 'merged' && <Badge tone="warn">{t.inbox.c360.mergedAway}</Badge>}
                  {d.state.tags.map((x) => <Tag key={x} name={x} size="md" />)}
                  {Object.entries(d.state.channels).map(([ch, n]) => <span key={ch} className="row gap8"><ChannelBadge channel={ch} /><span className="xs subtle">{t.inbox.c360.times(n)}</span></span>)}
                </div>
              </div>
              <Btn pri disabled={!chat} title={chats.isLoading || chat ? undefined : t.inbox.c360.noConversation} onClick={() => chat && go('inbox', { conv: chat.conversationId })}><Ic.chat />{t.inbox.c360.message}</Btn>
            </div>
            {merged && (
              <div className="note ok mb16 row gap8" role="status">
                {t.inbox.c360.mergedPre} <b>{merged.name}</b> {t.inbox.c360.mergedPost(when(merged.until))}
                <span className="grow" />
                <Btn sm out disabled={!canMerge || unmerge.isPending} title={whyMerge} onClick={() => unmerge.mutate({ contactId: merged.id }, { onSuccess: () => setMerged(null) })}>{t.inbox.c360.unmerge}</Btn>
              </div>
            )}
            <ActionErrorNote error={unmerge.error} />
            <div className="grid" style={{ gridTemplateColumns: '380px 1fr', gap: 24, alignItems: 'start' }}>
              <div className="col gap16">
                <Card><h3 className="h3 mb16">{t.inbox.c360.identities(d.identities.length)}</h3>{d.identities.map((x) => <IdentityRow key={x.identityId} x={x} contactId={contactId} />)}</Card>
                <ContactFacts contactId={contactId} name={d.contact.displayName} />
                <Card>
                  <h3 className="h3">{t.inbox.c360.maybeSame}</h3>
                  <div className="muted sm mt8">{t.inbox.c360.maybeSameNote}</div>
                  <QueryView q={sug} empty={{ title: t.inbox.c360.noSuggest, desc: t.inbox.c360.noSuggestDesc }}>
                    {(xs) => <>{xs.map((s) => (
                      <div key={s.contactId} className="row gap8 mt16">
                        <Face name={s.displayName} size={40} />
                        <div className="grow"><b>{s.displayName}</b><div className="xs subtle">{CHANNEL_LABEL[s.identity.channel]} · {s.identity.externalId}</div></div>
                        <Btn sm out disabled={!canMerge} title={whyMerge} onClick={() => setPick({ id: s.contactId, name: s.displayName })}>{t.inbox.c360.mergeDots}</Btn>
                      </div>
                    ))}</>}
                  </QueryView>
                </Card>
                <Card><h3 className="h3">{t.inbox.c360.links}</h3><div className="muted sm mt8">{d.links.length ? d.links.map((l) => `${l.app}: ${l.refCode}`).join(' · ') : t.inbox.c360.noLinks}</div></Card>
              </div>
              <Card>
                <div className="mb16"><Tabs value={tab} onChange={(id) => setQuery({ tab: id === 'orders' || id === 'debt' ? id : null })} items={[{ id: 'timeline', label: t.orders.c360.tabTimeline }, { id: 'orders', label: t.orders.c360.tabOrders((orders.data?.length ?? 0) + (sales.data?.length ?? 0)) }, ...(canOrders ? [{ id: 'debt', label: t.orders.debt.tab }] : [])]} /></div>
                {tab === 'orders' ? <SalesJourney contactId={contactId} legacy={orders.data ?? []} /> : tab === 'debt' ? <ContactDebt contactId={contactId} /> : <QueryView q={tl} empty={{ title: t.inbox.c360.noTouch }}>
                  {(items) => <>{items.map((x) => (
                    <div key={x.touchId} className={cx('row gap16')} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)', alignItems: 'flex-start', opacity: x.isReversal ? 0.7 : 1 }}>
                      <span className="muted sm" style={{ width: 96, flex: 'none' }}>{when(x.at)}</span>
                      <span style={{ width: 150, flex: 'none' }}>{x.channel ? <ChannelBadge channel={x.channel} /> : <Badge>{KIND[x.kind] ?? x.kind}</Badge>}</span>
                      <span className="subtle sm" style={{ width: 48, flex: 'none' }}>{DIR[x.direction]}</span>
                      <span className="grow">{x.summary}{x.docRef && <> <Badge tone="out">{x.docRef}</Badge></>}</span>
                    </div>
                  ))}</>}
                </QueryView>}
              </Card>
            </div>
            <Sheet open={!!pick} onClose={closePick} icon={Ic.users} title={t.inbox.c360.mergeTitle(pick?.name ?? '', d.contact.displayName)}
              sub={t.inbox.c360.mergeSub}
              footer={<><Btn onClick={closePick}>{t.inbox.c360.cancel}</Btn><Btn pri disabled={merge.isPending} onClick={doMerge}>{t.inbox.c360.merge}</Btn></>}>
              <div className="h3">{t.inbox.c360.proofHead}</div>
              <div className="col gap8 mt8">{(fromConflict ? [[conflictKind, t.inbox.c360.proof[conflictKind]] as const, ...PROOF] : PROOF).map(([k, label]) => (
                <label key={k} className="row gap8" style={{ cursor: 'pointer' }}><input type="radio" name="proof" checked={proof === k} onChange={() => setProof(k)} />{label}</label>
              ))}</div>
              <div className="note sm mt16">{t.inbox.c360.noNameMerge}</div>
              <ActionErrorNote error={merge.error} />
            </Sheet>
          </>
        )}
      </QueryView>
    </div>
  );
}
