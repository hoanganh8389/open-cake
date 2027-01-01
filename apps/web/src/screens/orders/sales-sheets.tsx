// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-326/414/415: các sheet thu tiền, trả hàng, huỷ / giao hỏng, giao hàng. Mọi ghi đi qua sheet, lỗi hiện tại chỗ.
import { useState } from 'react';
import { salesOrderCancel, salesOrderFailDelivery, salesOrderHandOver, salesClaimRecord, salesReceiptRecord, salesReceiptVoid, returnable, salesReturnCreate, type SalesOrder } from '@open-cake/contracts';
import { useAction } from '@open-cake/action-client';
import { Btn, Ic, Sheet, cx } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../../app/QueryView.js';
import { vnd } from '../../app/format.js';
import { t } from '../../i18n/index.js';

const L = t.sales;
type P = { order: SalesOrder; onClose: () => void };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const digits = (v: string) => Number(v.replace(/\D/g, '')) || 0;
const Choices = <T extends string>({ value, set, options }: { value: T | ''; set: (v: T) => void; options: [T, string][] }) => (
  <div className="col gap8">{options.map(([k, label]) => <button type="button" key={k} className={cx('choice', value === k && 'on')} onClick={() => set(k)}><span className="dot" /><b>{label}</b></button>)}</div>
);
const Field = ({ label, value, set, type }: { label: string; value: string; set: (v: string) => void; type?: string }) => (
  <label className="col gap8 mt16"><span className="sm muted">{label}</span><input className="input sm" type={type} value={value} onChange={(e) => set(e.target.value)} /></label>
);

export function PaymentSheet({ order, onClose, onInsert }: P & { onInsert?: (text: string) => void }) {
  const record = useAction(salesReceiptRecord), claim = useAction(salesClaimRecord), voided = useAction(salesReceiptVoid);
  const [amount, setAmount] = useState(String(Math.max(order.due, 0)));
  const [how, setHow] = useState<'TM' | 'CK' | 'carrier'>('TM');
  const [date, setDate] = useState(today);
  const value = Number(amount) || 0;
  const pending = order.claims.find((c) => !c.receiptId);
  const busy = record.isPending || claim.isPending;
  const submit = () => record.mutate({ orderId: order.orderId, expectedRev: order.rev, amount: value, method: how === 'TM' ? 'TM' : 'CK', via: how === 'carrier' ? 'carrier' : 'direct', businessDate: date, ...(pending ? { claimId: pending.claimId } : {}) }, {
    onSuccess: (o) => { onInsert?.(L.pay.message(o.code, vnd(value), vnd(Math.max(o.due, 0)))); onClose(); },
  });
  return (
    <Sheet open onClose={onClose} icon={Ic.note} title={L.pay.title(order.code)} sub={L.pay.due(vnd(Math.max(order.due, 0)))}
      footer={<><Btn onClick={onClose}>{L.reason.close}</Btn>
        <Btn out disabled={busy || !value} onClick={() => claim.mutate({ orderId: order.orderId, amount: value, note: '' }, { onSuccess: onClose })}>{L.pay.claim}</Btn>
        <Btn pri disabled={busy || !value || !order.allowed.includes('receipt')} onClick={submit}>{L.pay.submit(vnd(value))}</Btn></>}>
      {pending && <div className="note warn sm">{L.card.claimed(vnd(pending.amount))}</div>}
      <Field label={L.pay.amount} value={amount} set={(v) => setAmount(String(digits(v)))} />
      <div className="sm muted mt16">{L.pay.method}</div>
      <Choices value={how} set={setHow} options={[['TM', L.pay.cash], ['CK', L.pay.bank], ['carrier', L.pay.carrier]]} />
      <Field label={L.pay.date} value={date} set={setDate} type="date" />
      {order.receipts.some((r) => !r.voidedAt) && <div className="sm muted mt16">{L.pay.receipts}</div>}
      {order.receipts.filter((r) => !r.voidedAt).map((r) => (
        <div key={r.receiptId} className="row gap8 mt8"><span className="grow">{vnd(r.amount)}</span><Btn ghost sm disabled={voided.isPending} onClick={() => voided.mutate({ orderId: order.orderId, receiptId: r.receiptId, reason: L.pay.voidReason })}>{L.pay.void}</Btn></div>
      ))}
      <div className="note mt16">{L.pay.note}</div>
      <ActionErrorNote error={record.error ?? claim.error ?? voided.error} />
    </Sheet>
  );
}

