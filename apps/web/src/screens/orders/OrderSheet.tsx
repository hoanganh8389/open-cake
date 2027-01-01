// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-25 07:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-1 — sheet đơn mở từ hội thoại.
// [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-310: sheet "Chốt đơn" theo mockup đã duyệt: nút chính chốt đơn; món, người nhận, địa chỉ lấy sẵn từ đơn trước; tồn "Chưa biết tồn" khi chưa nối Kế toán.
import { useEffect } from 'react';
import { salesOrderConfirm, salesOrderList, salesOrderPrefill, salesOrderSave, quoteSave } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Btn, Ic, Sheet, cx } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../../app/QueryView.js';
import { ddmmyyyy, vnd } from '../../app/format.js';
import { StockBadge, useStock } from './parts.js';
import { field, type Kept, type Keep } from '../kept.js';
import { t } from '../../i18n/index.js';

export type CartLine = { lineKey?: string; itemId: string; name: string; sku: string; unit: string; price: number; qty: number };
const L = t.sales.sheet;

export function OrderSheet({ open, onClose, contactId, conversationId, name, cart, setCart, kept, keep, onInsert }: {
  open: boolean; onClose: () => void; contactId: string; conversationId: string; name: string; cart: CartLine[]; setCart: (c: CartLine[]) => void; kept: Kept; keep: Keep; onInsert: (text: string) => void;
}) {
  const save = useAction(salesOrderSave);
  const confirm = useAction(salesOrderConfirm);
  const quote = useAction(quoteSave);
  const list = useQueryAction(salesOrderList, { conversationId }, { enabled: open });
  const pre = useQueryAction(salesOrderPrefill, { contactId }, { enabled: open });
  const draft = list.data?.find((o) => o.status === 'draft' && o.contactId === contactId);
  // [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-427: phiếu soạn dở thuộc ngăn của khách đang mở.
  const [seed, setSeed] = field(kept, keep, 'seed', '');
  const [ship, setShip] = field(kept, keep, 'ship', { name, phone: '', address: '' });
  const [payment, setPayment] = field<'cod' | 'prepaid'>(kept, keep, 'payment', 'cod');
  const [fulfilment, setFulfilment] = field<'carrier' | 'pickup'>(kept, keep, 'shipping', 'carrier');
  const [shipFee, setShipFee] = field(kept, keep, 'shipFee', 0);
  const [note, setNote] = field(kept, keep, 'note', '');
  // nạp một lần cho mỗi bản nháp (đổi ở nơi khác ⇒ rev khác ⇒ nạp lại); món vừa bấm + được giữ thêm vào cuối
  const ready = open && list.data !== undefined && pre.data !== undefined;
  const want = draft ? `${draft.orderId}:${draft.rev}` : 'new';
  useEffect(() => {
    if (!ready || seed === want) return;
    const from = draft ? draft.lines.map((l) => ({ lineKey: l.lineKey, itemId: l.itemId, name: l.name, sku: l.sku, unit: l.unit, price: l.unitPrice, qty: l.unitQty }))
      : cart.length ? [] : pre.data!.lines;
    if (from.length) setCart([...from, ...cart.filter((c) => !from.some((f) => f.itemId === c.itemId))]);
    const to = draft?.shipTo ?? pre.data!.shipTo;
    if (to) setShip(to);
    if (draft) { setPayment(draft.payment); setFulfilment(draft.fulfilment); setShipFee(draft.shipFee); setNote(draft.note); }
    setSeed(want);
  }, [ready, want, seed]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ nạp khi đổi bản nháp
  const stock = useStock(cart.map((c) => c.itemId));
  const total = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const qty = (i: number, d: number) => setCart(cart.flatMap((c, j) => (j !== i ? [c] : c.qty + d > 0 ? [{ ...c, qty: c.qty + d }] : [])));
  const lines = () => cart.map((c) => ({ ...(c.lineKey ? { lineKey: c.lineKey } : {}), itemId: c.itemId, qty: c.qty }));
  const input = () => ({
    ...(draft ? { orderId: draft.orderId, expectedRev: draft.rev } : {}), contactId, conversationId, lines: lines(),
    ...(fulfilment === 'carrier' && ship.address.trim() && ship.phone.trim() ? { shipTo: ship } : {}), fulfilment, payment, shipFee, note,
  });
  const busy = save.isPending || confirm.isPending || quote.isPending || !ready;
  const reset = () => { setCart([]); setSeed(''); };
  const doSave = () => save.mutate(input());
  const doConfirm = () => save.mutate(input(), { onSuccess: (o) => confirm.mutate({ orderId: o.orderId, expectedRev: o.rev }, { onSuccess: () => { reset(); onClose(); } }) });
  const doQuote = () => quote.mutate({ contactId, conversationId, lines: cart.map((c) => ({ itemId: c.itemId, qty: c.qty })), note }, {
    onSuccess: (q) => { onInsert(L.quoteText(q.lines.map((l) => `${l.name} × ${l.unitQty}`).join(', '), vnd(q.total), ddmmyyyy(q.validUntil))); onClose(); },
  });
  const text = (label: string, value: string, set: (v: string) => void, tel?: boolean) => (
    <label className="col gap8"><span className="sm muted">{label}</span><input className="input sm" inputMode={tel ? 'tel' : undefined} value={value} onChange={(e) => set(e.target.value)} /></label>
  );
  const choice = <T extends string>(title: string, value: T, set: (v: T) => void, options: [T, string][]) => (
    <div className="col gap8"><div className="sm muted">{title}</div>
      {options.map(([k, label]) => <button type="button" key={k} className={cx('choice', value === k && 'on')} onClick={() => set(k)}><span className="dot" /><b>{label}</b></button>)}</div>
  );
  return (
    <Sheet open={open} onClose={onClose} wide icon={Ic.store} title={L.title(name)} sub={pre.data?.fromCode && !draft ? L.lastOrder(pre.data.fromCode) : undefined}
      footer={<><Btn onClick={onClose}>{L.close}</Btn><Btn out disabled={busy || !cart.length} onClick={doQuote}>{L.quote}</Btn>
        <Btn out disabled={busy || !cart.length} onClick={doSave}>{L.save}</Btn><Btn pri disabled={busy || !cart.length} onClick={doConfirm}>{L.confirm}</Btn></>}>
      {cart.length === 0 ? <div className="note">{L.empty}</div> : (
        <table className="tbl">
          <thead><tr><th>{L.items}</th><th>{L.qty}</th><th className="r">{L.price}</th><th>{L.stock}</th></tr></thead>
          <tbody>{cart.map((c, i) => (
            <tr key={c.itemId}>
              <td><b style={{ fontWeight: 500 }}>{c.name}</b><div className="xs subtle">{c.sku} · {c.unit}</div></td>
              <td><span className="qty"><button type="button" aria-label={L.remove} onClick={() => qty(i, -1)}>−</button><span>{c.qty}</span><button type="button" aria-label={L.add} onClick={() => qty(i, 1)}>+</button></span></td>
              <td className="r">{vnd(c.price)}</td>
              <td>{stock.data?.source === 'ketoan' ? <StockBadge available={stock.byItem.get(c.itemId)?.available} /> : <span className="xs subtle">{L.stockUnknown}</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <div className="row mt16" style={{ justifyContent: 'flex-end', gap: 24 }}><span className="muted">{L.total}</span><b style={{ fontSize: 20 }}>{vnd(total + shipFee)}</b></div>
      <div className="grid mt16" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {choice(L.payment, payment, setPayment, [['cod', L.cod], ['prepaid', L.prepaid]])}
        {choice(L.fulfilment, fulfilment, setFulfilment, [['carrier', L.carrier], ['pickup', L.pickup]])}
      </div>
      {fulfilment === 'carrier' && (
        <div className="grid mt16" style={{ gridTemplateColumns: '1fr 1fr 2fr', gap: 12 }}>
          {text(L.recipient, ship.name, (v) => setShip({ ...ship, name: v }))}
          {text(L.phone, ship.phone, (v) => setShip({ ...ship, phone: v }), true)}
          {text(L.address, ship.address, (v) => setShip({ ...ship, address: v }))}
        </div>
      )}
      <div className="grid mt16" style={{ gridTemplateColumns: '1fr 3fr', gap: 12 }}>
        {text(L.shipFee, shipFee ? String(shipFee) : '', (v) => setShipFee(Number(v.replace(/\D/g, '')) || 0), true)}
        {text(L.note, note, setNote)}
      </div>
      <ActionErrorNote error={save.error ?? confirm.error ?? quote.error} />
    </Sheet>
  );
}
