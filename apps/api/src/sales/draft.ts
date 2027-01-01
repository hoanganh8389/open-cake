// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413/416: ghi đơn nháp (một nháp đang mở cho mỗi khách × hội thoại), lập lại từ đơn cũ, điền sẵn từ đơn gần nhất.
import { salesOrderCode, sumLines, type SalesLine, type SalesOrder } from '@open-cake/contracts';
import { cakeError, failure, newUlid, type Any, type Ctx, type Handler } from '../runtime.js';
import { customerOf, ketoanLinked } from '../orders/service.js';
import { dayVN, docRefOf, mirrorDoc, SALES_ORDER_DOC } from './document.js';
import { contactFamily, orderRow, salesView, salesViews } from './load.js';
import { emit } from './marks.js';
import { priceLines, type Want } from './pricing.js';

/** Mã kênh bán chụp từ hội thoại (S020-413; danh mục kênh đầy đủ thuộc S020-238). */
async function channelOf({ tx, tenantId }: Ctx, conversationId: string | null): Promise<string | null> {
  if (!conversationId) return null;
  const c = await tx.selectFrom('conversations as c').innerJoin('channel_accounts as a', 'a.channel_account_id', 'c.channel_account_id')
    .select('a.channel').where('c.tenant_id', '=', tenantId).where('c.conversation_id', '=', conversationId).executeTakeFirst();
  if (!c) throw failure('NOT_FOUND', 'Không tìm thấy hội thoại.');
  return c.channel.startsWith('zalo') ? 'ZALO' : 'FACEBOOK';
}

async function assertNoDraft({ tx, tenantId }: Ctx, contactId: string, conversationId: string | null) {
  let q = tx.selectFrom('sales_orders').select('order_id').where('tenant_id', '=', tenantId).where('contact_id', '=', contactId).where('status', '=', 'draft');
  q = conversationId ? q.where('conversation_id', '=', conversationId) : q.where('conversation_id', 'is', null);
  const d = await q.executeTakeFirst();
  if (d) throw cakeError('CAKE_ORDER_DRAFT_EXISTS', undefined, { orderId: d.order_id });
}

export type DraftInput = {
  orderId: string | null; contactId: string; conversationId: string | null; wants: Want[]; shipTo: Any | null; fulfilment: string; payment: string;
  carrier: string | null; shipFee: number; note: string; channelCode: string | null; sourceQuoteId?: string | null; sourceRequestId?: string | null; lines?: SalesLine[];
};

/** Ghi (tạo hoặc thay) một đơn nháp; đơn đã có phải đang là nháp và đã được khoá bởi người gọi. */
export async function writeDraft(ctx: Ctx, d: DraftInput): Promise<SalesOrder> {
  const { tx, tenantId, actor } = ctx;
  const prev = d.orderId ? await salesView(ctx, d.orderId) : null;
  if (!prev) await assertNoDraft(ctx, d.contactId, d.conversationId);
  const id = d.orderId ?? newUlid();
  const lines = d.lines ?? await priceLines(tx, tenantId, d.wants, prev?.lines);
  const sum = sumLines(lines);
  const customer = await customerOf(tx, tenantId, d.contactId);
  const branch = (await ketoanLinked(tx, tenantId))?.branch_code ?? null;
  const v = {
    contact_id: d.contactId, conversation_id: d.conversationId, branch_code: branch, channel_code: d.channelCode ?? prev?.channelCode ?? await channelOf(ctx, d.conversationId),
    customer: JSON.stringify(customer), ship_to: d.shipTo ? JSON.stringify(d.shipTo) : null, fulfilment: d.fulfilment, payment: d.payment, carrier: d.carrier,
    ship_fee: d.shipFee, note: d.note, total: sum.total, net_total: sum.net, tax_total: sum.tax, updated_at: new Date(),
  };
  if (prev) {
    await tx.updateTable('sales_orders').set({ ...v, rev: prev.rev + 1 }).where('tenant_id', '=', tenantId).where('order_id', '=', id).execute();
    await tx.deleteFrom('sales_order_lines').where('tenant_id', '=', tenantId).where('order_id', '=', id).execute();
  } else {
    await tx.insertInto('sales_orders').values({ ...v, tenant_id: tenantId, order_id: id, created_by: actor, source_quote_id: d.sourceQuoteId ?? null, source_request_id: d.sourceRequestId ?? null }).execute();
  }
  await tx.insertInto('sales_order_lines').values(lines.map((l, i) => ({
    tenant_id: tenantId, order_id: id, line_key: l.lineKey, position: i + 1, item_id: l.itemId, sku: l.sku, name: l.name, unit: l.unit, unit_qty: l.unitQty, unit_ratio: l.unitRatio,
    qty_base: l.qtyBase, unit_price: l.unitPrice, discount: l.discount, gross: l.gross, tax_code: l.taxCode, net: l.net, tax: l.tax,
  }))).execute();
  await mirrorDoc(tx, tenantId, SALES_ORDER_DOC.type, { key: id, docNo: salesOrderCode(id), status: 'draft', date: dayVN(), title: customer.name, partnerRef: customer.partnerCode, branch, total: sum.total, version: prev?.version ?? 1 }, actor);
  await emit(ctx, 'order.saved', docRefOf(SALES_ORDER_DOC.type, id), { contact_id: d.contactId, total: sum.total });
  return salesView(ctx, id);
}

