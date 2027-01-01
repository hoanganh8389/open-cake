// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-24 04:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 — S005-8: ca vàng G1–G4 qua MỘT CỬA bằng fixture bizcity_touch@1 thật; phát lại không trùng; đổi phiên bản = đảo + ghi;
//   phiên bản cũ bị từ chối và quay lui; không ghép theo tên; ghép / tách; contact_state dựng lại khớp (SC-CAKE-5); sổ không sửa được (SC-CAKE-1).
// [2026-11-24 08:20 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 — thành BỘ KỊCH BẢN DÙNG CHUNG: MemoryRepo (test/kernel.test.ts) và PgCareRepo (apps/api/test/care.pg.test.ts)
//   chạy đúng cùng các ca ⇒ hai bản kho không thể lệch ngữ nghĩa. Phần "soi kho" đi qua Probe (mỗi bản kho tự cung cấp).
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FactInput } from '@open-cake/contracts';
import { KernelError, confirmIdentity, recordFacts, recordRefTouch, requestSend, assignConversation, computeState, effectiveRows, mergeContacts, sameState, submitTouchIn, tagContact, unmergeContact, type AccountRow, type KernelDeps, type LedgerRow } from '../src/index.js';

export interface Probe {
  ledger(): Promise<LedgerRow[]>;
  events(): Promise<number>;
  versions(): Promise<number>;
  contactIds(): Promise<string[]>;
  /** Thử sửa trực tiếp một dòng sổ — phải bị chặn (đóng băng / trigger CSDL). */
  mutateLedger(row: LedgerRow): Promise<void>;
  /** [2026-11-26 06:30 PM Johnny Chu - Chu Hoàng Anh] KN K2b — giả lập nhân viên sửa tên khách (name_source = staff). */
  markStaffName(contactId: string, name: string): Promise<void>;
}
export type Harness = { deps: KernelDeps; probe: Probe };

export const ACCOUNTS: AccountRow[] = [
  { channelAccountId: 'ACC-PAGE', channel: 'facebook_page', kind: 'page', externalAccountId: '1234567890', label: 'Hoa Mai Fashion', status: 'connected' },
  { channelAccountId: 'ACC-ZALO', channel: 'zalo_personal', kind: 'personal', externalAccountId: '7350219485123001001', label: 'Shop Hoa Mai', status: 'connected' },
];

/** Đồng hồ + sinh id tất định cho test (id đúng khuôn ULID Crockford). */
export function testClockAndIds(offset = 0): Pick<KernelDeps, 'now' | 'newId'> {
  let n = offset; // lệch theo đơn vị khi nhiều đơn vị dùng chung một CSDL (khoá chính toàn cục)
  let clock = Date.parse('2026-11-24T09:00:00Z');
  return { now: () => new Date((clock += 1000)).toISOString(), newId: (k) => `01JDB${({ contact: 'C', conversation: 'V', message: 'M', identity: 'D', event: 'E' } as const)[k]}${String(++n).padStart(20, '0')}` };
}

const fx = (n: string) => JSON.parse(readFileSync(join(__dirname, '..', '..', 'contracts', 'fixtures', n), 'utf8'));
const comment = () => fx('touch.comment.json');
const pageMsg = () => fx('touch.page-message.json');
const privateReply = () => ({
  ...comment(), eventId: '01JDAB0000000000000000T010', type: 'comment.replied', direction: 'outbound', occurredAt: '2026-11-24T07:45:00Z',
  docKey: 'facebook_comment|1234567890|p_555:c_777|r_1', sender: { scope: 'comment:1234567890', externalId: '1234567890', displayName: 'Hoa Mai Fashion', avatarRef: null },
  content: { type: 'text', text: 'Dạ váy 390.000đ ạ, em nhắn riêng chị nhé!', attachments: [] },
});