export function ReturnSheet({ order, onClose }: P) {
  const create = useAction(salesReturnCreate);
  const left = returnable(order.lines, order.returns);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState<'none' | 'TM' | 'CK' | 'credit'>('none');
  const [amount, setAmount] = useState('');
  const lines = order.lines.map((l) => ({ lineKey: l.lineKey, qty: Number(qty[l.lineKey] ?? 0) })).filter((l) => l.qty > 0);
  const gross = lines.reduce((s, x) => s + order.lines.find((l) => l.lineKey === x.lineKey)!.unitPrice * x.qty, 0);
  const money = refund === 'TM' || refund === 'CK' ? (amount === '' ? Math.min(gross, order.paid) : Number(amount)) : 0;
  return (
    <Sheet open onClose={onClose} icon={Ic.note} title={L.ret.title(order.code)}
      footer={<><Btn onClick={onClose}>{L.reason.close}</Btn><Btn pri disabled={create.isPending || !lines.length || !reason.trim()} onClick={() => create.mutate({ orderId: order.orderId, expectedRev: order.rev, lines, reason, refundMethod: refund, refundAmount: money }, { onSuccess: onClose })}>{L.ret.submit}</Btn></>}>
      <div className="sm muted">{L.ret.item}</div>
      {order.lines.filter((l) => (left.get(l.lineKey)?.qty ?? 0) > 0).map((l) => (
        <div key={l.lineKey} className="row gap8 mt8"><span className="grow">{l.name} <span className="xs subtle">{L.ret.left(left.get(l.lineKey)!.qty)}</span></span>
          <input className="input sm" style={{ width: 90 }} inputMode="numeric" aria-label={`${L.ret.qty} ${l.name}`} value={qty[l.lineKey] ?? ''} onChange={(e) => setQty({ ...qty, [l.lineKey]: e.target.value.replace(/[^\d.]/g, '') })} /></div>
      ))}
      <Field label={L.ret.reason} value={reason} set={setReason} />
      <div className="sm muted mt16">{L.ret.refund}</div>
      <Choices value={refund} set={setRefund} options={[['none', L.ret.none], ['TM', L.ret.cash], ['CK', L.ret.bank], ['credit', L.ret.credit]]} />
      {(refund === 'TM' || refund === 'CK') && <Field label={L.ret.refundAmount} value={amount === '' ? String(money) : amount} set={(v) => setAmount(String(digits(v)))} />}
      <ActionErrorNote error={create.error} />
    </Sheet>
  );
}

export function ReasonSheet({ order, onClose, kind }: P & { kind: 'cancel' | 'fail-delivery' }) {
  const cancel = useAction(salesOrderCancel), fail = useAction(salesOrderFailDelivery);
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState<'TM' | 'CK' | 'credit' | ''>('');
  const needsRefund = order.paid > 0;
  const input = { orderId: order.orderId, expectedRev: order.rev, reason, ...(refund ? { refundMethod: refund } : {}) };
  const submit = () => (kind === 'cancel' ? cancel : fail).mutate(input, { onSuccess: onClose });
  return (
    <Sheet open onClose={onClose} icon={Ic.note} title={kind === 'cancel' ? L.reason.cancel(order.code) : L.reason.fail(order.code)}
      footer={<><Btn onClick={onClose}>{L.reason.close}</Btn><Btn pri disabled={cancel.isPending || fail.isPending || !reason.trim() || (needsRefund && !refund)} onClick={submit}>{kind === 'cancel' ? L.reason.submitCancel : L.reason.submitFail}</Btn></>}>
      <Field label={L.reason.label} value={reason} set={setReason} />
      {needsRefund && <><div className="sm muted mt16">{L.reason.paid(vnd(order.paid))}</div><Choices value={refund} set={setRefund} options={[['TM', L.ret.cash], ['CK', L.ret.bank], ['credit', L.ret.credit]]} /></>}
      <ActionErrorNote error={cancel.error ?? fail.error} />
    </Sheet>
  );
}

export function ShipSheet({ order, onClose }: P) {
  const hand = useAction(salesOrderHandOver);
  const [carrier, setCarrier] = useState(order.carrier ?? '');
  const [code, setCode] = useState('');
  return (
    <Sheet open onClose={onClose} icon={Ic.truck} title={L.ship.title(order.code)}
      footer={<><Btn onClick={onClose}>{L.reason.close}</Btn><Btn pri disabled={hand.isPending} onClick={() => hand.mutate({ orderId: order.orderId, expectedRev: order.rev, ...(carrier.trim() ? { carrier } : {}), ...(code.trim() ? { trackingCode: code } : {}) }, { onSuccess: onClose })}>{L.ship.submit}</Btn></>}>
      <Field label={L.ship.carrier} value={carrier} set={setCarrier} />
      <Field label={L.ship.code} value={code} set={setCode} />
      <ActionErrorNote error={hand.error} />
    </Sheet>
  );
}