export const draftHandlers: Record<string, Handler> = {
  'cake.order.save': async (ctx, i) => {
    let conversationId: string | null = i.conversationId ?? null;
    if (i.orderId) {
      const r = await orderRow(ctx.tx, ctx.tenantId, i.orderId, true);
      if (i.expectedRev !== undefined && i.expectedRev !== r.rev) throw cakeError('CAKE_ORDER_STALE');
      if (r.status !== 'draft') throw cakeError('CAKE_ORDER_TRANSITION');
      if (r.contact_id !== i.contactId) throw cakeError('CAKE_ORDER_CONTACT_FIXED');
      conversationId = r.conversation_id;
    }
    return writeDraft(ctx, {
      orderId: i.orderId ?? null, contactId: i.contactId, conversationId, wants: i.lines, shipTo: i.shipTo ?? null, fulfilment: i.fulfilment, payment: i.payment,
      carrier: i.carrier ?? null, shipFee: i.shipFee, note: i.note, channelCode: i.channelCode ?? null,
    });
  },
  // Giá HIỆN HÀNH, không chép giá cũ (F05-10); yêu cầu cũ của đường cửa hàng cũng lập lại được (S020-416).
  'cake.order.reorder': async (ctx, i) => {
    const { tx, tenantId } = ctx;
    if (i.orderId) {
      const o = await salesView(ctx, i.orderId);
      return writeDraft(ctx, { orderId: null, contactId: o.contactId, conversationId: i.conversationId ?? o.conversationId, wants: o.lines.map((l) => ({ itemId: l.itemId, qty: l.unitQty })), shipTo: o.shipTo, fulfilment: o.fulfilment, payment: o.payment, carrier: o.carrier, shipFee: o.shipFee, note: '', channelCode: i.conversationId ? null : o.channelCode });
    }
    const q = await tx.selectFrom('order_requests').selectAll().where('tenant_id', '=', tenantId).where('order_request_id', '=', i.orderRequestId).executeTakeFirst();
    if (!q) throw failure('NOT_FOUND', 'Không tìm thấy yêu cầu đặt hàng.');
    const ls = q.lines as { itemId: string; qty: number }[];
    return writeDraft(ctx, { orderId: null, contactId: q.contact_id, conversationId: i.conversationId ?? q.conversation_id, wants: ls.map((l) => ({ itemId: l.itemId, qty: l.qty })), shipTo: q.ship_to as Any | null, fulfilment: q.shipping, payment: q.payment === 'cod' ? 'cod' : 'prepaid', carrier: q.preferred_carrier, shipFee: 0, note: q.note, channelCode: null, sourceRequestId: q.order_request_id });
  },
  'cake.order.prefill': async (ctx, i) => {
    const { tx, tenantId } = ctx;
    const ids = await contactFamily(tx, tenantId, i.contactId);
    const last = await tx.selectFrom('sales_orders').selectAll().where('tenant_id', '=', tenantId).where('contact_id', 'in', ids).where('status', 'not in', ['draft', 'cancelled']).orderBy('created_at', 'desc').limit(1).execute();
    const o = (await salesViews(ctx, last))[0];
    if (!o) return { shipTo: null, lines: [], fromCode: null };
    return { shipTo: o.shipTo, fromCode: o.code, lines: o.lines.map((l) => ({ itemId: l.itemId, qty: l.unitQty, name: l.name, sku: l.sku, unit: l.unit, price: l.unitPrice })) };
  },
};
