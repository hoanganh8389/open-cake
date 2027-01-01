// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2026-11-24 04:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 — S005-4: ghép / tách người (R-CAKE-ID-2, R-CAKE-SPINE-2, ECP-06).
//   Ghép: bằng chứng bắt buộc (không có loại "name" — schema chặn), đóng danh tính cũ + mở dòng mới trỏ khách đích, chuyển hội thoại, contact nguồn
//   status=merged + merged_into, một dòng sổ kind=merge. Dòng sổ cũ KHÔNG sửa — báo cáo giải merged_into. Tách trong hạn = dòng đảo của dòng ghép.
// [2026-11-24 08:20 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 — bất đồng bộ theo cổng CareRepo mới; thuật toán giữ nguyên.
import { MergeProofSchema, ProofSchema, type MergeProof, type Proof } from '@open-cake/contracts';
import { KernelError } from './errors.js';
import { effectiveRows, refreshState } from './state.js';
import { lockPeople } from './locks.js';
import { assertSource } from './source.js';
import type { KernelDeps } from './types.js';

export const UNMERGE_WINDOW_DAYS = 30;

// [2027-01-01 02:45 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-005: sự việc "hai khách trùng một danh tính" do hệ thống ghi (S020-006) — bằng chứng duy nhất cho phone / email / tax_code.
export const IDENTITY_CONFLICT = 'identity.conflict';
const VERIFIABLE = ['phone', 'email', 'tax_code'];

/** Bằng chứng do máy chủ suy ra: "người xác nhận" lấy từ phiên; loại khác phải có sự việc trùng của ĐÚNG cặp khách, đúng loại, nguồn system:. */
async function verifiedProof({ repo }: KernelDeps, claimed: MergeProof, pair: string[], actor: string): Promise<Proof> {
  const note = claimed.note ? { note: claimed.note } : {};
  if (claimed.kind === 'human') return ProofSchema.parse({ kind: 'human', userId: actor.slice('user:'.length), ...note });
  const ev = VERIFIABLE.includes(claimed.kind) && claimed.eventId ? await repo.getEvent(claimed.eventId) : undefined;
  const seen = ev?.payload as { contactIds?: string[]; kind?: string } | undefined;
  if (!ev || ev.type !== IDENTITY_CONFLICT || !ev.source.startsWith('system:') || seen?.kind !== claimed.kind || !pair.every((id) => seen.contactIds?.includes(id))) {
    throw KernelError.of('CAKE_MERGE_PROOF_UNVERIFIED');
  }
  return ProofSchema.parse({ kind: claimed.kind, eventId: ev.eventId, ...note });
}

export async function mergeContacts(deps: KernelDeps, input: { from: string; into: string; proof: MergeProof; actor: string }) {
  // [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: chỉ người được ghép.
  assertSource(input.actor, 'merge');
  const claimed = MergeProofSchema.parse(input.proof);
  const { repo, now, newId } = deps;
  if (input.from === input.into) throw KernelError.of('CAKE_MERGE_SELF');
  return repo.tx(async () => {
    // [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-002: đổi người ⇒ cổng riêng: chờ mọi lệnh ghi đang chạy, không lệnh nào chen vào giữa.
    await lockPeople(repo, 'exclusive');
    const from = await repo.getContact(input.from), into = await repo.getContact(input.into);
    if (!from || !into) throw new KernelError('NOT_FOUND', 'Không tìm thấy khách.');
    if (from.status !== 'active' || into.status !== 'active') throw new KernelError('CONFLICT', 'Chỉ ghép hai khách đang hoạt động.');
    const proof = await verifiedProof(deps, claimed, [from.contactId, into.contactId], input.actor);
    const at = now();
    const event = { eventId: newId('event'), source: input.actor, docKey: `merge|${input.from}|${input.into}|${at}`, version: 1, type: 'contact.merged', payload: { ...input, proof }, receivedAt: at, actor: input.actor };
    await repo.insertEvent(event);
    const moved: string[] = [];
    for (const idn of await repo.identitiesOf(from.contactId)) {
      await repo.closeIdentity(idn.identityId, at);
      // [2027-01-01 02:45 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-005: giữ bằng chứng GỐC của danh tính; lần ghép được ghi ở dòng sổ merge và sự việc.
      const copy = { ...idn, identityId: newId('identity'), contactId: into.contactId, validFrom: at, validTo: null };
      await repo.insertIdentity(copy);
      moved.push(copy.identityId);
    }
    const convs: string[] = [];
    for (const c of await repo.conversationsOf(from.contactId)) { await repo.upsertConversation({ ...c, contactId: into.contactId }); convs.push(c.conversationId); }
    await repo.updateContact(from.contactId, { status: 'merged', mergedInto: into.contactId });
    const row = await repo.appendLedger({
      eventId: event.eventId, contactId: into.contactId, conversationId: null, channelAccountId: null, channel: null, kind: 'merge', direction: 'none',
      qty: 1, isReversal: false, reversesId: null, dims: { from: from.contactId, proof: proof.kind, proofEvent: proof.eventId ?? null, movedIdentities: moved, movedConversations: convs, by: input.actor }, at,
    });
    await refreshState(repo, into.contactId);
    const until = new Date(Date.parse(at) + UNMERGE_WINDOW_DAYS * 86400_000).toISOString();
    return { mergeTouchId: row.touchId, unmergeUntil: until };
  });
}

export async function unmergeContact(deps: KernelDeps, input: { contactId: string; actor: string }) {
  const { repo, now } = deps;
  // [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: chỉ người được tách.
  assertSource(input.actor, 'merge');
  return repo.tx(async () => {
    // [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-002: tách cũng đổi người ⇒ cổng riêng.
    await lockPeople(repo, 'exclusive');
    const c = await repo.getContact(input.contactId);
    if (!c || c.status !== 'merged' || !c.mergedInto) throw new KernelError('NOT_FOUND', 'Khách này chưa bị ghép.');
    const into = c.mergedInto;
    const mergeRow = effectiveRows(await repo.ledgerByContact(into)).filter((r) => r.kind === 'merge' && r.dims.from === c.contactId).pop();
    if (!mergeRow) throw new KernelError('CONFLICT', 'Không tìm thấy dòng ghép còn hiệu lực.');
    const at = now();
    if (Date.parse(at) > Date.parse(mergeRow.at) + UNMERGE_WINDOW_DAYS * 86400_000) throw KernelError.of('CAKE_UNMERGE_EXPIRED');
    for (const id of mergeRow.dims.movedIdentities as string[]) await repo.deleteIdentityRow(id); // dòng do chính lần ghép tạo
    for (const idn of (await repo.identitiesOf(c.contactId, true)).filter((i) => i.validTo === mergeRow.at)) await repo.reopenIdentity(idn.identityId);
    for (const convId of mergeRow.dims.movedConversations as string[]) {
      const conv = (await repo.conversationsOf(into)).find((x) => x.conversationId === convId);
      if (conv) await repo.upsertConversation({ ...conv, contactId: c.contactId });
    }
    await repo.updateContact(c.contactId, { status: 'active', mergedInto: null });
    await repo.appendLedger({ ...mergeRow, qty: -1, isReversal: true, reversesId: mergeRow.touchId, at, dims: { ...mergeRow.dims, reason: 'unmerge', by: input.actor } });
    await refreshState(repo, into);
    await refreshState(repo, c.contactId);
    return { ok: true as const };
  });
}
