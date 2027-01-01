// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-25 07:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-5 — Contact 360 › Đơn: mỗi yêu cầu một thẻ; nháp thì huỷ được. Đọc bằng tham chiếu, không lưu đơn bán.
// [2027-01-01 02:39 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: bốn bước của cửa hàng đã gỡ; yêu cầu cũ hiện lịch sử từng dòng (kèm mã ở cửa hàng).
import { orderRequestCancel, type OrderRequest } from '@open-cake/contracts';
import { useAction } from '@open-cake/action-client';
import { Badge, Btn, Card } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../../app/QueryView.js';
import { vnd } from '../../app/format.js';
import { useCan } from '../../app/permissions.js';
import { t } from '../../i18n/index.js';
import { OrderSysLine } from './parts.js';

const L = t.orders;
const TONE: Record<string, string> = { pending: 'warn', confirmed: 'pri', shipped: 'pri', delivered: 'ok', rejected: 'err', expired: 'err', cancelled: '', returned: 'warn', draft: '' };
function OrderCard({ o }: { o: OrderRequest }) {
  const cancel = useAction(orderRequestCancel);
  const canOrder = useCan('cake:don-lap');
  return (
    <Card>
      <div className="row gap16" style={{ alignItems: 'center' }}>
        <b>{o.code}</b><Badge tone={TONE[o.status]}>{L.status[o.status] ?? o.status}</Badge>
        {o.sendState === 'queued' && <span className="xs subtle">{L.queued}</span>}
        <span className="grow" />
        <span className="sm muted">
          {o.status === 'rejected' && o.rejectReason ? o.rejectReason : L.c360.summary(o.lines.length, vnd(o.total), o.payment === 'cod')}
        </span>
        {canOrder && o.status === 'draft' && <Btn out sm disabled={cancel.isPending} onClick={() => cancel.mutate({ orderRequestId: o.orderRequestId, reason: '' })}>{L.c360.cancel}</Btn>}
      </div>
      {o.legacyClosedAt && ( // [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401
        <div className="xs subtle mt8">{L.legacy.closed}{o.status === 'pending' ? ` · ${L.legacy.askStore(o.posRef)}` : ['confirmed', 'shipped'].includes(o.status) ? ` · ${L.legacy.followAtStore}` : ''}</div>
      )}
      {o.events.length > 0 && ( // [2027-01-01 02:39 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: lịch sử đọc được
        <div className="col gap8 mt8">
          {o.posRef && <div className="xs subtle">{L.legacy.posRef}: {o.posRef}{o.orderRef ? ` · ${o.orderRef}` : ''}</div>}
          {o.events.map((e) => <OrderSysLine key={`${e.type}-${e.at}`} o={o} e={e} />)}
        </div>
      )}
      <ActionErrorNote error={cancel.error} />
    </Card>
  );
}

export function ContactOrders({ orders }: { orders: OrderRequest[] }) {
  if (!orders.length) return <div className="muted">{L.c360.none}</div>;
  return (
    <div className="col gap16">
      {orders.map((o) => <OrderCard key={o.orderRequestId} o={o} />)}
      <div className="xs subtle">{L.c360.footnote}</div>
    </div>
  );
}
