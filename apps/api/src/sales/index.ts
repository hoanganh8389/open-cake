// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413…419: gom handler đơn bán.
import { money } from '@open-cake/contracts';
import type { Handler } from '../runtime.js';
import { draftHandlers } from './draft.js';
import { flowHandlers } from './flow.js';
import { contactFamily, salesViews } from './load.js';
import { quoteHandlers, quoteView } from './quotes.js';
import { receiptHandlers } from './receipts.js';
import { returnHandlers } from './returns.js';

const readHandlers: Record<string, Handler> = {
  'cake.order.list': async (ctx, i) => {
    let q = ctx.tx.selectFrom('sales_orders').selectAll().where('tenant_id', '=', ctx.tenantId);
    if (i.orderId) q = q.where('order_id', '=', i.orderId);
    if (i.contactId) q = q.where('contact_id', 'in', await contactFamily(ctx.tx, ctx.tenantId, i.contactId));
    if (i.conversationId) q = q.where('conversation_id', '=', i.conversationId);
    return salesViews(ctx, await q.orderBy('created_at', 'desc').limit(100).execute());
  },
  'cake.order.journey': async (ctx, i) => {
    const ids = await contactFamily(ctx.tx, ctx.tenantId, i.contactId);
    const orders = await salesViews(ctx, await ctx.tx.selectFrom('sales_orders').selectAll().where('tenant_id', '=', ctx.tenantId).where('contact_id', 'in', ids).orderBy('created_at', 'desc').limit(100).execute());
    const quotes = (await ctx.tx.selectFrom('sales_quotes').selectAll().where('tenant_id', '=', ctx.tenantId).where('contact_id', 'in', ids).orderBy('created_at', 'desc').limit(50).execute()).map(quoteView);
    const live = orders.filter((o) => o.status !== 'draft' && o.status !== 'cancelled');
    const total = (k: 'payable' | 'paid' | 'due') => money(live.reduce((s, o) => s + o[k], 0));
    return { orders, quotes, totals: { ordered: total('payable'), paid: total('paid'), due: total('due'), orderCount: live.length } };
  },
};

export const salesHandlers: Record<string, Handler> = { ...readHandlers, ...draftHandlers, ...flowHandlers, ...returnHandlers, ...receiptHandlers, ...quoteHandlers };
