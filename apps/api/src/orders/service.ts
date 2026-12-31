// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-1/7/8 — yêu cầu đặt hàng của CRM: lưu nháp (giá lấy từ bảng giá công ty, không cho CRM sửa) và huỷ.
//   Không ghi tồn, không tạo đơn bán / chứng từ kế toán (R-STD-ORD-5, R-STD-ORD-15).
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: đường gửi sang Open POS đã gỡ; yêu cầu cũ chỉ còn đọc (xem 0117).
import { sql } from 'kysely';
import type { Db } from '@bizcity/platform/db/client';
import { orderCode, type OrderRequest } from '@open-cake/contracts';
import { cakeError, failure, newUlid, type Ctx } from '../runtime.js';
import { mirrorOrderRequest } from './document.js';

type Row = Awaited<ReturnType<typeof loadRow>>;
const iso = (d: Date | string | null) => (d === null ? null : new Date(d).toISOString());

async function loadRow(tx: Db, tenantId: string, id: string) {
  return tx.selectFrom('order_requests').selectAll().where('tenant_id', '=', tenantId).where('order_request_id', '=', id).executeTakeFirst();
}

export async function toOrders(tx: Db, tenantId: string, rows: NonNullable<Row>[]): Promise<OrderRequest[]> {
  const ids = rows.map((r) => r.order_request_id);
  const evs = ids.length ? await tx.selectFrom('order_request_events').selectAll().where('tenant_id', '=', tenantId).where('order_request_id', 'in', ids).orderBy('at').execute() : [];
  return rows.map((r) => ({
    orderRequestId: r.order_request_id, code: orderCode(r.order_request_id), contactId: r.contact_id, conversationId: r.conversation_id,
    status: r.status as OrderRequest['status'], sendState: r.send_state as OrderRequest['sendState'], lastError: r.last_error,
    version: r.version, branchCode: r.branch_code, customer: r.customer as OrderRequest['customer'], shipTo: (r.ship_to ?? null) as OrderRequest['shipTo'],
    lines: r.lines as OrderRequest['lines'], payment: r.payment as OrderRequest['payment'], shipping: r.shipping as OrderRequest['shipping'], preferredCarrier: r.preferred_carrier,
    note: r.note, total: Number(r.total), posRef: r.pos_ref, orderRef: r.order_ref, rejectReason: r.reject_reason,
    events: evs.filter((e) => e.order_request_id === r.order_request_id).map((e) => ({ type: e.type, at: iso(e.at)!, data: (e.data ?? {}) as Record<string, unknown> })),
    createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!, expiresAt: iso(r.expires_at), legacyClosedAt: iso(r.legacy_closed_at),
  }));
}
const one = async (tx: Db, tenantId: string, id: string) => {
  const r = await loadRow(tx, tenantId, id);
  if (!r) throw failure('NOT_FOUND', 'Không tìm thấy yêu cầu đặt hàng.');
  return (await toOrders(tx, tenantId, [r]))[0]!;
};

/** Khách lúc lưu: SĐT đang hiệu lực; mã đối tượng công nợ = SĐT đã xác minh → CAKE-<contact_id> (SPINE §2, R-STD-ORD-10). */
async function customerOf(tx: Db, tenantId: string, contactId: string) {
  const c = await tx.selectFrom('contacts').select(['display_name']).where('tenant_id', '=', tenantId).where('contact_id', '=', contactId).executeTakeFirst();
  if (!c) throw failure('NOT_FOUND', 'Không tìm thấy khách.');
  const p = await tx.selectFrom('contact_identities').select(['external_id', 'confidence']).where('tenant_id', '=', tenantId).where('contact_id', '=', contactId)
    .where('channel', '=', 'phone').where('valid_to', 'is', null).orderBy(sql`confidence = 'proven'`, 'desc').executeTakeFirst();
  const verified = p?.confidence === 'proven';
  return { name: c.display_name, phone: p?.external_id ?? null, partnerCode: verified ? p!.external_id : `CAKE-${contactId}`, verified };
}

/** Giá bán công ty theo ĐVT bán mặc định (cùng nguồn với "Gửi giá" trong chat). */
async function priced(tx: Db, tenantId: string, lines: { itemId: string; qty: number; note?: string }[]) {
  const ids = [...new Set(lines.map((l) => l.itemId))];
  const items = await tx.selectFrom('catalog_items').select(['item_id', 'sku', 'name', 'base_unit']).where('tenant_id', '=', tenantId).where('item_id', 'in', ids).where('status', '=', 'active').execute();
  const units = await tx.selectFrom('catalog_item_units').select(['item_id', 'unit']).where('tenant_id', '=', tenantId).where('item_id', 'in', ids).where('is_default_sale', '=', true).execute();
  const prices = await tx.selectFrom('catalog_prices as p').innerJoin('catalog_price_lists as l', (j) => j.onRef('l.tenant_id', '=', 'p.tenant_id').onRef('l.code', '=', 'p.price_list_code'))
    .select(['p.item_id', 'p.unit', 'p.price']).where('p.tenant_id', '=', tenantId).where('l.is_company', '=', true).where('p.item_id', 'in', ids).execute();
  return lines.map((l, i) => {
    const it = items.find((x) => x.item_id === l.itemId);
    if (!it) throw failure('VALIDATION_ERROR', 'Mặt hàng không còn bán.', { field: `lines.${i}.itemId` });
    const uom = units.find((u) => u.item_id === l.itemId)?.unit ?? it.base_unit;
    const p = prices.find((x) => x.item_id === l.itemId && x.unit === uom);
    if (!p) throw cakeError('CAKE_ITEM_NO_PRICE', `${it.name} chưa có giá bán của công ty.`, { field: `lines.${i}.itemId` });
    const price = Number(p.price);
    return { line: i + 1, itemId: it.item_id, sku: it.sku, name: it.name, uom, qty: l.qty, price, amount: Math.round(price * l.qty * 100) / 100, ...(l.note ? { note: l.note } : {}) };
  });
}

