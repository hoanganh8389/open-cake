// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-326: thẻ đơn trong hội thoại (và Contact 360): mã, mốc, Kế toán, "món · Tổng · Đã thu", một nút chính và "⋯" — nút nào hiện do máy chủ (allowed).
import { useState } from 'react';
import { salesOrderConfirm, salesOrderDeliver, salesOrderHandOver, salesOrderReopen, salesOrderReorder, type SalesOrder } from '@open-cake/contracts';
import { useAction } from '@open-cake/action-client';
import { Badge, Btn, Card } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../../app/QueryView.js';
import { vnd } from '../../app/format.js';
import { t } from '../../i18n/index.js';
import { PaymentSheet, ReasonSheet, ReturnSheet, ShipSheet } from './sales-sheets.js';

const L = t.sales;
const TONE: Record<string, string> = { draft: '', confirmed: 'pri', shipping: 'warn', delivered: 'ok', returned: 'warn', cancelled: 'err' };
const ORDER = ['confirm', 'hand-over', 'deliver', 'receipt', 'return', 'fail-delivery', 'save', 'reopen', 'cancel', 'reorder'] as const;
type Sheets = 'pay' | 'return' | 'cancel' | 'fail-delivery' | 'ship';

export function SalesCard({ order: o, onEdit, onInsert }: { order: SalesOrder; onEdit?: () => void; onInsert?: (text: string) => void }) {
  const confirm = useAction(salesOrderConfirm), hand = useAction(salesOrderHandOver), deliver = useAction(salesOrderDeliver), reopen = useAction(salesOrderReopen), reorder = useAction(salesOrderReorder);
  const [sheet, setSheet] = useState<Sheets | null>(null);
  const [more, setMore] = useState(false);
  // sửa nháp chỉ làm được ở chỗ có phiếu soạn (hội thoại)
  const acts = ORDER.filter((a) => o.allowed.includes(a) && (a !== 'save' && a !== 'reopen' ? true : !!onEdit));
  const at = { orderId: o.orderId, expectedRev: o.rev };
  const pickup = o.fulfilment === 'pickup';
  const run = (a: (typeof ORDER)[number]) => {
    if (a === 'confirm') confirm.mutate(at);
    else if (a === 'hand-over') { if (pickup) hand.mutate(at); else setSheet('ship'); }
    else if (a === 'deliver') deliver.mutate(at);
    else if (a === 'receipt') setSheet('pay');
    else if (a === 'return') setSheet('return');
    else if (a === 'cancel' || a === 'fail-delivery') setSheet(a);
    else if (a === 'save') onEdit!();
    else if (a === 'reopen') reopen.mutate(at, { onSuccess: () => onEdit!() });
    else reorder.mutate({ orderId: o.orderId });
  };
  const label = (a: string) => (a === 'hand-over' && pickup ? L.card.act.pickup! : a === 'cancel' && o.status === 'draft' ? L.card.discard : L.card.act[a]!);
  const busy = confirm.isPending || hand.isPending || deliver.isPending || reopen.isPending || reorder.isPending;
  const claim = o.claims.find((c) => !c.receiptId);
  const names = o.lines.map((l) => `${l.name} × ${l.unitQty}`).join(', ');
  return (
    <Card style={{ alignSelf: 'stretch', flex: 'none' }}>
      <div className="row wrap gap8" style={{ alignItems: 'center' }}>
        <b>{o.code}</b><Badge tone={TONE[o.status]}>{L.status[o.status]}</Badge>
        {o.status !== 'draft' && o.status !== 'cancelled' && <Badge tone={o.moneyStatus === 'paid' ? 'ok' : 'warn'}>{L.money[o.moneyStatus]}</Badge>}
        <Badge tone="out">{L.notLinked}</Badge>
      </div>
      <div className="sm mt8">{L.card.items(names, vnd(o.payable || o.total), vnd(o.paid))}</div>
      {o.codHeld > 0 && <div className="xs subtle mt8">{L.card.codHeld(vnd(o.codHeld))}</div>}
      {claim && <div className="xs mt8" style={{ color: 'var(--warning)' }}>{L.card.claimed(vnd(claim.amount))}</div>}
      {acts.length > 0 && (
        <div className="row wrap gap8 mt8">
          <Btn pri sm disabled={busy} onClick={() => run(acts[0]!)}>{label(acts[0]!)}</Btn>
          {acts.length > 1 && <Btn ghost sm aria-expanded={more} aria-label={L.card.more} title={L.card.more} onClick={() => setMore(!more)}>⋯</Btn>}
          {more && acts.slice(1).map((a) => <Btn key={a} out sm disabled={busy} onClick={() => run(a)}>{label(a)}</Btn>)}
        </div>
      )}
      <ActionErrorNote error={confirm.error ?? hand.error ?? deliver.error ?? reopen.error ?? reorder.error} />
      {sheet === 'pay' && <PaymentSheet order={o} onClose={() => setSheet(null)} onInsert={onInsert} />}
      {sheet === 'return' && <ReturnSheet order={o} onClose={() => setSheet(null)} />}
      {(sheet === 'cancel' || sheet === 'fail-delivery') && <ReasonSheet order={o} kind={sheet} onClose={() => setSheet(null)} />}
      {sheet === 'ship' && <ShipSheet order={o} onClose={() => setSheet(null)} />}
    </Card>
  );
}
