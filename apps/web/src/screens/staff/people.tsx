// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-24 11:50 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-3/7 — tab Nhân viên — danh sách kiểu WordPress Users (mockup-nhan-vien).
// [2026-11-25 12:06 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — R-WEB-11: chữ hiển thị chuyển sang apps/web/src/i18n/vi/staff.ts.
// [2026-12-23 02:08 PM Võ Hoàng] S047-51 — bảng nhân viên sang DataGrid của lõi (PlainGrid): cùng bốn cột, bấm dòng mở sửa (trừ Chủ), người nghỉ mờ. (đóng góp)
import { useState } from 'react';
import { channelList, staffList, type Staff as StaffRow } from '@open-cake/contracts';
import { useQueryAction } from '@open-cake/action-client';
import { Badge, Btn, Ic, Search } from '@open-cake/ui-kit';
import { QueryView } from '../../app/QueryView.js';
import { needPermission, useCan } from '../../app/permissions.js';
import { useRoute } from '../../app/route.js';
import { EditSheet, InviteSheet } from './sheets.js';
import { useRoles } from './shared.js';
import { PlainGrid } from '../../app/grid.js';
import { t } from '../../i18n/index.js';

export function StaffTab() {
  const { query, setQuery } = useRoute();
  const list = useQueryAction(staffList, {});
  const accs = useQueryAction(channelList, {});
  const { roles, label } = useRoles();
  const [q, setQ] = useState('');
  const can = useCan('users:write');
  const f = query.get('role') ?? '';
  const xs = list.data ?? [];
  const rows = xs.filter((s) => (f === '' ? true : f === 'off' ? !s.active : s.active && s.role === f) && `${s.name} ${s.email}`.toLowerCase().includes(q.toLowerCase()));
  const accLabel = (id: string) => accs.data?.find((a) => a.channelAccountId === id)?.label ?? id;
  const sees = (s: StaffRow) => {
    if (!s.active) return <span className="subtle">—</span>;
    const all = roles.find((r) => r.key === s.role)?.permissions.includes('cake:all-inbox-xem');
    if (all) return <span className="muted">{t.staff.list.seesAll}</span>;
    return s.channelAccountIds.length ? <div className="row gap8" style={{ flexWrap: 'wrap' }}>{s.channelAccountIds.map((id) => <span key={id} className="chip">{accLabel(id)}</span>)}</div> : <span className="muted">{t.staff.list.seesAssigned}</span>;
  };
  const sel = xs.find((s) => s.userId === query.get('user'));
  const filters: [string, string, number][] = [['', t.staff.list.all, xs.length], ...roles.map((r): [string, string, number] => [r.key, r.label, xs.filter((s) => s.active && s.role === r.key).length]), ['off', t.staff.list.off, xs.filter((s) => !s.active).length]];
  return (
    <>
      <div className="row mb16"><h1 className="h1">{t.staff.list.title}</h1><span className="muted">{xs.length}</span><span className="grow" />
        <Search sm placeholder={t.staff.list.search} style={{ width: 280 }} value={q} onChange={setQ} />
        <Btn pri disabled={!can} title={can ? undefined : needPermission('users:write')} onClick={() => setQuery({ invite: 1 })}><Ic.plus />{t.staff.list.invite}</Btn></div>
      <div className="row gap8 sm mb16" style={{ flexWrap: 'wrap' }}>{filters.map(([k, l, n], i) => (
        <span key={k}>{i > 0 && <span className="subtle">| </span>}
          <button type="button" style={{ color: f === k ? 'var(--foreground)' : 'var(--primary)', fontWeight: f === k ? 600 : 400 }} onClick={() => setQuery({ role: k || null })}>{l} ({n})</button></span>
      ))}</div>
      <QueryView q={list} empty={{ title: t.staff.list.empty, when: () => rows.length === 0 }}>
        {() => (
          <PlainGrid rows={rows} rowKey={(s) => s.userId} storageKey="cake.staff.people" onRowClick={(s) => s.role !== 'owner' && setQuery({ user: s.userId })}
            rowClassName={(s) => [s.active ? '' : 'cake-row-dim', s.role === 'owner' ? 'cake-row-static' : ''].join(' ').trim()} columns={[
              { key: 'who', header: t.staff.list.col.who, value: (s) => s.name, render: (s) => <><b style={{ fontWeight: 500 }}>{s.name}</b><div className="xs subtle">{s.email}</div></> },
              { key: 'role', header: t.staff.list.col.role, value: (s) => label(s.role) },
              { key: 'sees', header: t.staff.list.col.sees, noExport: true, render: sees },
              { key: 'status', header: t.staff.list.col.status, value: (s) => s.active, render: (s) => (s.active ? <Badge tone="ok">{t.staff.list.active}</Badge> : <Badge>{t.staff.list.inactive}</Badge>) },
            ]} />
        )}
      </QueryView>
      <div className="xs subtle mt16">{t.staff.list.footA}<code>users:write</code>{t.staff.list.footB}</div>
      {sel && <EditSheet key={sel.userId} s={sel} roles={roles} onClose={() => setQuery({ user: null })} />}
      {query.get('invite') === '1' && <InviteSheet roles={roles} onClose={() => setQuery({ invite: null })} />}
    </>
  );
}

