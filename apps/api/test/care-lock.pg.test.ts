// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:29 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-002: khoá khi ghi song song. Mỗi yêu cầu một PgCareRepo riêng (như máy chủ thật) trên Postgres thật.
import { beforeAll, describe, expect, it } from 'vitest';
import { computeState, mergeContacts, sameState, submitTouchIn, type KernelDeps } from '@open-cake/care-kernel';
import { ACCOUNTS, testClockAndIds } from '../../../packages/care-kernel/test/scenarios.js';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const N = 20;

describe.skipIf(!url)('S020-002 ghi song song', () => {
  let seq = 0;
  beforeAll(async () => { await freshDb(url!, 'care_lock'); }, 240_000);

  async function tenant() {
    const { db } = await import('@bizcity/platform/db/client');
    const { sql } = await import('kysely');
    const { PgCareRepo } = await import('../src/care/pg-care-repo.js');
    const n = ++seq;
    const { rows: [t] } = await sql<{ id: string }>`INSERT INTO tenants (code, name) VALUES (${`khoa-${n}`}, ${`Đơn vị khoá ${n}`}) RETURNING id::text AS id`.execute(db);
    const tenantId = t!.id;
    // [2027-01-01 11:02 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: mọi đọc / ghi của đơn vị chạy trong đơn vị đó (RLS đóng).
    const { withTenant } = await import('../src/with-tenant.js');
    const within = <T>(fn: () => Promise<T>) => withTenant(tenantId, fn);
    await within(async () => { for (const a of ACCOUNTS) {
      await db.insertInto('channel_accounts').values({ channel_account_id: `${a.channelAccountId}-L${n}`, tenant_id: tenantId, channel: a.channel, kind: a.kind, external_account_id: a.externalAccountId, label: a.label, status: a.status, owner_user_id: null, cell_ref: null, connected_at: null, tested_at: null }).execute();
    } });
    const ids = testClockAndIds(n * 1_000_000);
    const deps = (): KernelDeps => ({ repo: new PgCareRepo(tenantId, db), ...ids });
    const count = (table: 'contacts' | 'touch_ledger' | 'touch_events') => within(async () =>
      Number((await db.selectFrom(table).select((e) => e.fn.countAll<string>().as('n')).where('tenant_id', '=', tenantId).executeTakeFirstOrThrow()).n));
    const drift = () => within(async () => {
      const { repo } = deps();
      const out: string[] = [];
      for (const { contact_id: id } of await db.selectFrom('contacts').select('contact_id').where('tenant_id', '=', tenantId).execute()) {
        const have = await repo.getState(id);
        if (have && !sameState(have, await computeState(repo, id, await repo.mergedFrom(id)))) out.push(id);
      }
      return out;
    });
    return { deps, count, drift, within };
  }

  const msg = (m: string, user = '990001') => ({
    contract: 'bizcity_touch@1', eventId: '01JDAB0000000000000000Z001', type: 'message.received', occurredAt: '2026-11-24T08:00:00Z', source: 'cell:kiem-thu',
    docKey: `zalo_personal|7350219485123001001|u_${user}|${m}`, version: 1, channel: 'zalo_personal', channelAccount: { externalAccountId: '7350219485123001001', kind: 'personal' },
    thread: { externalThreadId: `u_${user}`, kind: 'dm', anchor: null }, sender: { scope: 'global', externalId: user, displayName: 'Khách Ví Dụ', avatarRef: null }, direction: 'inbound',
    content: { type: 'text', text: 'Còn váy không em?', attachments: [] }, hints: {}, encryption: { e2ee: false, decryptedOnCell: false }, delivery: null, history: { backfill: false, cursor: null },
  });
  /** Cùng người gửi, mỗi tin một hội thoại (nhóm) ⇒ không có khoá dòng conversations che cuộc đua. */
  const groupMsg = (i: number, user = '990001') => ({ ...msg(`g_${i}`, user), docKey: `zalo_personal|7350219485123001001|g_${i}|g_${i}`, thread: { externalThreadId: `g_${i}`, kind: 'group_thread', anchor: null } });
  const statuses = (rs: PromiseSettledResult<{ status: string }>[]) => rs.map((r) => (r.status === 'fulfilled' ? r.value.status : 'error')).sort();

  it(`${N} lần gửi song song cùng một tin ⇒ 1 dòng sổ, ${N - 1} unchanged`, { timeout: 240_000 }, async () => {
    const t = await tenant();
    const rs = await Promise.allSettled(Array.from({ length: N }, () => t.within(() => submitTouchIn(t.deps(), msg('m_1')))));
    expect(statuses(rs)).toEqual(['accepted', ...Array(N - 1).fill('unchanged')]);
    expect([await t.count('touch_events'), await t.count('touch_ledger'), await t.count('contacts')]).toEqual([1, 1, 1]);
  });

  it(`${N} tin khác nhau của một khách (nhiều hội thoại) cùng lúc ⇒ không lỗi, trạng thái khớp dựng lại`, { timeout: 240_000 }, async () => {
    const t = await tenant();
    const first = await t.within(() => submitTouchIn(t.deps(), msg('m_0')));
    const rs = await Promise.allSettled(Array.from({ length: N }, (_, i) => t.within(() => submitTouchIn(t.deps(), groupMsg(i + 1)))));
    expect(statuses(rs)).toEqual(Array(N).fill('accepted'));
    expect((await t.within(() => t.deps().repo.getState(first.contactId!)))?.channels).toEqual({ zalo_personal: N + 1 });
    expect(await t.drift()).toEqual([]);
  });

  it(`${N} tin đầu tiên của cùng một người lạ ⇒ một khách, không lỗi`, { timeout: 240_000 }, async () => {
    const t = await tenant();
    const rs = await Promise.allSettled(Array.from({ length: N }, (_, i) => t.within(() => submitTouchIn(t.deps(), msg(`m_${i + 1}`)))));
    expect(statuses(rs)).toEqual(Array(N).fill('accepted'));
    expect(await t.count('contacts')).toBe(1);
    expect(await t.drift()).toEqual([]);
  });

  it('ghép khách trong lúc tin đang vào ⇒ không lỗi, không tin nào mất khỏi trạng thái', { timeout: 240_000 }, async () => {
    for (let round = 0; round < 3; round++) {
      const t = await tenant();
      const a = await t.within(() => submitTouchIn(t.deps(), msg('a_0', '111')));
      const b = await t.within(() => submitTouchIn(t.deps(), msg('b_0', '222')));
      const rs = await Promise.allSettled([
        ...Array.from({ length: 8 }, (_, i) => t.within(() => submitTouchIn(t.deps(), msg(`b_${i + 1}`, '222')))),
        t.within(() => mergeContacts(t.deps(), { from: b.contactId!, into: a.contactId!, proof: { kind: 'human', userId: '7' }, actor: 'user:7' })).then(() => ({ status: 'accepted' })),
      ]);
      expect(statuses(rs)).toEqual(Array(9).fill('accepted'));
      expect((await t.within(() => t.deps().repo.getState(a.contactId!)))?.channels).toEqual({ zalo_personal: 10 });
      expect(await t.drift()).toEqual([]);
    }
  });
});
