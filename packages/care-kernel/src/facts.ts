// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: lưu thông tin khách và xác nhận số / email. Số, email CỦA KHÁCH ⇒ danh tính "khách khai";
//   còn lại ⇒ contact_facts (đóng dòng cũ, thêm dòng mới) + ảnh chụp entity_meta. Sổ và sự việc chỉ ghi LOẠI thông tin và mã tin nguồn, không bao giờ giá trị (R-CAKE-PII-1).
//   Số đã thuộc khách khác ⇒ không ghi số đó, ghi sự việc identity.conflict của cặp khách (bằng chứng duy nhất để ghép theo số) và trả về cho người xem.
import { FACT_KEY, RECIPIENT_KEY, normalizeEmail, normalizePhone, type FactInput } from '@open-cake/contracts';
import { KernelError } from './errors.js';
import { lockContacts, lockPeople } from './locks.js';
import { IDENTITY_CONFLICT } from './merge.js';
import { assertSource } from './source.js';
import type { CareRepo, FactRecord, KernelDeps } from './types.js';

export type FactsResult = { saved: string[]; conflicts: { kind: 'phone' | 'email'; contactId: string; displayName: string; eventId: string }[] };

/** Khách và mọi khách đã ghép vào khách đó (mọi cấp, chặn vòng). */
export async function familyOf(repo: CareRepo, contactId: string): Promise<string[]> {
  const seen = new Set([contactId]);
  for (const id of seen) for (const from of await repo.mergedFrom(id)) seen.add(from);
  return [...seen];
}

const valueOf = (f: FactInput) => {
  if (f.kind !== 'phone' && f.kind !== 'email') return f.value.trim();
  const v = f.kind === 'phone' ? normalizePhone(f.value) : normalizeEmail(f.value);
  if (!v) throw f.kind === 'phone' ? KernelError.of('CAKE_PHONE_INVALID') : new KernelError('VALIDATION_ERROR', 'Email không đúng dạng.');
  return v;
};

async function activeContact(repo: CareRepo, contactId: string) {
  const c = await repo.getContact(contactId);
  if (!c) throw new KernelError('NOT_FOUND', 'Không tìm thấy khách.');
  if (c.status !== 'active') throw new KernelError('CONFLICT', 'Khách này đã ghép hoặc lưu trữ — mở khách hiện hành rồi lưu.');
  return c;
}

