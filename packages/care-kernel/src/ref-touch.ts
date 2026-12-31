// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: MỘT cửa cho dòng tham chiếu (đơn, ghi chú, việc) lên trục contact_id. Cùng luật khoá và phiên bản
//   với submitTouchIn: (source, doc_key) + version chỉ tăng; bản mới đảo dòng cũ. Sổ chỉ giữ mã tham chiếu và động từ, không giữ tên, số, địa chỉ.
import { KernelError } from './errors.js';
import { lockContacts, lockPeople } from './locks.js';
import { assertSource } from './source.js';
import { effectiveRows, refreshState } from './state.js';
import type { ContactRow, KernelDeps } from './types.js';

export type RefTouchInput = {
  contactId: string; kind: 'document' | 'note' | 'task';
  /** không gian khoá tự nhiên: PHẢI ổn định giữa các phiên bản của cùng một tham chiếu (vd system:don-hang, app:kiot). */
  source: string; docKey: string; version: number;
  /** <module>.<loại>:<mã> */
  ref: string; verb: string; conversationId?: string | null;
  /** người / quy trình thực hiện bước này, khi khác source. */
  actor?: string; at?: string;
};
export type RefTouchResult = { status: 'accepted' | 'unchanged'; touchId: number | null; contactId: string | null };

const REF_RE = /^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_.-]*:[A-Za-z0-9_.@-]{1,80}$/;
const VERB_RE = /^[a-z][a-z0-9_.-]{0,39}$/;

function check(i: RefTouchInput): void {
  for (const who of [i.source, ...(i.actor ? [i.actor] : [])]) {
    // app bạn: chỉ ghi chứng từ, tham chiếu mang tiền tố của chính nó
    if (assertSource(who, 'ref') === 'app' && (i.kind !== 'document' || !i.ref.startsWith(`${who.slice('app:'.length)}.`))) throw KernelError.of('CAKE_SOURCE_NOT_ALLOWED');
  }
  if (!REF_RE.test(i.ref) || !VERB_RE.test(i.verb) || !i.docKey || i.docKey.length > 200 || !Number.isInteger(i.version) || i.version < 1) {
    throw new KernelError('VALIDATION_ERROR', 'Dòng tham chiếu sai khuôn (ref, verb, docKey hoặc version).');
  }
}

/** Khách còn hiệu lực ở cuối chuỗi ghép (A → B → C). */
async function survivor({ repo }: KernelDeps, contactId: string): Promise<ContactRow> {
  const seen = new Set<string>();
  let c = await repo.getContact(contactId);
  while (c?.status === 'merged' && c.mergedInto && !seen.has(c.contactId)) { seen.add(c.contactId); c = await repo.getContact(c.mergedInto); }
  if (!c) throw new KernelError('NOT_FOUND', 'Không tìm thấy khách.');
  return c;
}

export async function recordRefTouch(deps: KernelDeps, input: RefTouchInput): Promise<RefTouchResult> {
  check(input);
  const { repo, now, newId } = deps;
  return repo.tx(async (): Promise<RefTouchResult> => {
    await lockPeople(repo);
    await repo.lock(`doc|${input.docKey}`);
    const prev = await repo.findEvent(input.source, input.docKey);
    const old = prev ? effectiveRows(await repo.ledgerByEvent(prev.eventId)) : [];
    if (prev && input.version === prev.version) return { status: 'unchanged', touchId: old[0]?.touchId ?? null, contactId: old[0]?.contactId ?? null };
    if (prev && input.version < prev.version) throw KernelError.of('CAKE_TOUCH_VERSION_STALE');

    const { contactId } = await survivor(deps, input.contactId);
    const conv = input.conversationId ? await repo.getConversation(input.conversationId) : undefined;
    if (input.conversationId && !conv) throw new KernelError('NOT_FOUND', 'Không tìm thấy hội thoại.');
    const touched = [contactId, ...old.map((r) => r.contactId)];
    await lockContacts(repo, touched);

    const received = now();
    const by = input.actor ?? input.source;
    const at = input.at ?? received;
    const event = { eventId: prev?.eventId ?? newId('event'), source: input.source, docKey: input.docKey, version: input.version, type: `${input.kind}.recorded`, payload: { contactId, ref: input.ref, verb: input.verb }, receivedAt: received, actor: by };
    if (prev) {
      await repo.archiveEventVersion(prev);
      for (const r of old) await repo.appendLedger({ ...r, qty: -1, isReversal: true, reversesId: r.touchId, at: received, dims: { ...r.dims, reason: 'version' } });
      await repo.replaceEvent(event);
    } else await repo.insertEvent(event);

    const row = await repo.appendLedger({
      eventId: event.eventId, contactId, conversationId: conv?.conversationId ?? null, channelAccountId: conv?.channelAccountId ?? null, channel: null,
      kind: input.kind, direction: 'none', qty: 1, isReversal: false, reversesId: null, dims: { doc_ref: input.ref, verb: input.verb, by }, at,
    });
    for (const id of new Set(touched)) await refreshState(repo, id);
    return { status: 'accepted', touchId: row.touchId, contactId };
  });
}