export function defineKernelSuite(label: string, make: () => Promise<Harness>, opts: { replays?: number; timeoutMs?: number } = {}): void {
  let deps: KernelDeps, probe: Probe;
  const submit = (raw: unknown) => submitTouchIn(deps, raw);
  beforeEach(async () => { ({ deps, probe } = await make()); });

  describe(`${label} · ca vàng G1–G4 qua một cửa`, () => {
    it('bình luận → trả lời riêng → tin Fanpage: MỘT contact_id, PSID ghép bằng bằng chứng trả lời riêng', async () => {
      const a = await submit(comment());
      expect(a).toMatchObject({ status: 'accepted', resolved: 'created' });
      expect(await submit(privateReply())).toMatchObject({ status: 'accepted', contactId: a.contactId });
      expect(await submit(pageMsg())).toMatchObject({ status: 'accepted', contactId: a.contactId, resolved: 'proven_private_reply' });
      const ids = await deps.repo.identitiesOf(a.contactId!);
      expect(ids.map((i) => [i.channel, i.confidence, i.proof?.kind ?? null])).toEqual([['facebook_comment', 'asserted', null], ['facebook_page', 'proven', 'fb_private_reply']]);
      expect(await deps.repo.getState(a.contactId!)).toMatchObject({ unanswered: true, channels: { facebook_comment: 2, facebook_page: 1 } });
    });
    it('chưa có trả lời riêng của shop ⇒ không ghép, tạo khách mới (không tin privateReplyOf suông)', async () => {
      const a = await submit(comment());
      const c = await submit(pageMsg());
      expect(c.resolved).toBe('created');
      expect(c.contactId).not.toBe(a.contactId);
    });
    it('trùng tên KHÔNG ghép (R-CAKE-ID-2)', async () => {
      const a = await submit(comment());
      const other = { ...pageMsg(), docKey: 'facebook_page|1234567890|t_9|m_9', thread: { externalThreadId: 't_9', kind: 'dm', anchor: null }, sender: { ...pageMsg().sender, externalId: '9999' }, hints: {} };
      expect((await submit(other)).contactId).not.toBe(a.contactId); // cùng "Nguyễn Thu Hương"
    });
    it('số điện thoại đã xác minh ⇒ ghép proven_phone', async () => {
      const a = await submit(comment());
      await deps.repo.insertIdentity({ identityId: 'P1', contactId: a.contactId!, channel: 'phone', scope: 'global', externalId: '0912345671', displayName: null, confidence: 'proven', proof: { kind: 'phone' }, validFrom: '2026-11-24T00:00:00Z', validTo: null });
      const z = { ...fx('touch.zalo-delivery.json'), type: 'message.received', direction: 'inbound', version: 1, docKey: 'zalo_personal|7350219485123001001|u_1|m_1', thread: { externalThreadId: 'u_1', kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: '880001', displayName: 'Hương', avatarRef: null }, content: { type: 'text', text: 'Chị đây', attachments: [] }, hints: { phone: '0912345671' }, delivery: null };
      expect(await submit(z)).toMatchObject({ contactId: a.contactId, resolved: 'proven_phone' });
    });
  });

  describe(`${label} · một cửa: phát lại, phiên bản, quay lui`, () => {
    const replays = opts.replays ?? 1000;
    it(`phát lại ${replays} lần ⇒ 0 dòng sổ mới`, { timeout: opts.timeoutMs ?? 5000 }, async () => {
      await submit(comment());
      const before = (await probe.ledger()).length;
      for (let i = 0; i < replays; i++) expect((await submit(comment())).status).toBe('unchanged');
      expect((await probe.ledger()).length).toBe(before);
    });
    it('phiên bản mới ⇒ đúng 1 dòng đảo + 1 dòng mới, bản cũ được lưu; phiên bản cũ ⇒ CAKE_TOUCH_VERSION_STALE và không ghi gì', async () => {
      await submit(comment());
      await submit({ ...comment(), version: 2, content: { type: 'text', text: 'Váy này còn size M không?', attachments: [] } });
      const rows = await probe.ledger();
      expect(rows.filter((r) => r.isReversal)).toHaveLength(1);
      expect(effectiveRows(rows)).toHaveLength(1);
      expect(await probe.versions()).toBe(1);
      await expect(submit(comment())).rejects.toBeInstanceOf(KernelError);
      expect((await probe.ledger()).length).toBe(rows.length);
    });
    it('sai khuôn ⇒ không lưu gì; tin ra cho hội thoại chưa có ⇒ lỗi và quay lui sạch', async () => {
      await expect(submit({ ...comment(), channel: 'facebook' })).rejects.toThrow();
      await expect(submit(privateReply())).rejects.toThrow(/hội thoại chưa có/);
      expect(await probe.events()).toBe(0);
      expect(await probe.ledger()).toHaveLength(0);
    });
    it('dòng sổ không sửa được (SC-CAKE-1) và mỗi dòng chỉ đảo một lần', async () => {
      await submit(comment());
      const r = (await probe.ledger())[0]!;
      await expect(probe.mutateLedger(r)).rejects.toThrow();
      await deps.repo.appendLedger({ ...r, qty: -1, isReversal: true, reversesId: r.touchId });
      await expect(deps.repo.tx(() => deps.repo.appendLedger({ ...r, qty: -1, isReversal: true, reversesId: r.touchId }))).rejects.toThrow();
    });
  });

  // [2026-11-24 08:49 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — lệnh của nhân viên đi qua sổ: nhãn là dẫn xuất của sổ, lặp không sinh dòng, giao việc có dòng sổ.
  describe(`${label} · lệnh của nhân viên: nhãn, giao việc`, () => {
    it('gắn / gỡ nhãn ⇒ dòng sổ kind=tag chỉ khi thực sự đổi; nhãn = dẫn xuất (dựng lại khớp)', async () => {
      const a = await submit(comment());
      const conv = (await deps.repo.conversationsOf(a.contactId!))[0]!;
      expect(await tagContact(deps, { conversationId: conv.conversationId, add: ['Khách VIP', 'Đặt hàng'], remove: [], actor: 'user:7' })).toEqual({ tags: ['Khách VIP', 'Đặt hàng'] });
      const n = (await probe.ledger()).length;
      await tagContact(deps, { conversationId: conv.conversationId, add: ['Khách VIP'], remove: ['Chưa có'], actor: 'user:7' }); // không đổi gì
      expect((await probe.ledger()).length).toBe(n);
      expect((await tagContact(deps, { conversationId: conv.conversationId, add: [], remove: ['Đặt hàng'], actor: 'user:7' })).tags).toEqual(['Khách VIP']);
      expect((await probe.ledger()).filter((r) => r.kind === 'tag')).toHaveLength(3);
      const id = a.contactId!;
      expect(sameState(await deps.repo.getState(id), await computeState(deps.repo, id, await deps.repo.mergedFrom(id)))).toBe(true);
    });
    it('giao hội thoại ⇒ người phụ trách + dòng sổ kind=assign; giao lại cùng người ⇒ không ghi thêm', async () => {
      const a = await submit(comment());
      const conv = (await deps.repo.conversationsOf(a.contactId!))[0]!;
      await assignConversation(deps, { conversationId: conv.conversationId, userId: 'wp:12', actor: 'user:7' });
      await assignConversation(deps, { conversationId: conv.conversationId, userId: 'wp:12', actor: 'user:7' });
      expect((await deps.repo.getConversation(conv.conversationId))?.assigneeUserId).toBe('wp:12');
      expect((await probe.ledger()).filter((r) => r.kind === 'assign').map((r) => r.dims.to)).toEqual(['wp:12']);
      await expect(assignConversation(deps, { conversationId: '01JDBV99999999999999999999', userId: null, actor: 'user:7' })).rejects.toBeInstanceOf(KernelError);
    });
  });

  describe(`${label} · ghép / tách và dẫn xuất`, () => {
    it('ghép có người xác nhận ⇒ chuyển danh tính + hội thoại; tách lại khôi phục; contact_state luôn khớp dựng lại', async () => {
      const a = await submit(comment());
      const b = await submit(pageMsg()); // chưa có trả lời riêng ⇒ khách riêng
      await expect(mergeContacts(deps, { from: b.contactId!, into: a.contactId!, proof: { kind: 'name' } as never, actor: 'user:7' })).rejects.toThrow();
      await expect(mergeContacts(deps, { from: a.contactId!, into: a.contactId!, proof: { kind: 'human', userId: '7' }, actor: 'user:7' })).rejects.toThrow(/chính nó/);
      await mergeContacts(deps, { from: b.contactId!, into: a.contactId!, proof: { kind: 'human', userId: '7' }, actor: 'user:7' });
      expect((await deps.repo.identitiesOf(a.contactId!)).map((i) => i.channel).sort()).toEqual(['facebook_comment', 'facebook_page']);
      expect(await deps.repo.getContact(b.contactId!)).toMatchObject({ status: 'merged', mergedInto: a.contactId });
      expect((await deps.repo.getState(a.contactId!))?.channels).toEqual({ facebook_comment: 1, facebook_page: 1 });
      // tin mới tới PSID đã chuyển ⇒ đi thẳng về khách đích
      const next = { ...pageMsg(), eventId: '01JDAB0000000000000000T099', docKey: 'facebook_page|1234567890|t_2468|m_next', hints: {} };
      expect((await submit(next)).contactId).toBe(a.contactId);
      await unmergeContact(deps, { contactId: b.contactId!, actor: 'user:7' });
      expect((await deps.repo.getContact(b.contactId!))?.status).toBe('active');
      expect((await deps.repo.identitiesOf(b.contactId!)).map((i) => i.channel)).toEqual(['facebook_page']);
      for (const id of await probe.contactIds()) {
        expect(sameState(await deps.repo.getState(id), await computeState(deps.repo, id, await deps.repo.mergedFrom(id))), id).toBe(true);
      }
    });
  });

  // [2027-01-01 02:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: ai ghi (ngữ pháp nguồn) và dòng tham chiếu đơn / ghi chú / việc.
  describe(`${label} · nguồn ghi và dòng tham chiếu (S020-001)`, () => {
    const seedContact = async () => {
      const a = await submit(comment());
      return { contactId: a.contactId!, conversationId: (await deps.repo.conversationsOf(a.contactId!))[0]!.conversationId };
    };
    const ref = (contactId: string, o: Record<string, unknown> = {}) => ({ contactId, kind: 'document' as const, source: 'system:don-hang', docKey: 'cake.order:01A', version: 1, ref: 'cake.order:01A', verb: 'submitted', actor: 'user:7', ...o });
    const refused = (reason: string) => expect.objectContaining({ reason });

    it('người, quy trình, khoá máy ⇒ ba nguồn khác nhau, không lặp tiền tố', async () => {
      const { conversationId } = await seedContact();
      for (const [actor, tag] of [['user:7', 'A'], ['auto:nhan-vip@3', 'B'], ['apikey:12', 'C']] as const) await tagContact(deps, { conversationId, add: [tag], remove: [], actor });
      const rows = (await probe.ledger()).filter((r) => r.kind === 'tag');
      expect(rows.map((r) => r.dims.by)).toEqual(['user:7', 'auto:nhan-vip@3', 'apikey:12']);
      expect(await Promise.all(rows.map(async (r) => (await deps.repo.getEvent(r.eventId))?.source))).toEqual(['user:7', 'auto:nhan-vip@3', 'apikey:12']);
    });
    it('nguồn sai khuôn ⇒ CAKE_SOURCE_INVALID, không ghi gì', async () => {
      const { contactId, conversationId } = await seedContact();
      const before = [await probe.events(), (await probe.ledger()).length];
      for (const actor of ['7', 'user:user:7', 'user:apikey:12', 'auto:nhan-vip', 'robot:1']) {
        await expect(tagContact(deps, { conversationId, add: ['X'], remove: [], actor }), actor).rejects.toEqual(refused('CAKE_SOURCE_INVALID'));
        await expect(recordRefTouch(deps, ref(contactId, { actor })), actor).rejects.toEqual(refused('CAKE_SOURCE_INVALID'));
      }
      expect([await probe.events(), (await probe.ledger()).length]).toEqual(before);
    });
    it('quy trình tự động và khoá máy không được ghép / tách; app bạn chỉ ghi chứng từ mang tiền tố của mình', async () => {
      const { contactId, conversationId } = await seedContact();
      const other = (await submit(pageMsg())).contactId!;
      for (const actor of ['auto:ghep@1', 'apikey:12', 'mcp:claude', 'app:kiot']) {
        await expect(mergeContacts(deps, { from: other, into: contactId, proof: { kind: 'human', userId: '7' }, actor }), actor).rejects.toEqual(refused('CAKE_SOURCE_NOT_ALLOWED'));
        await expect(unmergeContact(deps, { contactId: other, actor }), actor).rejects.toEqual(refused('CAKE_SOURCE_NOT_ALLOWED'));
      }
      await expect(tagContact(deps, { conversationId, add: ['X'], remove: [], actor: 'app:kiot' })).rejects.toEqual(refused('CAKE_SOURCE_NOT_ALLOWED'));
      await expect(recordRefTouch(deps, ref(contactId, { source: 'app:kiot', actor: undefined }))).rejects.toEqual(refused('CAKE_SOURCE_NOT_ALLOWED'));
      await expect(recordRefTouch(deps, ref(contactId, { source: 'app:kiot', actor: undefined, kind: 'note', ref: 'kiot.note:1', docKey: 'kiot.note:1' }))).rejects.toEqual(refused('CAKE_SOURCE_NOT_ALLOWED'));
      expect(await recordRefTouch(deps, ref(contactId, { source: 'app:kiot', actor: undefined, ref: 'kiot.sale:9', docKey: 'kiot.sale:9' }))).toMatchObject({ status: 'accepted' });
    });
    it('một dòng cho mỗi phiên bản: phát lại ⇒ unchanged; bản mới ⇒ đảo + ghi; bản cũ ⇒ từ chối', async () => {
      const { contactId, conversationId } = await seedContact();
      const a = await recordRefTouch(deps, ref(contactId, { conversationId }));
      expect(a).toMatchObject({ status: 'accepted', contactId });
      expect(await recordRefTouch(deps, ref(contactId, { conversationId }))).toMatchObject({ status: 'unchanged', touchId: a.touchId });
      const b = await recordRefTouch(deps, ref(contactId, { version: 2, verb: 'posted' }));
      expect(b.touchId).not.toBe(a.touchId);
      await expect(recordRefTouch(deps, ref(contactId))).rejects.toEqual(refused('CAKE_TOUCH_VERSION_STALE'));
      const lines = effectiveRows(await probe.ledger()).filter((r) => r.kind === 'document');
      expect(lines.map((r) => r.dims)).toEqual([{ doc_ref: 'cake.order:01A', verb: 'posted', by: 'user:7' }]);
      expect((await probe.ledger()).filter((r) => r.kind === 'document')).toHaveLength(3);
      for (const kind of ['note', 'task'] as const) await recordRefTouch(deps, ref(contactId, { kind, docKey: `cake.${kind}:1`, ref: `cake.${kind}:1`, verb: 'created' }));
      expect(sameState(await deps.repo.getState(contactId), await computeState(deps.repo, contactId))).toBe(true);
    });
    it('khách không có / ref sai khuôn ⇒ lỗi, không ghi; khách đã ghép ⇒ dòng ghi vào khách còn lại', async () => {
      const { contactId } = await seedContact();
      const other = (await submit(pageMsg())).contactId!;
      await expect(recordRefTouch(deps, ref('01JDBC99999999999999999999'))).rejects.toBeInstanceOf(KernelError);
      await expect(recordRefTouch(deps, ref(contactId, { ref: 'đơn của chị A' }))).rejects.toBeInstanceOf(KernelError);
      await expect(recordRefTouch(deps, ref(contactId, { verb: '0909 123 456' }))).rejects.toBeInstanceOf(KernelError);
      await mergeContacts(deps, { from: other, into: contactId, proof: { kind: 'human', userId: '7' }, actor: 'user:7' });
      expect(await recordRefTouch(deps, ref(other))).toMatchObject({ contactId });
    });
  });

  // [2027-01-01 02:44 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-005: ghép theo bằng chứng thật, không theo lời khai.
  describe(`${label} · ghép theo bằng chứng thật (S020-005)`, () => {
    const two = async () => ({ a: (await submit(comment())).contactId!, b: (await submit(pageMsg())).contactId! });
    const snapshot = async (ids: string[]) => ({ events: await probe.events(), ledger: (await probe.ledger()).length,
      contacts: await Promise.all(ids.map((id) => deps.repo.getContact(id))), identities: await Promise.all(ids.map((id) => deps.repo.identitiesOf(id, true))) });
    const conflict = async (contactIds: string[], kind: string, source = 'system:identity') => {
      const eventId = deps.newId('event');
      await deps.repo.insertEvent({ eventId, source, docKey: `conflict|${eventId}`, version: 1, type: 'identity.conflict', payload: { contactIds, kind }, receivedAt: deps.now(), actor: source });
      return eventId;
    };
    const unverified = expect.objectContaining({ reason: 'CAKE_MERGE_PROOF_UNVERIFIED' });

    it('khai số điện thoại / email / MST mà không có sự việc trùng ⇒ CAKE_MERGE_PROOF_UNVERIFIED, không đổi gì', async () => {
      const { a, b } = await two();
      const before = await snapshot([a, b]);
      for (const kind of ['phone', 'email', 'tax_code', 'fb_private_reply', 'channel'] as const) {
        await expect(mergeContacts(deps, { from: b, into: a, proof: { kind }, actor: 'user:7' }), kind).rejects.toEqual(unverified);
      }
      await expect(mergeContacts(deps, { from: b, into: a, proof: { kind: 'phone', eventId: '01JDBE99999999999999999999' }, actor: 'user:7' })).rejects.toEqual(unverified);
      expect(await snapshot([a, b])).toEqual(before);
    });
    it('sự việc trùng phải đúng CẶP khách và đúng loại', async () => {
      const { a, b } = await two();
      const wrongPair = await conflict([a, '01JDBC99999999999999999999'], 'phone');
      const wrongKind = await conflict([a, b], 'email');
      const forged = await conflict([a, b], 'phone', 'user:7');
      for (const eventId of [wrongPair, wrongKind, forged]) await expect(mergeContacts(deps, { from: b, into: a, proof: { kind: 'phone', eventId }, actor: 'user:7' })).rejects.toEqual(unverified);
      const eventId = await conflict([a, b], 'phone'); // thứ tự trong cặp không quan trọng
      await mergeContacts(deps, { from: b, into: a, proof: { kind: 'phone', eventId }, actor: 'user:7' });
      expect((await probe.ledger()).find((r) => r.kind === 'merge')?.dims).toMatchObject({ proof: 'phone', proofEvent: eventId });
    });
    it('người xác nhận lấy từ phiên, userId trong yêu cầu bị bỏ qua', async () => {
      const { a, b } = await two();
      await mergeContacts(deps, { from: b, into: a, proof: { kind: 'human', userId: '999' }, actor: 'user:7' });
      const row = (await probe.ledger()).find((r) => r.kind === 'merge')!;
      expect(row.dims.by).toBe('user:7');
      expect((await deps.repo.getEvent(row.eventId))?.payload).toMatchObject({ proof: { kind: 'human', userId: '7' } });
    });
    it('danh tính chuyển sang khách mới giữ nguyên bằng chứng gốc', async () => {
      await submit(comment()); await submit(privateReply());
      const a = (await submit(pageMsg())).contactId!; // PSID ghép bằng fb_private_reply
      const b = (await submit({ ...comment(), eventId: '01JDAB0000000000000000T050', docKey: 'facebook_comment|1234567890|p_1:c_2|c_2', thread: { externalThreadId: 'p_1:c_2', kind: 'comment_thread', anchor: { postId: 'p_1', commentId: 'c_2' } }, sender: { ...comment().sender, externalId: '4242' } })).contactId!;
      const proofs = async (id: string) => (await deps.repo.identitiesOf(id)).map((i) => [i.channel, i.externalId, i.confidence, i.proof?.kind ?? null]).sort();
      const before = [...(await proofs(a)), ...(await proofs(b))].sort();
      await mergeContacts(deps, { from: a, into: b, proof: { kind: 'human' }, actor: 'user:7' });
      expect(await proofs(b)).toEqual(before);
    });
  });

  // [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3 — gửi tin: một lượt chạm lúc bấm gửi; báo giao / tin Cell báo lại không đếm lần hai, không kéo lùi.
  describe(`${label} · gửi tin ra kênh và báo giao`, () => {
    const dlv = () => fx('touch.zalo-delivery.json');
    const zIn = () => ({ ...dlv(), eventId: '01JDAB0000000000000000T020', occurredAt: '2026-11-24T08:00:00Z', type: 'message.received', direction: 'inbound', version: 1, docKey: 'zalo_personal|7350219485123001001|u_8812|m_in1',
      sender: { scope: 'global', externalId: '8812', displayName: 'Vy', avatarRef: null }, content: { type: 'text', text: 'Còn váy không em?', attachments: [] }, hints: {}, delivery: null });
    const outs = async () => effectiveRows(await probe.ledger()).filter((r) => r.direction === 'out');

    it('gửi ⇒ 1 dòng sổ ra + tin "đang gửi" mang khoá lệnh; delivery.updated (commandKey) ⇒ đổi trạng thái + gắn mã thật, không thêm dòng; phát lại không đổi', async () => {
      const a = await submit(zIn());
      const conv = (await deps.repo.conversationsOf(a.contactId!))[0]!;
      const r = await requestSend(deps, { conversationId: conv.conversationId, text: 'Dạ còn ạ', actor: 'user:7', userId: '7' });
      expect(r.commandKey).toBe(`cake:${r.touchId}:send:1`);
      expect(await deps.repo.findMessage(conv.conversationId, r.commandKey)).toMatchObject({ delivery: 'accepted', direction: 'out', sentBy: '7' });
      expect(await deps.repo.getState(a.contactId!)).toMatchObject({ unanswered: false });
      const d = { ...dlv(), hints: { commandKey: r.commandKey } };
      expect(await submit(d)).toMatchObject({ status: 'accepted', touchId: r.touchId, contactId: a.contactId });
      expect(await deps.repo.findMessage(conv.conversationId, 'm_9001')).toMatchObject({ messageId: r.messageId, delivery: 'sent' });
      expect((await submit(d)).status).toBe('unchanged');
      await submit({ ...d, version: 3, delivery: { status: 'read', externalMessageId: 'm_9001' } });
      expect((await deps.repo.findMessage(conv.conversationId, 'm_9001'))?.delivery).toBe('read');
      expect(await outs()).toHaveLength(1);
    });
    it('tin shop gửi từ điện thoại (v1 message.sent) rồi báo giao v2 ⇒ vẫn đúng 1 lượt chạm, không đảo', async () => {
      await submit(zIn());
      const sent = { ...dlv(), type: 'message.sent', version: 1, content: { type: 'text', text: 'Shop gửi từ điện thoại', attachments: [] }, hints: {}, delivery: null };
      await submit(sent);
      await submit({ ...dlv(), hints: {}, delivery: { status: 'delivered', externalMessageId: 'm_9001' } });
      expect(await outs()).toHaveLength(1);
      expect((await probe.ledger()).filter((x) => x.isReversal)).toHaveLength(0);
    });
    // [2027-01-01 11:19 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — ca thật trên Zalo: tiếng dội của chính tin vừa gửi tới TRƯỚC báo giao ⇒ trước đây thành hai tin, báo giao bị 409.
    it('tiếng dội của kênh tới trước báo giao ⇒ gộp làm một: giữ tin Cake gửi, gắn mã thật, đảo lượt chạm của bản dội', async () => {
      const a = await submit(zIn());
      const conv = (await deps.repo.conversationsOf(a.contactId!))[0]!;
      const r = await requestSend(deps, { conversationId: conv.conversationId, text: 'Dạ còn ạ', actor: 'user:7', userId: '7' });
      await submit({ ...dlv(), eventId: '01JDAB0000000000000000T021', type: 'message.sent', version: 1, docKey: 'zalo_personal|7350219485123001001|u_8812|m_echo', content: { type: 'text', text: 'Dạ còn ạ', attachments: [] }, hints: {}, delivery: null });
      expect(await outs()).toHaveLength(2);
      const d = { ...dlv(), hints: { commandKey: r.commandKey }, delivery: { status: 'sent', externalMessageId: 'm_echo' } };
      expect(await submit(d)).toMatchObject({ status: 'accepted', touchId: r.touchId });
      expect(await deps.repo.findMessage(conv.conversationId, 'm_echo')).toMatchObject({ messageId: r.messageId, delivery: 'sent', sentBy: '7' });
      expect(await deps.repo.findMessage(conv.conversationId, r.commandKey)).toBeUndefined();
      expect((await outs()).map((x) => x.touchId)).toEqual([r.touchId]);
      expect((await submit(d)).status).toBe('unchanged');
    });
    it('báo giao cho tin không có trong Cake ⇒ chỉ lưu sự việc, không dòng sổ', async () => {
      await submit(zIn());
      const before = (await probe.ledger()).length;
      expect(await submit({ ...dlv(), docKey: 'zalo_personal|7350219485123001001|u_8812|m_la', hints: {} })).toMatchObject({ status: 'accepted', touchId: null });
      expect((await probe.ledger()).length).toBe(before);
    });
  });

  // [2026-11-26 06:30 PM Johnny Chu - Chu Hoàng Anh] KN K2b — năng lực kênh đủ (bizcity_touch@1 0.2): tên / ảnh, danh bạ, nhóm, trích dẫn, @nhắc, thu hồi — không thêm dòng sổ
  describe(`${label} · hồ sơ, nhóm, thu hồi (0.2)`, () => {
    const zMsg = () => fx('touch.zalo-message.json');
    const prof = (o: Record<string, unknown> = {}) => ({ ...zMsg(), eventId: '01JDAB0000000000000000P001', type: 'profile.updated', docKey: 'zalo_personal|7350219485123001001|u_8812|profile', content: { type: 'none', text: null, attachments: [] }, ...o });
    it('tin có tên + ảnh ⇒ danh tính có ảnh; profile.updated đổi tên ⇒ tên khách theo kênh; không thêm dòng sổ', async () => {
      const a = await submit({ ...zMsg(), sender: { scope: 'global', externalId: 'u_8812', displayName: 'Lan Hương', avatarRef: 'https://cell/a/1.jpg' } });
      const idn = (await deps.repo.identitiesOf(a.contactId!))[0]!;
      expect(idn.avatarRef).toBe('https://cell/a/1.jpg');
      const before = (await probe.ledger()).length;
      expect(await submit(prof({ sender: { scope: 'global', externalId: 'u_8812', displayName: 'Lan Hương Mai', avatarRef: 'https://cell/a/2.jpg' } }))).toMatchObject({ status: 'accepted', touchId: null, contactId: a.contactId });
      expect((await deps.repo.identitiesOf(a.contactId!))[0]).toMatchObject({ displayName: 'Lan Hương Mai', avatarRef: 'https://cell/a/2.jpg' });
      expect((await deps.repo.getContact(a.contactId!))?.displayName).toBe('Lan Hương Mai');
      expect((await probe.ledger()).length).toBe(before);
    });
    it('nhân viên đã sửa tên (nameSource staff) ⇒ kênh đổi tên không ghi đè tên khách, chỉ đổi tên danh tính', async () => {
      const a = await submit(zMsg());
      await probe.markStaffName(a.contactId!, 'Chị Lan (khách sỉ)');
      await submit(prof({ sender: { scope: 'global', externalId: 'u_8812', displayName: 'Tên Zalo mới', avatarRef: null } }));
      expect((await deps.repo.getContact(a.contactId!))?.displayName).toBe('Chị Lan (khách sỉ)');
      expect((await deps.repo.identitiesOf(a.contactId!))[0]?.displayName).toBe('Tên Zalo mới');
    });
    it('đồng bộ danh bạ (backfill) ⇒ tạo khách asserted cho người chưa nhắn; người lạ đổi hồ sơ không backfill ⇒ bỏ qua', async () => {
      const r = await submit(prof({ sender: { scope: 'global', externalId: 'u_9999', displayName: 'Thảo Vy', avatarRef: 'https://cell/a/tv.jpg' }, docKey: 'zalo_personal|7350219485123001001|u_9999|profile', history: { backfill: true, cursor: null } }));
      expect(r.contactId).toBeTruthy();
      expect((await deps.repo.identitiesOf(r.contactId!))[0]).toMatchObject({ confidence: 'asserted', displayName: 'Thảo Vy', avatarRef: 'https://cell/a/tv.jpg' });
      expect((await probe.ledger()).filter((x) => x.contactId === r.contactId)).toHaveLength(0);
      const stranger = await submit(prof({ eventId: '01JDAB0000000000000000P002', sender: { scope: 'global', externalId: 'u_7777', displayName: 'Ai đó', avatarRef: null }, docKey: 'zalo_personal|7350219485123001001|u_7777|profile' }));
      expect(stranger).toMatchObject({ status: 'accepted', contactId: null });
    });
    it('nhóm: tin nhóm mang thread.info ⇒ hội thoại có tên / ảnh / số thành viên; thread.updated đổi ⇒ cập nhật; nhóm chưa có hội thoại ⇒ bỏ qua', async () => {
      const g = { ...zMsg(), docKey: 'zalo_personal|7350219485123001001|g_55|m_g1', thread: { externalThreadId: 'g_55', kind: 'group_thread', anchor: null, info: { name: 'Hội yêu váy hoa', avatarRef: 'https://cell/g/55.jpg', memberCount: 248 } } };
      await submit(g);
      const acc = (await deps.repo.findAccount('7350219485123001001', 'personal'))!.channelAccountId; // Postgres lệch id theo đơn vị
      expect(await deps.repo.findConversation(acc, 'g_55')).toMatchObject({ title: 'Hội yêu váy hoa', avatarRef: 'https://cell/g/55.jpg', memberCount: 248 });
      const before = (await probe.ledger()).length;
      const upd = { ...g, eventId: '01JDAB0000000000000000P003', type: 'thread.updated', docKey: 'zalo_personal|7350219485123001001|g_55|info-2', sender: null, content: { type: 'none', text: null, attachments: [] }, thread: { ...g.thread, info: { name: 'Hội yêu váy hoa 🌸', avatarRef: null, memberCount: 250 } } };
      await submit(upd);
      expect(await deps.repo.findConversation(acc, 'g_55')).toMatchObject({ title: 'Hội yêu váy hoa 🌸', memberCount: 250 });
      expect((await probe.ledger()).length).toBe(before);
      const none = { ...upd, eventId: '01JDAB0000000000000000P004', docKey: 'zalo_personal|7350219485123001001|g_99|info', thread: { externalThreadId: 'g_99', kind: 'group_thread', anchor: null, info: { name: 'Nhóm chưa nhắn', avatarRef: null, memberCount: 3 } } };
      expect(await submit(none)).toMatchObject({ status: 'accepted', contactId: null });
    });
    it('trích dẫn + @nhắc lưu theo tin; thu hồi (v2 revoked) ⇒ xoá nội dung, ghi giờ thu hồi, sổ giữ nguyên (không đảo)', async () => {
      const m = { ...zMsg(), content: { type: 'text', text: '@Shop còn size S không', attachments: [], quote: { externalMessageId: 'm_8000', senderExternalId: '7350219485123001001', text: 'Váy mới về' }, mentions: [{ externalId: '7350219485123001001', pos: 0, len: 5 }] } };
      const a = await submit(m);
      const conv = (await deps.repo.conversationsOf(a.contactId!))[0]!;
      const ext = m.docKey.split('|')[3];
      expect(await deps.repo.findMessage(conv.conversationId, ext)).toMatchObject({ quote: { externalMessageId: 'm_8000' }, mentions: [{ pos: 0, len: 5 }], revokedAt: null });
      const before = await probe.ledger();
      await submit({ ...m, version: 2, occurredAt: '2026-11-26T08:05:00.000Z', content: { type: 'revoked', text: null, attachments: [] } });
      expect(await deps.repo.findMessage(conv.conversationId, ext)).toMatchObject({ text: '', quote: null, mentions: [], revokedAt: expect.stringMatching(/^2026-11-26T08:05/) });
      expect((await probe.ledger()).length).toBe(before.length);
      expect((await probe.ledger()).filter((x) => x.isReversal)).toHaveLength(0);
    });
  });
}

