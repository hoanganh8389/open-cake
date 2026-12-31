// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-7 — đọc tồn Kế Toán (bizcity_stock_read@1, đệm 60 giây theo đơn vị × chi nhánh × mã — R-STD-ORD-3,
//   không ghi vào danh mục).
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: kết nối cửa hàng đã gỡ; chi nhánh đọc từ tenant_links (0117 đã chép sang).
import type { StockRead } from '@open-cake/contracts';
import type { Ctx } from '../runtime.js';
import { ketoanStock } from './clients.js';
import { ketoanLinked } from './service.js';

const cache = new Map<string, { at: number; row: StockRead['rows'][number] | null; asOf: string }>();
const TTL = 60_000;
export const linkHandlers: Record<string, (ctx: Ctx, i: Record<string, any>) => Promise<unknown>> = { // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod của spec
  'cake.stock.read': async ({ tx, tenantId }, i) => {
    const ids = String(i.itemIds).split(',');
    const k = await ketoanLinked(tx, tenantId);
    const branch = k?.branch_code ?? null;
    if (!k?.okt_base_url || !branch) return { source: 'none', branchCode: branch, asOf: null, rows: [] };
    const items = await tx.selectFrom('catalog_items').select(['item_id', 'sku']).where('tenant_id', '=', tenantId).where('item_id', 'in', ids).execute();
    const key = (id: string) => `${tenantId}|${branch}|${id}`;
    const now = Date.now();
    const miss = items.filter((it) => !((cache.get(key(it.item_id))?.at ?? 0) > now - TTL));
    if (miss.length) {
      const got = await ketoanStock(k.okt_base_url, branch, miss.map((m) => m.sku));
      if (!got && miss.length === items.length) return { source: 'none', branchCode: branch, asOf: null, rows: [] };
      for (const m of miss) {
        const r = got?.rows.find((x) => x.item.code === m.sku);
        cache.set(key(m.item_id), { at: now, asOf: got?.asOf ?? new Date(now).toISOString(), row: r ? { itemId: m.item_id, onHand: r.onHand, pendingOut: r.pendingOut, held: r.held, available: r.available, error: r.error ?? null } : null });
      }
    }
    const hits = items.map((it) => cache.get(key(it.item_id))!).filter((c) => c?.row);
    return { source: 'ketoan', branchCode: branch, asOf: hits.map((h) => h.asOf).sort()[0] ?? null, rows: hits.map((h) => h.row!) };
  },
};
