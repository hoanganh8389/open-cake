// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-418/419: Contact 360 › Đơn: tổng theo đơn CRM, đơn bán, báo giá, rồi yêu cầu cũ (bản nháp cũ lập lại được thành đơn bán).
import { salesOrderJourney, salesOrderReorder, quoteAccept, quoteSend, type OrderRequest } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Badge, Btn, Card } from '@open-cake/ui-kit';
import { ActionErrorNote, QueryView } from '../../app/QueryView.js';
import { ddmmyyyy, vnd } from '../../app/format.js';
import { useCan } from '../../app/permissions.js';
import { t } from '../../i18n/index.js';
import { ContactOrders } from './ContactOrders.js';
import { SalesCard } from './SalesCard.js';

const L = t.sales.c360;

export function SalesJourney({ contactId, legacy }: { contactId: string; legacy: OrderRequest[] }) {
  const q = useQueryAction(salesOrderJourney, { contactId });
  const send = useAction(quoteSend), accept = useAction(quoteAccept), reorder = useAction(salesOrderReorder);
  const canOrder = useCan('cake:don-lap');
  return (
    <div className="col gap16">
      <QueryView q={q}>
        {(j) => (
          <>
            <div className="row wrap gap16"><b>{L.summary(j.totals.orderCount, vnd(j.totals.ordered), vnd(j.totals.paid))}</b>
              {j.totals.due > 0 && <Badge tone="warn">{L.due(vnd(j.totals.due))}</Badge>}{j.totals.due < 0 && <Badge tone="ok">{L.credit(vnd(-j.totals.due))}</Badge>}</div>
            {j.orders.length === 0 && <div className="muted">{L.none}</div>}
            {j.orders.map((o) => <SalesCard key={o.orderId} order={o} />)}
            {j.quotes.length > 0 && <h3 className="h3">{L.quotes}</h3>}
            {j.quotes.map((x) => (
              <Card key={x.quoteId}>
                <div className="row wrap gap8" style={{ alignItems: 'center' }}><b>{x.code}</b><Badge>{L.quoteStatus[x.status]}</Badge><span className="sm grow">{x.lines.map((l) => `${l.name} × ${l.unitQty}`).join(', ')} · {vnd(x.total)} · {L.until(ddmmyyyy(x.validUntil))}</span>
                  {canOrder && x.status === 'draft' && <Btn out sm disabled={send.isPending} onClick={() => send.mutate({ quoteId: x.quoteId })}>{L.markSent}</Btn>}
                  {canOrder && (x.status === 'draft' || x.status === 'sent') && <Btn pri sm disabled={accept.isPending} onClick={() => accept.mutate({ quoteId: x.quoteId })}>{L.accept}</Btn>}
                </div>
              </Card>
            ))}
          </>
        )}
      </QueryView>
      {legacy.length > 0 && (
        <>
          <h3 className="h3">{L.legacy}</h3>
          {canOrder && legacy.filter((o) => o.status === 'draft').map((o) => <div key={o.orderRequestId} className="row gap8"><span className="grow sm">{o.code}</span><Btn out sm disabled={reorder.isPending} onClick={() => reorder.mutate({ orderRequestId: o.orderRequestId })}>{L.fromRequest}</Btn></div>)}
          <ContactOrders orders={legacy} />
        </>
      )}
      <ActionErrorNote error={send.error ?? accept.error ?? reorder.error} />
    </div>
  );
}
