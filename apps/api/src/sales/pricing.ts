// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-412/416: dòng đơn đủ khuôn. Dòng đã có giữ nguyên khoá và giá đã chụp (giá đổi sau đó không làm đổi đơn); dòng mới lấy giá công ty, ĐVT bán mặc định, thuế của hàng.
import { priceLine, type SalesLine } from '@open-cake/contracts';
import type { Db } from '@bizcity/platform/db/client';
import { cakeError, failure, newUlid } from '../runtime.js';

export type Want = { lineKey?: string; itemId: string; qty: number };

export async function priceLines(tx: Db, tenantId: string, wants: Want[], keep: SalesLine[] = []): Promise<SalesLine[]> {
  const old = new Map(keep.map((l) => [l.lineKey, l]));
  const fresh = [...new Set(wants.filter((w) => !(w.lineKey && old.get(w.lineKey)?.itemId === w.itemId)).map((w) => w.itemId))];
  const items = fresh.length ? await tx.selectFrom('catalog_items').select(['item_id', 'sku', 'name', 'base_unit', 'tax_code']).where('tenant_id', '=', tenantId).where('item_id', 'in', fresh).where('status', '=', 'active').execute() : [];
  const units = fresh.length ? await tx.selectFrom('catalog_item_units').select(['item_id', 'unit', 'ratio', 'is_default_sale']).where('tenant_id', '=', tenantId).where('item_id', 'in', fresh).execute() : [];
  const prices = fresh.length ? await tx.selectFrom('catalog_prices as p').innerJoin('catalog_price_lists as l', (j) => j.onRef('l.tenant_id', '=', 'p.tenant_id').onRef('l.code', '=', 'p.price_list_code'))
    .select(['p.item_id', 'p.unit', 'p.price']).where('p.tenant_id', '=', tenantId).where('l.is_company', '=', true).where('p.item_id', 'in', fresh).execute() : [];
  return wants.map((w, i) => {
    const prev = w.lineKey ? old.get(w.lineKey) : undefined;
    if (prev && prev.itemId === w.itemId) return { ...prev, ...priceLine({ unitPrice: prev.unitPrice, unitQty: w.qty, unitRatio: prev.unitRatio, taxCode: prev.taxCode }) };
    const it = items.find((x) => x.item_id === w.itemId);
    if (!it) throw failure('VALIDATION_ERROR', 'Mặt hàng không còn bán.', { field: `lines.${i}.itemId` });
    const u = units.find((x) => x.item_id === w.itemId && x.is_default_sale) ?? units.find((x) => x.item_id === w.itemId && Number(x.ratio) === 1);
    const unit = u?.unit ?? it.base_unit;
    const p = prices.find((x) => x.item_id === w.itemId && x.unit === unit);
    if (!p) throw cakeError('CAKE_ITEM_NO_PRICE', `${it.name} chưa có giá bán của công ty.`, { field: `lines.${i}.itemId` });
    const unitRatio = Number(u?.ratio ?? 1), unitPrice = Number(p.price);
    return { lineKey: newUlid(), itemId: it.item_id, sku: it.sku, name: it.name, unit, unitRatio, unitPrice, taxCode: it.tax_code, ...priceLine({ unitPrice, unitQty: w.qty, unitRatio, taxCode: it.tax_code }) };
  });
}
