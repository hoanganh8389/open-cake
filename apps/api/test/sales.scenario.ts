// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:05 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-410/413…419: MỘT kịch bản đơn bán, chạy trên cả bộ giả lập lẫn máy chủ thật qua cùng hợp đồng.
import { appCatalog } from '@open-cake/contracts';
import type { ActionClient } from '@open-cake/action-client';
import { expect } from 'vitest';

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- dữ liệu đã kiểm theo hợp đồng ở client
const SHIP = { name: 'Chị Lan', phone: '0909123456', address: '12 Lê Lợi, Quận 1' };

export async function salesScenario(client: ActionClient, contactId: string, itemId: string) {
  const call = async (id: string, input: Any): Promise<Any> => (await client.call(appCatalog[id]!, input)).data as Any;
  const fails = async (id: string, input: Any, reason: string) => { await expect(call(id, input)).rejects.toMatchObject({ reason }); };
  const base = { contactId, lines: [{ itemId, qty: 2 }], fulfilment: 'carrier', payment: 'cod', shipFee: 30000, note: '' };

  // nháp → chốt thiếu địa chỉ → điền → chốt → mở lại → chốt
  const d = await call('cake.order.save', { ...base, channelCode: 'ZALO' });
  expect(d).toMatchObject({ status: 'draft', total: 780000, payable: 810000, paid: 0, ledgerStatus: 'not_configured', moneyStatus: 'unpaid' });
  expect(d.net + d.tax).toBe(780000);
  await fails('cake.order.save', { ...base }, 'CAKE_ORDER_DRAFT_EXISTS');
  await fails('cake.order.confirm', { orderId: d.orderId }, 'CAKE_ORDER_INCOMPLETE');
  const d2 = await call('cake.order.save', { ...base, orderId: d.orderId, expectedRev: d.rev, shipTo: SHIP, lines: [{ lineKey: d.lines[0].lineKey, itemId, qty: 3 }] });
  expect(d2.lines[0]).toMatchObject({ lineKey: d.lines[0].lineKey, unitQty: 3, gross: 1170000 });
  await fails('cake.order.confirm', { orderId: d.orderId, expectedRev: d.rev }, 'CAKE_ORDER_STALE');
  const c1 = await call('cake.order.confirm', { orderId: d.orderId, expectedRev: d2.rev });
  expect(c1).toMatchObject({ status: 'confirmed', due: 1200000, version: 1 });
  await fails('cake.order.deliver', { orderId: d.orderId }, 'CAKE_ORDER_TRANSITION');
  expect(await call('cake.order.reopen', { orderId: d.orderId })).toMatchObject({ status: 'draft', version: 2 });
  await call('cake.order.confirm', { orderId: d.orderId });

  // thu tiền: lời báo chưa phải tiền; thu quá bị chặn; thu một phần; bỏ phiếu ghi nhầm
  const claim = await call('cake.receipt.claim', { orderId: d.orderId, amount: 200000, note: 'khách nói đã chuyển' });
  expect(claim).toMatchObject({ paid: 0, due: 1200000 });
  await fails('cake.receipt.record', { orderId: d.orderId, amount: 1300000, method: 'TM' }, 'CAKE_ORDER_OVERPAID');
  const r1 = await call('cake.receipt.record', { orderId: d.orderId, amount: 200000, method: 'CK', claimId: claim.claims[0].claimId });
  expect(r1).toMatchObject({ paid: 200000, due: 1000000, moneyStatus: 'partial' });
  const r2 = await call('cake.receipt.record', { orderId: d.orderId, amount: 50000, method: 'TM' });
  const v = await call('cake.receipt.void', { orderId: d.orderId, receiptId: r2.receipts[1].receiptId, reason: 'ghi nhầm' });
  expect(v).toMatchObject({ paid: 200000, due: 1000000 });

  // giao: COD còn nằm ở hãng cho tới khi hãng nộp
  const s = await call('cake.order.hand-over', { orderId: d.orderId, carrier: 'GHN', trackingCode: 'VD1' });
  expect(s).toMatchObject({ status: 'shipping', codHeld: 1000000 });
  expect(s.soldAt).not.toBeNull();
  await fails('cake.order.cancel', { orderId: d.orderId, reason: 'đổi ý' }, 'CAKE_ORDER_TRANSITION');
  await call('cake.order.deliver', { orderId: d.orderId });
  const done = await call('cake.receipt.record', { orderId: d.orderId, amount: 1000000, method: 'CK', via: 'carrier' });
  expect(done).toMatchObject({ status: 'delivered', due: 0, codHeld: 0, moneyStatus: 'paid' });
  expect(done.allowed).toContain('return');

  // trả một phần rồi trả hết
  const key = done.lines[0].lineKey;
  await fails('cake.return.create', { orderId: d.orderId, lines: [{ lineKey: key, qty: 4 }], reason: 'lỗi' }, 'CAKE_RETURN_TOO_MANY');
  await fails('cake.return.create', { orderId: d.orderId, lines: [{ lineKey: key, qty: 1 }], reason: 'lỗi', refundMethod: 'TM', refundAmount: 5000000 }, 'CAKE_REFUND_TOO_MUCH');
  const p = await call('cake.return.create', { orderId: d.orderId, lines: [{ lineKey: key, qty: 1 }], reason: 'lỗi đường may', refundMethod: 'TM', refundAmount: 390000 });
  expect(p).toMatchObject({ status: 'delivered', paid: 810000, due: 0 });
  const all = await call('cake.return.create', { orderId: d.orderId, lines: [{ lineKey: key, qty: 2 }], reason: 'trả hết' });
  expect(all.status).toBe('returned');

  // báo giá → đơn: bấm hai lần vẫn một đơn, giữ giá đã báo
  const q = await call('cake.quote.save', { contactId, lines: [{ itemId, qty: 1 }], note: '' });
  expect(await call('cake.quote.send', { quoteId: q.quoteId })).toMatchObject({ status: 'sent', total: 390000 });
  const o1 = await call('cake.quote.accept', { quoteId: q.quoteId });
  const o2 = await call('cake.quote.accept', { quoteId: q.quoteId });
  expect(o2.orderId).toBe(o1.orderId);
  expect(o1).toMatchObject({ status: 'draft', sourceQuoteId: q.quoteId, total: 390000 });

  // giao hỏng; huỷ đơn đã thu phải nói tiền đi đâu
  await call('cake.order.save', { orderId: o1.orderId, contactId, lines: [{ lineKey: o1.lines[0].lineKey, itemId, qty: 1 }], shipTo: SHIP, channelCode: 'ZALO' });
  await call('cake.order.confirm', { orderId: o1.orderId });
  await call('cake.order.hand-over', { orderId: o1.orderId });
  const failed = await call('cake.order.fail-delivery', { orderId: o1.orderId, reason: 'không nghe máy' });
  expect(failed).toMatchObject({ status: 'returned', due: 0 });
  const again = await call('cake.order.reorder', { orderId: o1.orderId });
  expect(again).toMatchObject({ status: 'draft', total: 390000 });
  await call('cake.order.confirm', { orderId: again.orderId });
  await call('cake.receipt.record', { orderId: again.orderId, amount: 100000, method: 'TM' });
  await fails('cake.order.cancel', { orderId: again.orderId, reason: 'đổi ý' }, 'CAKE_ORDER_HAS_MONEY');
  const x = await call('cake.order.cancel', { orderId: again.orderId, reason: 'đổi ý', refundMethod: 'TM' });
  expect(x).toMatchObject({ status: 'cancelled', paid: 0 });

  const j = await call('cake.order.journey', { contactId });
  expect(j.orders).toHaveLength(3);
  expect(j.quotes).toHaveLength(1);
  // đơn trả hết mà chưa hoàn 810.000 đ: số âm = shop còn giữ tiền của khách
  expect(j.totals.due).toBe(-810000);
  expect(await call('cake.order.prefill', { contactId })).toMatchObject({ shipTo: SHIP, lines: [{ itemId, qty: 1 }] });
  return { first: d.orderId as string };
}
