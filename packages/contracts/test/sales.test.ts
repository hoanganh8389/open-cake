// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-410/412: bảng trạng thái, dòng giá và tiền bằng vector.
import { describe, expect, it } from 'vitest';
import { allowedActs, nextOrderStatus, ORDER_COMMANDS, orderMoney, priceLine, returnLines, SALES_ORDER_STATUSES, sumLines } from '../src/index.js';

describe('bảng trạng thái đơn bán', () => {
  it('S020-410 chỉ các cặp trong bảng là đi được', () => {
    const table = SALES_ORDER_STATUSES.flatMap((s) => ORDER_COMMANDS.filter((c) => nextOrderStatus(s, c)).map((c) => `${s}.${c}>${nextOrderStatus(s, c)}`));
    expect(table.sort()).toEqual([
      'confirmed.cancel>cancelled', 'confirmed.hand-over>shipping', 'confirmed.pickup>delivered', 'confirmed.reopen>draft',
      'delivered.return-all>returned', 'draft.cancel>cancelled', 'draft.confirm>confirmed', 'draft.save>draft', 'shipping.deliver>delivered', 'shipping.fail-delivery>returned',
    ]);
  });
  it('S020-413 việc làm được = bảng trạng thái ∩ quyền ∩ tiền', () => {
    const o = { status: 'delivered', fulfilment: 'carrier', due: 0, returnableQty: 2 } as const;
    expect(allowedActs(o, () => true)).toEqual(['return', 'reorder']);
    expect(allowedActs(o, (p) => p !== 'cake:don-tra')).toEqual(['reorder']);
    expect(allowedActs({ ...o, status: 'confirmed', due: 10 }, () => false)).toEqual([]);
  });
});

describe('dòng giá và tiền', () => {
  it.each([
    [{ unitPrice: 390000, unitQty: 2, unitRatio: 1, taxCode: '8' }, { qtyBase: 2, gross: 780000, net: 722222, tax: 57778 }],
    [{ unitPrice: 100000, unitQty: 1, unitRatio: 12, taxCode: '10' }, { qtyBase: 12, gross: 100000, net: 90909, tax: 9091 }],
    [{ unitPrice: 15000, unitQty: 0.5, unitRatio: 1, taxCode: 'KCT' }, { qtyBase: 0.5, gross: 7500, net: 7500, tax: 0 }],
  ] as const)('S020-412 giá đã gồm thuế: %o', (input, want) => {
    const l = priceLine(input);
    expect(l).toMatchObject(want);
    expect(l.net + l.tax).toBe(l.gross);
    expect(sumLines([l, l]).total).toBe(want.gross * 2);
  });

  const order = { status: 'confirmed', total: 1000, shipFee: 30, payment: 'cod' } as const;
  it('S020-414 phiếu đã bỏ không tính; còn thiếu = phải trả − đã thu + đã hoàn', () => {
    expect(orderMoney(order, [{ amount: 500, voidedAt: null }, { amount: 100, voidedAt: 'x' }], [])).toMatchObject({ payable: 1030, paid: 500, due: 530, moneyStatus: 'partial' });
    expect(orderMoney({ ...order, status: 'shipping' }, [], [])).toMatchObject({ codHeld: 1030 });
  });
  it('S020-415 trả theo phần, phần cuối nhận số lẻ; quá số bán ⇒ null', () => {
    const lines = [{ lineKey: 'a', unitQty: 3, gross: 100 }];
    const first = returnLines(lines, [], [{ lineKey: 'a', qty: 1 }])!;
    expect(first[0]!.gross).toBe(33.33);
    const rest = returnLines(lines, [{ refundAmount: 0, lines: first }], [{ lineKey: 'a', qty: 2 }])!;
    expect(rest[0]!.gross).toBe(66.67);
    expect(returnLines(lines, [], [{ lineKey: 'a', qty: 4 }])).toBeNull();
  });
});