// [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: thông tin khách — chạy trên cả MemoryRepo và PgCareRepo.
export function defineFactsSuite(name: string, make: () => Promise<Harness>) {
  describe(`${name}: thông tin khách (S020-006)`, () => {
    let h: Harness;
    let a: string, b: string;
    const save = (contactId: string, facts: Partial<FactInput>[], actor = 'user:1') =>
      recordFacts(h.deps, { contactId, facts: facts.map((f) => ({ role: 'self', remove: false, ...f })) as FactInput[], sourceRef: 'message:V:M', actor });
    const live = async (id: string) => (await h.deps.repo.factsOf([id])).filter((f) => f.validTo === null);
    beforeEach(async () => {
      h = await make();
      a = (await submitTouchIn(h.deps, fx('touch.page-message.json'))).contactId!;
      b = h.deps.newId('contact');
      await h.deps.repo.insertContact({ contactId: b, kind: 'person', displayName: 'Khách Ví Dụ', status: 'active', mergedInto: null, createdAt: h.deps.now() });
    });
    it('số của khách ⇒ danh tính "khách khai"; địa chỉ ⇒ thuộc tính giữ tin nguồn; sổ và sự việc không chứa giá trị', async () => {
      expect(await save(a, [{ kind: 'phone', value: '+84 900 000 001' }, { kind: 'address', value: '12 đường Ví Dụ' }])).toMatchObject({ saved: expect.arrayContaining(['phone', 'cake.contact.address']), conflicts: [] });
      expect(await h.deps.repo.findIdentity('phone', 'global', '0900000001')).toMatchObject({ contactId: a, confidence: 'asserted' });
      expect(await live(a)).toMatchObject([{ key: 'cake.contact.address', value: '12 đường Ví Dụ', sourceRef: 'message:V:M' }]);
      const rows = JSON.stringify(await h.probe.ledger());
      expect(rows).not.toContain('0900000001');
      expect(rows).not.toContain('Ví Dụ');
    });
    it('sửa ⇒ đóng dòng cũ, thêm dòng mới (đọc lại được lịch sử); lưu y hệt ⇒ không thêm; bỏ được', async () => {
      await save(a, [{ kind: 'size', value: 'M' }]);
      await save(a, [{ kind: 'size', value: 'L' }]);
      expect(await save(a, [{ kind: 'size', value: 'L' }])).toMatchObject({ saved: [] });
      expect((await h.deps.repo.factsOf([a])).map((f) => [f.value, f.validTo === null])).toEqual([['M', false], ['L', true]]);
      await save(a, [{ kind: 'size', value: 'L', remove: true }]);
      expect(await live(a)).toEqual([]);
    });
    it('số người nhận hộ là thuộc tính, không thành danh tính của khách', async () => {
      await save(a, [{ kind: 'phone', value: '0900000002', role: 'recipient' }, { kind: 'address', value: '3 phố Mẫu', role: 'recipient' }]);
      expect(await h.deps.repo.findIdentity('phone', 'global', '0900000002')).toBeUndefined();
      expect(await live(a)).toMatchObject([{ key: 'cake.contact.recipient', value: { phone: '0900000002', address: '3 phố Mẫu' } }]);
    });
    it('số đã của khách khác ⇒ không ghi, không ghép; trả sự việc identity.conflict dùng được để ghép theo số', async () => {
      await save(a, [{ kind: 'phone', value: '0900000003' }]);
      const r = await save(b, [{ kind: 'phone', value: '0900 000 003' }]);
      expect(r.saved).toEqual([]);
      expect(r.conflicts).toMatchObject([{ kind: 'phone', contactId: a }]);
      expect(await h.deps.repo.findIdentity('phone', 'global', '0900000003')).toMatchObject({ contactId: a });
      expect((await h.deps.repo.getContact(b))!.status).toBe('active');
      expect((await save(b, [{ kind: 'phone', value: '0900000003' }])).conflicts[0]!.eventId).toBe(r.conflicts[0]!.eventId);
      await mergeContacts(h.deps, { from: b, into: a, proof: { kind: 'phone', eventId: r.conflicts[0]!.eventId }, actor: 'user:1' });
      expect((await h.deps.repo.getContact(b))!.mergedInto).toBe(a);
    });
    it('xác nhận: chỉ người; khách khai ⇒ đã xác minh; số đã xác minh không bỏ được bằng "bỏ"', async () => {
      await save(a, [{ kind: 'phone', value: '0900000004' }]);
      await expect(confirmIdentity(h.deps, { contactId: a, channel: 'phone', externalId: '0900000004', actor: 'auto:x@1' })).rejects.toThrow(KernelError);
      await confirmIdentity(h.deps, { contactId: a, channel: 'phone', externalId: '0900000004', actor: 'user:9' });
      expect(await h.deps.repo.findIdentity('phone', 'global', '0900000004')).toMatchObject({ confidence: 'proven', proof: { kind: 'human', userId: '9' } });
      await save(a, [{ kind: 'phone', value: '0900000004', remove: true }]);
      expect(await h.deps.repo.findIdentity('phone', 'global', '0900000004')).toBeDefined();
    });
    it('số sai dạng ⇒ CAKE_PHONE_INVALID, không đổi gì', async () => {
      await expect(save(a, [{ kind: 'phone', value: '12345' }])).rejects.toMatchObject({ reason: 'CAKE_PHONE_INVALID' });
    });
  });
}