async function addEvent(tx: Db, tenantId: string, orderRequestId: string, eventId: string, type: string, data: Record<string, unknown>, at = new Date()) {
  const r = await tx.insertInto('order_request_events').values({ tenant_id: tenantId, event_id: eventId, order_request_id: orderRequestId, type, data: JSON.stringify(data), at })
    .onConflict((o) => o.columns(['tenant_id', 'event_id']).doNothing()).returning('event_id').executeTakeFirst();
  return !!r;
}

export async function ketoanLinked(tx: Db, tenantId: string) {
  const l = await tx.selectFrom('tenant_links').select(['catalog_source', 'okt_base_url', 'branch_code']).where('tenant_id', '=', tenantId).executeTakeFirst();
  return l?.catalog_source === 'ketoan' ? l : null;
}

export const orderHandlers: Record<string,(ctx: Ctx, i: Record<string, any>) => Promise<unknown>> = { // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod của spec
  'cake.order-request.list': async ({ tx, tenantId }, i) => {
    let q = tx.selectFrom('order_requests').selectAll().where('tenant_id', '=', tenantId);
    if (i.contactId) q = q.where('contact_id', '=', i.contactId);
    if (i.conversationId) q = q.where('conversation_id', '=', i.conversationId);
    if (i.legacyPending) q = q.where('legacy_closed_at', 'is not', null).where('status', '=', 'pending'); // [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401
    return toOrders(tx, tenantId, await q.orderBy('created_at', 'desc').limit(i.legacyPending ? 500 : 100).execute());
  },
  'cake.order-request.save': async ({ tx, tenantId, actor }, i) => {
    const id = i.orderRequestId ?? newUlid();
    const prev = i.orderRequestId ? await loadRow(tx, tenantId, id) : undefined;
    if (i.orderRequestId && !prev) throw failure('NOT_FOUND', 'Không tìm thấy yêu cầu đặt hàng.');
    if (prev && prev.status !== 'draft') throw cakeError('CAKE_ORDER_LOCKED');
    // [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-427: khách của đơn cố định từ lúc tạo.
    if (prev && prev.contact_id !== i.contactId) throw cakeError('CAKE_ORDER_CONTACT_FIXED');
    const lines = await priced(tx, tenantId, i.lines);
    const total = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
    const branch = (await ketoanLinked(tx, tenantId))?.branch_code ?? null;
    const v = {
      contact_id: i.contactId, conversation_id: i.conversationId ?? null, customer: JSON.stringify(await customerOf(tx, tenantId, i.contactId)), ship_to: i.shipTo ? JSON.stringify(i.shipTo) : null,
      lines: JSON.stringify(lines), payment: i.payment, shipping: i.shipping, preferred_carrier: i.preferredCarrier ?? null, note: i.note, total, branch_code: branch, last_error: null, updated_at: new Date(),
    };
    if (prev) await tx.updateTable('order_requests').set(v).where('tenant_id', '=', tenantId).where('order_request_id', '=', id).execute();
    else await tx.insertInto('order_requests').values({ ...v, tenant_id: tenantId, order_request_id: id, created_by: actor }).execute();
    await mirrorOrderRequest(tx, tenantId, id, actor); // [2026-11-28 08:18 PM Johnny Chu - Chu Hoàng Anh] S003-14b — đầu phiếu lên trục chứng từ chung
    return one(tx, tenantId, id);
  },
  'cake.order-request.cancel': async ({ tx, tenantId, actor }, i) => {
    const r = await loadRow(tx, tenantId, i.orderRequestId);
    if (!r) throw failure('NOT_FOUND', 'Không tìm thấy yêu cầu đặt hàng.');
    if (r.status === 'cancelled') return one(tx, tenantId, r.order_request_id);
    // [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: chỉ nháp còn huỷ được; yêu cầu đã rời nháp là lịch sử.
    if (r.status !== 'draft') throw cakeError('CAKE_ORDER_LOCKED');
    await tx.updateTable('order_requests').set({ status: 'cancelled', updated_at: new Date() })
      .where('tenant_id', '=', tenantId).where('order_request_id', '=', r.order_request_id).execute();
    await addEvent(tx, tenantId, r.order_request_id, `local:cancel:${r.order_request_id}`, 'cake.cancelled', { by: actor, reason: i.reason });
    await mirrorOrderRequest(tx, tenantId, r.order_request_id, actor, i.reason);
    return one(tx, tenantId, r.order_request_id);
  },
};

export { customerOf };