export async function recordFacts(deps: KernelDeps, input: { contactId: string; facts: FactInput[]; sourceRef: string | null; actor: string }): Promise<FactsResult> {
  assertSource(input.actor, 'facts');
  const { repo, now, newId } = deps;
  const items = input.facts.map((f) => ({ ...f, value: valueOf(f), identity: (f.kind === 'phone' || f.kind === 'email') && f.role === 'self' }));
  return repo.tx(async (): Promise<FactsResult> => {
    await lockPeople(repo);
    for (const key of items.filter((f) => f.identity).map((f) => `identity|${f.kind}|global|${f.value}`).sort()) await repo.lock(key);
    await lockContacts(repo, [input.contactId]);
    await activeContact(repo, input.contactId);

    const at = now();
    const eventId = newId('event');
    const changed: { key: string; kind: 'identity' | 'note'; removed: boolean }[] = [];
    const writes: (() => Promise<void>)[] = []; // sự việc phải có trước dòng thuộc tính (khoá ngoại)
    const conflicts: FactsResult['conflicts'] = [];
    const live = (await repo.factsOf([input.contactId])).filter((f) => f.validTo === null);
    const family = await familyOf(repo, input.contactId);

    const setFact = (key: string, value: unknown, kind: 'identity' | 'note') => {
      const cur: FactRecord | undefined = live.find((f) => f.key === key);
      if (JSON.stringify(cur?.value ?? null) === JSON.stringify(value)) return;
      changed.push({ key, kind, removed: value === null });
      writes.push(async () => {
        if (cur) await repo.closeFact(cur.factId, at);
        if (value !== null) await repo.insertFact({ contactId: input.contactId, key, value, confidence: 'asserted', source: input.actor, sourceRef: input.sourceRef, eventId, validFrom: at });
        await repo.setMeta(input.contactId, key, value);
      });
    };

    // Người nhận hộ là MỘT thuộc tính: gộp số và địa chỉ của cùng lần lưu vào giá trị đang có.
    const rec = items.filter((f) => f.role === 'recipient');
    if (rec.length) {
      const next = { ...((live.find((f) => f.key === RECIPIENT_KEY)?.value ?? {}) as Record<string, string>) };
      for (const f of rec) { if (f.remove) delete next[f.kind]; else next[f.kind] = f.value; }
      setFact(RECIPIENT_KEY, Object.keys(next).length ? next : null, 'note');
    }

    for (const f of items.filter((x) => x.role === 'self')) {
      if (f.kind !== 'phone' && f.kind !== 'email') {
        // bỏ: chỉ khi giá trị đang hiệu lực đúng là giá trị được nêu
        if (f.remove && live.find((x) => x.key === FACT_KEY[f.kind as keyof typeof FACT_KEY])?.value !== f.value) continue;
        setFact(FACT_KEY[f.kind], f.remove ? null : f.value, f.kind === 'name' ? 'identity' : 'note');
        continue;
      }
      const kind = f.kind;
      const found = await repo.findIdentity(kind, 'global', f.value);
      const mine = found && family.includes(found.contactId);
      if (f.remove) {
        // chỉ bỏ số / email khách khai; đã xác minh thì giữ (bằng chứng của kênh / người xác nhận)
        if (mine && found.confidence !== 'proven') { changed.push({ key: kind, kind: 'identity', removed: true }); writes.push(() => repo.closeIdentity(found.identityId, at)); }
        continue;
      }
      if (found && !mine) {
        const pair = [input.contactId, found.contactId].sort();
        const docKey = `conflict|${kind}|${pair.join('|')}`;
        let ev = await repo.findEvent('system:identity', docKey);
        if (!ev) {
          ev = { eventId: newId('event'), source: 'system:identity', docKey, version: 1, type: IDENTITY_CONFLICT, payload: { contactIds: pair, kind }, receivedAt: at, actor: input.actor };
          await repo.insertEvent(ev);
        }
        conflicts.push({ kind, contactId: found.contactId, displayName: (await repo.getContact(found.contactId))?.displayName ?? '', eventId: ev.eventId });
        continue;
      }
      if (mine) continue;
      changed.push({ key: kind, kind: 'identity', removed: false });
      writes.push(() => repo.insertIdentity({ identityId: newId('identity'), contactId: input.contactId, channel: kind, scope: 'global', externalId: f.value, displayName: null, confidence: 'asserted', proof: null, validFrom: at, validTo: null }));
    }

    if (changed.length) {
      await repo.insertEvent({ eventId, source: input.actor, docKey: `facts|${input.contactId}|${eventId}`, version: 1, type: 'contact.facts', payload: { contactId: input.contactId, keys: changed.map((c) => c.key), sourceRef: input.sourceRef }, receivedAt: at, actor: input.actor });
      for (const w of writes) await w();
      for (const c of changed) {
        await repo.appendLedger({ eventId, contactId: input.contactId, conversationId: null, channelAccountId: null, channel: null, kind: c.kind, direction: 'none', qty: 1, isReversal: false, reversesId: null,
          dims: { fact: c.key, ...(c.removed ? { removed: true } : {}), ...(input.sourceRef ? { sourceRef: input.sourceRef } : {}), by: input.actor }, at });
      }
    }
    return { saved: [...new Set(changed.map((c) => c.key))], conflicts };
  });
}

/** "Khách khai" ⇒ "đã xác minh" do một người xác nhận. Đã xác minh rồi thì không làm gì. */
export async function confirmIdentity(deps: KernelDeps, input: { contactId: string; channel: 'phone' | 'email'; externalId: string; actor: string }): Promise<{ ok: true }> {
  assertSource(input.actor, 'confirm');
  const { repo, now, newId } = deps;
  const value = input.channel === 'phone' ? normalizePhone(input.externalId) : normalizeEmail(input.externalId);
  if (!value) throw KernelError.of('CAKE_PHONE_INVALID');
  return repo.tx(async () => {
    await lockPeople(repo);
    await repo.lock(`identity|${input.channel}|global|${value}`);
    await lockContacts(repo, [input.contactId]);
    await activeContact(repo, input.contactId);
    const found = await repo.findIdentity(input.channel, 'global', value);
    if (!found || !(await familyOf(repo, input.contactId)).includes(found.contactId)) throw new KernelError('NOT_FOUND', 'Khách này không có số / email đó.');
    if (found.confidence === 'proven') return { ok: true as const };
    const at = now();
    const eventId = newId('event');
    await repo.insertEvent({ eventId, source: input.actor, docKey: `confirm|${input.contactId}|${eventId}`, version: 1, type: 'identity.confirmed', payload: { contactId: input.contactId, channel: input.channel }, receivedAt: at, actor: input.actor });
    await repo.proveIdentity(found.identityId, { kind: 'human', userId: input.actor.slice('user:'.length), eventId });
    await repo.appendLedger({ eventId, contactId: input.contactId, conversationId: null, channelAccountId: null, channel: null, kind: 'identity', direction: 'none', qty: 1, isReversal: false, reversesId: null,
      dims: { confirmed: input.channel, by: input.actor }, at });
    return { ok: true as const };
  });
}
