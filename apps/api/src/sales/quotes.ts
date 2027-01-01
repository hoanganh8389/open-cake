// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-417/418: báo giá nhiều dòng có hạn; đồng ý thì thành đơn nháp giữ nguyên giá đã báo, bấm hai lần vẫn một đơn.
import { quoteCode, sumLines, type Quote, type SalesLine } from '@open-cake/contracts';
import { documents } from '@bizcity/platform/core/documents';
import { cakeError, failure, newUlid, type Ctx, type Handler } from '../runtime.js';
import { customerOf } from '../orders/service.js';
import { dayVN, docRefOf, mirrorDoc, SALES_ORDER_DOC, SALES_QUOTE_DOC } from './document.js';
import { writeDraft } from './draft.js';
import { dateText, iso, salesView } from './load.js';
import { emit, mark } from './marks.js';
import { priceLines } from './pricing.js';

const addDays = (day: string, n: number) => dayVN(new Date(Date.parse(`${day}T12:00:00+07:00`) + n * 86_400_000));

async function row({ tx, tenantId }: Ctx, quoteId: string, lock = false) {
  let q = tx.selectFrom('sales_quotes').selectAll().where('tenant_id', '=', tenantId).where('quote_id', '=', quoteId);
  if (lock) q = q.forUpdate();
  const r = await q.executeTakeFirst();
  if (!r) throw failure('NOT_FOUND', 'Không tìm thấy báo giá.');
  return r;
}
export function quoteView(r: Awaited<ReturnType<typeof row>>): Quote {
  const validUntil = dateText(r.valid_until);
  return {
    quoteId: r.quote_id, code: quoteCode(r.quote_id), contactId: r.contact_id, conversationId: r.conversation_id,
    status: r.status !== 'accepted' && validUntil < dayVN() ? 'expired' : r.status as Quote['status'], validUntil, rev: r.rev,
    lines: r.lines as SalesLine[], total: Number(r.total), note: r.note, orderId: r.order_id, createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)!,
  };
}
async function mirror(ctx: Ctx, q: Quote, status: 'draft' | 'sent' | 'accepted') {
  const c = await customerOf(ctx.tx, ctx.tenantId, q.contactId);
  await mirrorDoc(ctx.tx, ctx.tenantId, SALES_QUOTE_DOC.type, { key: q.quoteId, docNo: q.code, status, date: dayVN(q.createdAt), title: c.name, partnerRef: c.partnerCode, branch: null, total: q.total }, ctx.actor);
}

export const quoteHandlers: Record<string, Handler> = {
  'cake.quote.save': async (ctx, i) => {
    const { tx, tenantId, actor } = ctx;
    const prev = i.quoteId ? quoteView(await row(ctx, i.quoteId, true)) : null;
    if (prev && (prev.status === 'accepted' || prev.contactId !== i.contactId)) throw cakeError('CAKE_QUOTE_STATE');
    const lines = await priceLines(tx, tenantId, i.lines, prev?.lines);
    const id = i.quoteId ?? newUlid();
    const v = { lines: JSON.stringify(lines), total: sumLines(lines).total, note: i.note, valid_until: i.validUntil ?? addDays(dayVN(), 7), status: 'draft', updated_at: new Date() };
    if (prev) await tx.updateTable('sales_quotes').set({ ...v, rev: prev.rev + 1 }).where('tenant_id', '=', tenantId).where('quote_id', '=', id).execute();
    else await tx.insertInto('sales_quotes').values({ ...v, tenant_id: tenantId, quote_id: id, contact_id: i.contactId, conversation_id: i.conversationId ?? null, order_id: null, created_by: actor }).execute();
    const q = quoteView(await row(ctx, id));
    await mirror(ctx, q, 'draft');
    return q;
  },
  // Người bấm gửi câu báo giá trong ô soạn rồi đánh dấu — máy không tự gửi.
  'cake.quote.send': async (ctx, i) => {
    const q = quoteView(await row(ctx, i.quoteId, true));
    if (q.status === 'accepted' || q.status === 'expired') throw cakeError('CAKE_QUOTE_STATE');
    await ctx.tx.updateTable('sales_quotes').set({ status: 'sent', updated_at: new Date() }).where('tenant_id', '=', ctx.tenantId).where('quote_id', '=', q.quoteId).execute();
    await mirror(ctx, q, 'sent');
    const ref = docRefOf(SALES_QUOTE_DOC.type, q.quoteId);
    await mark(ctx, { ref, contactId: q.contactId, conversationId: q.conversationId, verb: 'sent', rev: q.rev });
    await emit(ctx, 'quote.sent', ref, { contact_id: q.contactId, total: q.total });
    return quoteView(await row(ctx, q.quoteId));
  },
  'cake.quote.accept': async (ctx, i) => {
    const q = quoteView(await row(ctx, i.quoteId, true));
    if (q.orderId) return salesView(ctx, q.orderId);
    if (q.status === 'expired') throw cakeError('CAKE_QUOTE_STATE');
    const o = await writeDraft(ctx, { orderId: null, contactId: q.contactId, conversationId: q.conversationId, wants: [], lines: q.lines, shipTo: null, fulfilment: 'carrier', payment: 'cod', carrier: null, shipFee: 0, note: q.note, channelCode: null, sourceQuoteId: q.quoteId });
    await ctx.tx.updateTable('sales_quotes').set({ status: 'accepted', order_id: o.orderId, updated_at: new Date() }).where('tenant_id', '=', ctx.tenantId).where('quote_id', '=', q.quoteId).execute();
    await mirror(ctx, q, 'accepted');
    await documents.link(ctx.tx, ctx.tenantId, docRefOf(SALES_ORDER_DOC.type, o.orderId), docRefOf(SALES_QUOTE_DOC.type, q.quoteId), 'source', ctx.actor);
    await emit(ctx, 'quote.accepted', docRefOf(SALES_QUOTE_DOC.type, q.quoteId), { contact_id: q.contactId, order_ref: docRefOf(SALES_ORDER_DOC.type, o.orderId) });
    return o;
  },
};
