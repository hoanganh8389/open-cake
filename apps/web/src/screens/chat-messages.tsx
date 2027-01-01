// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 12:32 PM Johnny Chu - Chu Hoàng Anh] PHASE-020 — tách dòng thời gian của khung chat khỏi InboxChat.tsx (R-WEB-14: tệp < 200 dòng).
import { type Message, type Note, type OrderRequest, type SalesOrder } from '@open-cake/contracts';
import { ChannelAvatar, cx } from '@open-cake/ui-kit';
import { MessageFiles } from './message-files.js'; // [2027-01-01 11:10 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-204
import { MessageActions } from './message-actions.js'; // [2026-11-26 08:46 PM Johnny Chu - Chu Hoàng Anh] KN K2b-3
import { hhmm } from '../app/format.js';
import { t } from '../i18n/index.js';

export type Row = { at: string; m?: Message; n?: Note; o?: OrderRequest; e?: OrderRequest['events'][number]; so?: SalesOrder };
/** Tin + bước đơn + ghi chú theo thời gian; bước cũ hơn tin cũ nhất đang tải thì chờ cuộn lên mới hiện. */
export const interleave = (ms: Message[], os: OrderRequest[], sales: SalesOrder[], notes: Note[]): Row[] => {
  const ms0 = ms[0] ? Date.parse(ms[0].at) : 0; // so THỜI ĐIỂM, không so chuỗi (tin có thể ghi +07:00, sự kiện ghi Z)
  // [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: dòng đóng yêu cầu chỉ hiện cho yêu cầu còn phải hỏi cửa hàng.
  const ev = os.flatMap((o) => o.events.filter((e) => Date.parse(e.at) >= ms0 && (e.type !== 'cake.legacy-closed' || o.status === 'pending')).map((e) => ({ at: e.at, o, e })));
  // [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-326: thẻ đơn nằm đúng lúc lập; đơn còn dở thì luôn hiện dù cũ hơn trang tin đang tải.
  const cards = sales.filter((o) => Date.parse(o.createdAt) >= ms0 || ['draft', 'confirmed', 'shipping'].includes(o.status)).map((o) => ({ at: o.createdAt, so: o }));
  const ns = notes.filter((n) => Date.parse(n.at) >= ms0).map((n) => ({ at: n.at, n })); // [2027-01-01 11:01 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311
  return [...ms.map((m) => ({ at: m.at, m })), ...ev, ...cards, ...ns].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
};

// [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3 — tin lỗi / chưa rõ đã gửi ⇒ nút Gửi lại (tin MỚI, khoá mới — nhân viên quyết, máy không tự gửi lại; R-CAKE-SEND-2).
/** [2026-11-26 08:35 PM Johnny Chu - Chu Hoàng Anh] KN K2b-2 — @nhắc tô màu theo vị trí ký tự (kênh gửi pos / len). */
function withMentions(text: string, ms: Message['mentions']) {
  if (!ms?.length) return text;
  const out: (string | JSX.Element)[] = [];
  let i = 0;
  for (const [k, x] of [...ms].sort((a, b) => a.pos - b.pos).entries()) {
    if (x.pos < i || x.pos + x.len > text.length) continue;
    out.push(text.slice(i, x.pos), <span key={k} className="ment">{text.slice(x.pos, x.pos + x.len)}</span>);
    i = x.pos + x.len;
  }
  return [...out, text.slice(i)];
}

export function Bubble({ m, name, group, onResend }: { m: Message; name: string; group?: boolean; onResend?: (m: Message) => void }) {
  return (
    <div className={cx('dmsg', m.direction === 'out' && 'out')}>
      {m.direction === 'in' && <ChannelAvatar src={m.sender?.avatarRef} name={m.sender?.name ?? name} size={40} />}
      <div>
      {group && m.direction === 'in' && m.sender && <div className="snd">{m.sender.name}</div>}
      {m.revokedAt ? <div className="bb revoked">{t.inbox.chat.revoked}<span className="ts">{hhmm(m.at)}</span></div> : (
        <div className="bb">
          {m.quote && <div className="quote"><b>{t.inbox.chat.quoteLabel}</b><div>{m.quote.text}</div></div>}<MessageFiles m={m} />{withMentions(m.text, m.mentions)}
          <span className="ts">{hhmm(m.at)}{m.direction === 'out' && m.delivery && m.delivery !== 'sent' ? ` · ${t.inbox.chat.delivery[m.delivery] ?? m.delivery}` : ''}
            {onResend && m.direction === 'out' && (m.delivery === 'failed' || m.delivery === 'unknown') && <> · <button type="button" className="link" onClick={() => onResend(m)}>{t.inbox.chat.resend}</button></>}</span>
          {m.reaction && <span className="re" style={m.direction === 'out' ? { left: 8 } : { right: 16 }}>{m.reaction}</span>}
        </div>
      )}
      <MessageActions m={m} />
      </div>
    </div>
  );
}
