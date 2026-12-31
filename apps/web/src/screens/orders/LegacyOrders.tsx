// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: Cài đặt › Yêu cầu cũ cần kiểm với cửa hàng (đóng khi đang chờ). Không có gì thì không hiện.
import { orderRequestList } from '@open-cake/contracts';
import { useQueryAction } from '@open-cake/action-client';
import { Btn } from '@open-cake/ui-kit';
import { vnd } from '../../app/format.js';
import { useCan } from '../../app/permissions.js';
import { go } from '../../app/route.js';
import { t } from '../../i18n/index.js';

const L = t.orders.legacy;

export function LegacyOrders() {
  const can = useCan('cake:don-xem');
  const q = useQueryAction(orderRequestList, { legacyPending: true }, { enabled: can });
  if (!q.data?.length) return null;
  return (
    <section className="mb24" style={{ maxWidth: 880 }}>
      <h3 className="h3 mb16">{L.title}</h3>
      <div className="note warn mb16">{L.note}</div>
      <table className="tbl">
        <thead><tr><th>{L.code}</th><th>{L.customer}</th><th className="r">{L.total}</th><th>{L.sentState}</th><th>{L.posRef}</th><th /></tr></thead>
        <tbody>{q.data.map((o) => (
          <tr key={o.orderRequestId}>
            <td><b>{o.code}</b></td><td>{o.customer.name}{o.customer.phone && ` · ${o.customer.phone}`}</td><td className="r">{vnd(o.total)}</td>
            <td>{o.sendState === 'sent' ? L.sent : L.queued}</td><td>{o.posRef ?? '—'}</td>
            <td><Btn out sm onClick={() => go(`contacts/${o.contactId}`, { tab: 'orders' })}>{L.open}</Btn></td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}
