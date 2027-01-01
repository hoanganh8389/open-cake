// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: giả lập thông tin khách, cùng luật với care-kernel/facts.ts (đổi = đóng + thêm; số của
//   người khác ⇒ trả conflicts, không ghi; số người nhận hộ không thành danh tính; sổ không chứa giá trị).
import { FACT_KEY, RECIPIENT_KEY, normalizeEmail, normalizePhone, type FactInput, type FactRow } from '@open-cake/contracts';
import { ApiError } from '../client.js';
import { iso, type Store } from './store.js';

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod ở adapter

const contact = (s: Store, id: string) => {
  const c = s.contacts.find((x) => x.contactId === id);
  if (!c) throw new ApiError({ code: 'NOT_FOUND', message: 'Không tìm thấy khách.' });
  return c;
};
const familyOf = (s: Store, id: string) => [id, ...s.contacts.filter((c) => c.mergedInto === id).map((c) => c.contactId)];

export const factHandlers: Record<string, (s: Store, input: Any) => unknown> = {
  'cake.contact.facts': (s, i) => {
    contact(s, i.contactId);
    const ids = familyOf(s, i.contactId);
    return (s.facts ?? []).filter((f) => ids.includes(f.contactId)).reverse();
  },
  'cake.contact.fact-save': (s, i) => {
    if (contact(s, i.contactId).status !== 'active') throw new ApiError({ code: 'CONFLICT', message: 'Khách này đã ghép hoặc lưu trữ — mở khách hiện hành rồi lưu.' });
    const at = iso(s.now());
    const facts: FactRow[] = (s.facts ??= []);
    const meta = (s.meta[i.contactId] ??= {});
    const sourceRef = i.sourceMessageId ? `message:${i.conversationId}:${i.sourceMessageId}` : null;
    const saved: string[] = [], conflicts: Any[] = [];
    const liveOf = (key: string) => facts.find((f) => f.contactId === i.contactId && f.key === key && !f.validTo);
    const touch = (key: string, kind: 'identity' | 'note') => {
      saved.push(key);
      (s.timeline[i.contactId] ??= []).push({ touchId: String(++s.seq), contactId: i.contactId, kind, channel: null, channelAccountId: null, conversationId: null, direction: 'none', summary: 'Lưu thông tin khách', docRef: null, isReversal: false, at });
    };
    const setFact = (key: string, value: unknown, kind: 'identity' | 'note') => {
      const cur = liveOf(key);
      if (JSON.stringify(cur?.value ?? null) === JSON.stringify(value)) return;
      if (cur) cur.validTo = at;
      if (value === null) delete meta[key];
      else {
        facts.push({ factId: String(++s.seq), contactId: i.contactId, key, value, source: 'user:7', sourceRef, validFrom: at, validTo: null });
        meta[key] = value as string;
      }
      touch(key, kind);
    };
    const items = (i.facts as FactInput[]).map((f) => ({ ...f, value: (f.kind === 'phone' ? normalizePhone(f.value) : f.kind === 'email' ? normalizeEmail(f.value) : f.value.trim()) ?? f.value }));
    const rec = items.filter((f) => f.role === 'recipient');
    if (rec.length) {
      const next = { ...((liveOf(RECIPIENT_KEY)?.value ?? {}) as Record<string, string>) };
      for (const f of rec) { if (f.remove) delete next[f.kind]; else next[f.kind] = f.value; }
      setFact(RECIPIENT_KEY, Object.keys(next).length ? next : null, 'note');
    }
    for (const f of items.filter((x) => x.role === 'self')) {
      if (f.kind !== 'phone' && f.kind !== 'email') {
        if (f.remove && liveOf(FACT_KEY[f.kind])?.value !== f.value) continue;
        setFact(FACT_KEY[f.kind], f.remove ? null : f.value, f.kind === 'name' ? 'identity' : 'note');
        continue;
      }
      const found = s.identities.find((x) => x.channel === f.kind && x.externalId === f.value && !x.validTo);
      const mine = found && familyOf(s, i.contactId).includes(found.contactId);
      if (f.remove) { if (mine && found.confidence !== 'proven') { found.validTo = at; touch(f.kind, 'identity'); } continue; }
      if (found && !mine) { conflicts.push({ kind: f.kind, contactId: found.contactId, displayName: contact(s, found.contactId).displayName, eventId: `conflict-${[i.contactId, found.contactId].sort().join('-')}` }); continue; }
      if (mine) continue;
      s.identities.push({ identityId: String(++s.seq), contactId: i.contactId, channel: f.kind, scope: 'global', externalId: f.value, displayName: null, confidence: 'asserted', proof: null, validFrom: at, validTo: null });
      touch(f.kind, 'identity');
    }
    return { saved: [...new Set(saved)], conflicts };
  },
  'cake.contact.identity-confirm': (s, i) => {
    const value = i.channel === 'phone' ? normalizePhone(i.externalId) : normalizeEmail(i.externalId);
    const idn = s.identities.find((x) => x.channel === i.channel && x.externalId === value && !x.validTo && familyOf(s, i.contactId).includes(x.contactId));
    if (!idn) throw new ApiError({ code: 'NOT_FOUND', message: 'Khách này không có số / email đó.' });
    if (idn.confidence !== 'proven') Object.assign(idn, { confidence: 'proven', proof: { kind: 'human', userId: '7' } });
    return { ok: true };
  },
};
