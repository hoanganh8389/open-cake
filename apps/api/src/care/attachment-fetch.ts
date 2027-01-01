// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:52 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-203: tải tệp của tin đến về kho (vòng nền). Giữ chỗ bằng cách đẩy next_at (không giữ giao dịch khi tải),
//   tải xong ⇒ messages.attachments[idx].ref = file:<mã> và xoá dòng chờ; hỏng hẳn ⇒ state = failed ở cả dòng chờ và tin (màn có nút tải lại).
import { sql } from 'kysely';
import { db, type Db } from '@bizcity/platform/db/client';
import { withRequestContext } from '@bizcity/platform/core/request-context';
import type { Attachment } from '@open-cake/contracts';
import { notifyChanged } from '../stream.js';
import { saveFile } from '../storage/files.js';
import { sniffInbound } from '../storage/inbound-sniff.js';
import { LIMITS } from '../storage/sniff.js';
import { fetchRemoteFile, FetchRejected } from '../storage/remote-fetch.js';
import { open } from '../orders/clients.js';
import '../db-types.js';

export const FETCH_MAX_ATTEMPTS = 6;
const LEASE_MS = 5 * 60_000;
const TIMEOUT_MS = 30_000;
const CAPS = ['cake.conversation.manage', 'cake.message.send'];
type Key = { tenant_id: string; message_id: string; idx: number };

const rowOf = <Q extends { where: (...a: any[]) => Q }>(q: Q, k: Key) => q.where('tenant_id', '=', k.tenant_id).where('message_id', '=', k.message_id).where('idx', '=', k.idx); // eslint-disable-line @typescript-eslint/no-explicit-any

/** Sửa một tệp của tin (khoá dòng tin). Tin đã thu hồi / tệp đã đổi nguồn ⇒ false, không đụng. */
async function patch(tx: Db, k: Key, url: string, next: (a: Attachment) => Promise<Attachment>): Promise<boolean> {
  const m = await tx.selectFrom('messages').select(['attachments']).where('tenant_id', '=', k.tenant_id).where('message_id', '=', k.message_id).where('revoked_at', 'is', null).forUpdate().executeTakeFirst();
  const list = (m?.attachments ?? []) as Attachment[];
  if (list[k.idx]?.ref !== url) return false;
  list[k.idx] = await next(list[k.idx]!);
  await tx.updateTable('messages').set({ attachments: JSON.stringify(list) }).where('tenant_id', '=', k.tenant_id).where('message_id', '=', k.message_id).execute();
  return true;
}

async function one(k: Key): Promise<'done' | 'retry' | 'failed' | 'skipped'> {
  const claim = await rowOf(db.updateTable('attachment_fetches'), k).set({ next_at: new Date(Date.now() + LEASE_MS), attempts: sql`attempts + 1` })
    .where('state', '=', 'pending').where('next_at', '<=', new Date()).returning(['url', 'attempts']).executeTakeFirst();
  if (!claim) return 'skipped'; // bản API khác đang giữ
  try {
    const link = await db.selectFrom('channel_links').select(['connector_url', 'key_sealed']).where('tenant_id', '=', k.tenant_id).executeTakeFirst();
    const trusted = link?.connector_url && link.key_sealed ? { origin: new URL(link.connector_url).origin, bearer: open(link.key_sealed) } : null;
    const data = await fetchRemoteFile(claim.url, { maxBytes: LIMITS.file, timeoutMs: TIMEOUT_MS, trusted });
    await db.transaction().execute(async (tx) => {
      const changed = await patch(tx, k, claim.url, async (a) => {
        const name = a.name ?? (new URL(claim.url).pathname.split('/').pop() || `tep-${k.idx + 1}`);
        const f = await saveFile(tx, { tenantId: k.tenant_id, actor: 'system:attachment-fetch', area: 'chat', name, data, sniff: sniffInbound });
        return { type: a.type, ref: `file:${f.fileId}`, name: a.name ?? f.name, mime: f.contentType, size: f.size };
      });
      await rowOf(tx.deleteFrom('attachment_fetches'), k).execute();
      if (changed) await notifyChanged(tx, k.tenant_id, CAPS);
    });
    return 'done';
  } catch (e) {
    const rejected = e instanceof FetchRejected ? e.permanent : (e as { code?: string }).code === 'VALIDATION_ERROR';
    const failed = rejected || claim.attempts >= FETCH_MAX_ATTEMPTS;
    const reason = (e instanceof Error ? e.message : 'lỗi tải').slice(0, 200);
    await db.transaction().execute(async (tx) => {
      await rowOf(tx.updateTable('attachment_fetches'), k).set({ state: failed ? 'failed' : 'pending', last_error: reason, next_at: new Date(Date.now() + 30_000 * 2 ** Math.min(claim.attempts, 6)) }).execute();
      if (failed && await patch(tx, k, claim.url, async (a) => ({ ...a, state: 'failed' }))) await notifyChanged(tx, k.tenant_id, CAPS);
    });
    return failed ? 'failed' : 'retry';
  }
}

/** Một lượt: các tệp đến hạn của mọi đơn vị, mỗi tệp trong ngữ cảnh đơn vị của nó. */
export async function fetchPendingAttachments(limit = 10): Promise<number> {
  const due = await db.selectFrom('attachment_fetches').select(['tenant_id', 'message_id', 'idx']).where('state', '=', 'pending').where('next_at', '<=', new Date()).orderBy('next_at').limit(limit).execute();
  for (const k of due) {
    const id = `att-${k.message_id}-${k.idx}`;
    await withRequestContext({ requestId: id, correlationId: id, tenantId: k.tenant_id }, async () => await one(k));
  }
  return due.length;
}
