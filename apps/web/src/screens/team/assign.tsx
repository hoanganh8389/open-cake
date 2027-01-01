// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312: nút "Giữ: ai" ở đầu khung chat + bảng giao. Danh sách người nhận do máy chủ lọc (đang hoạt động, thấy kênh).
import { useState } from 'react';
import { conversationAssign, conversationAssignees, type Conversation } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Btn, Ic, Sheet, cx } from '@open-cake/ui-kit';
import { ActionErrorNote, QueryView } from '../../app/QueryView.js';
import { needPermission, useCan } from '../../app/permissions.js';
import { t } from '../../i18n/index.js';

const L = t.team.assign;

export function AssignButton({ conv }: { conv: Conversation }) {
  const [open, setOpen] = useState(false);
  const can = useCan('cake:inbox-lap');
  const people = useQueryAction(conversationAssignees, { conversationId: conv.conversationId });
  const assign = useAction(conversationAssign);
  const id = conv.assigneeUserId;
  const keeper = id ? people.data?.find((p) => p.userId === id)?.name ?? L.unknown(id) : null;
  const pick = (userId: string | null) => assign.mutate({ conversationId: conv.conversationId, userId }, { onSuccess: () => setOpen(false) });
  return (
    <>
      <Btn out sm data-cmd="assign" disabled={!can} title={can ? L.title : needPermission('cake:inbox-lap')} onClick={() => { assign.reset(); setOpen(true); }}><Ic.user />{keeper ? L.keeper(keeper) : L.nobody}</Btn>
      <Sheet open={open} onClose={() => setOpen(false)} icon={Ic.user} title={L.title} sub={L.sub}
        footer={id ? <Btn out disabled={assign.isPending} onClick={() => pick(null)}>{L.release}</Btn> : undefined}>
        <div onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
          <QueryView q={people} empty={{ title: L.empty, desc: L.emptyDesc }}>
            {(ps) => <>{ps.map((p, i) => (
              <button type="button" key={p.userId} autoFocus={i === 0} className={cx('pitem', p.userId === id && 'on')} style={{ width: '100%', textAlign: 'left' }} disabled={assign.isPending} onClick={() => pick(p.userId)}>
                <div><b>{p.name}</b> {p.me && <span className="xs subtle">{L.me}</span>}</div>
              </button>
            ))}</>}
          </QueryView>
          <ActionErrorNote error={assign.error} />
        </div>
      </Sheet>
    </>
  );
}
