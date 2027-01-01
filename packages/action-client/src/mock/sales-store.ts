// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-419: kho và cách tính của đơn bán giả lập — CÙNG hàm thuần với máy chủ (bảng trạng thái, dòng giá, tiền, trả hàng). Số liệu là GIẢ LẬP.
import { allowedActs, CAKE_REASONS, orderMoney, priceLine, returnable, type CakeReason, type Quote, type SalesLine, type SalesOrder } from '@open-cake/contracts';
import { ApiError } from '../client.js';
import { iso, type Store } from './store.js';

export type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- input đã qua zod ở adapter
export type SalesStore = Store & { sales?: SalesOrder[]; quotes?: Quote[] };

export const fail = (reason: CakeReason, message?: string, extra: { field?: string } = {}) => {
  const r = CAKE_REASONS[reason];
  return new ApiError({ code: r.code, message: message ?? r.message, hint: r.hint, reason, ...extra });
};
export const missing = (message: string) => new ApiError({ code: 'NOT_FOUND', message });
export const sales = (s: SalesStore) => (s.sales ??= []);
export const quotes = (s: SalesStore) => (s.quotes ??= []);
export const ulid = (s: Store) => `01JDAQ${String(++s.seq).padStart(20, '0')}`;
export const today = (s: Store) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(s.now());

export const findOrder = (s: SalesStore, id: string) => {
  const o = sales(s).find((x) => x.orderId === id);
  if (!o) throw missing('Không tìm thấy đơn.');
  return o;
};

export function customer(s: Store, contactId: string) {
  const c = s.contacts.find((x) => x.contactId === contactId);
  if (!c) throw missing('Không tìm thấy khách.');
  const ph = s.identities.find((x) => x.contactId === contactId && x.channel === 'phone' && !x.validTo);
  const verified = ph?.confidence === 'proven';
  return { name: c.displayName, phone: ph?.externalId ?? null, partnerCode: verified ? ph!.externalId : `CAKE-${contactId}`, verified };
}

/** Khách và các khách đã ghép vào họ. */
export function family(s: Store, contactId: string): string[] {
  const all = new Set([contactId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of s.contacts) if (c.mergedInto && all.has(c.mergedInto) && !all.has(c.contactId)) { all.add(c.contactId); grew = true; }
  }
  return [...all];
}

export function priceWanted(s: Store, wants: { lineKey?: string; itemId: string; qty: number }[], keep: SalesLine[] = []): SalesLine[] {
  return wants.map((w, n) => {
    const prev = keep.find((l) => l.lineKey === w.lineKey && l.itemId === w.itemId);
    if (prev) return { ...prev, ...priceLine({ unitPrice: prev.unitPrice, unitQty: w.qty, unitRatio: prev.unitRatio, taxCode: prev.taxCode }) };
    const it = s.catalog.items.find((x) => x.itemId === w.itemId);
    if (!it || it.status !== 'active') throw new ApiError({ code: 'VALIDATION_ERROR', message: 'Mặt hàng không còn bán.', field: `lines.${n}.itemId` });
    const u = it.units.find((x) => x.isDefaultSale) ?? it.units.find((x) => x.ratio === 1);
    const unit = u?.unit ?? it.baseUnit;
    const p = s.catalog.prices.find((x) => x.itemId === w.itemId && x.priceListCode === 'CONGTY' && x.unit === unit);
    if (!p) throw fail('CAKE_ITEM_NO_PRICE', `${it.name} chưa có giá bán của công ty.`, { field: `lines.${n}.itemId` });
    const unitRatio = u?.ratio ?? 1;
    return { lineKey: ulid(s), itemId: it.itemId, sku: it.sku, name: it.name, unit, unitRatio, unitPrice: p.price, taxCode: it.taxCode, ...priceLine({ unitPrice: p.price, unitQty: w.qty, unitRatio, taxCode: it.taxCode }) };
  });
}

/** Tính lại tiền, việc làm được và mốc sửa sau mỗi lần ghi. */
export function settle(s: Store, o: SalesOrder, verb?: string, reason?: string): SalesOrder {
  const m = orderMoney(o, o.receipts, o.returns);
  const left = [...returnable(o.lines, o.returns).values()].reduce((a, x) => a + x.qty, 0);
  Object.assign(o, { payable: m.payable, paid: m.paid, due: m.due, codHeld: m.codHeld, moneyStatus: m.moneyStatus, updatedAt: iso(s.now()), allowed: allowedActs({ status: o.status, fulfilment: o.fulfilment, due: m.due, returnableQty: left }, () => true) });
  if (verb) o.history.push({ verb, at: iso(s.now()), by: 'user:7', reason: reason ?? null });
  return o;
}
