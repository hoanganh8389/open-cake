// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-314 / S020-315: phần "làm chung" của ô soạn — mốc tin đã xem, báo đang soạn, giá trị điền vào tin mẫu.
import { useEffect, useRef, useState } from 'react';
import { conversationAssignees, conversationPresence, type Conversation, type OrderRequest, type TemplateValues } from '@open-cake/contracts';
import { ApiError, useActionClient, useQueryAction } from '@open-cake/action-client';
import { vnd } from '../../app/format.js';
import { field, type Kept, type Keep } from '../kept.js';

const PING_MS = 4000;
const IDLE_MS = 5000;

/**
 * Tin mới nhất người soạn đã thấy. Ô còn trống ⇒ đi theo tin mới nhất; đã gõ chữ ⇒ đứng yên, để máy chủ biết có ai trả lời chen vào.
 * Bị chặn vì trùng ⇒ tải lại tin rồi lấy mốc mới: người soạn đọc xong bấm Gửi lần nữa là đi.
 */
export function useSeenBaseline(kept: Kept, keep: Keep, text: string, latest: string | undefined, reload: () => Promise<string | undefined>) {
  const [seen, setSeen] = field<string | undefined>(kept, keep, 'seen', undefined);
  useEffect(() => { if ((!text.trim() || !seen) && latest && seen !== latest) setSeen(latest); }, [text, latest, seen]); // eslint-disable-line react-hooks/exhaustive-deps
  const onSendError = (e: unknown) => {
    if (e instanceof ApiError && e.reason === 'CAKE_REPLY_COLLISION') void reload().then((id) => { if (id) setSeen(id); });
  };
  return { seen, onSendError };
}

/** Báo "đang soạn" khi vừa gõ (ngừng gõ 5 giây là thôi) và đọc ai khác đang soạn hội thoại này. */
export function usePresence(conversationId: string) {
  const client = useActionClient();
  const [typing, setTyping] = useState(false);
  const [others, setOthers] = useState<string[]>([]);
  const idle = useRef<ReturnType<typeof setTimeout>>();
  const touch = (text: string) => {
    clearTimeout(idle.current);
    setTyping(!!text.trim());
    if (text.trim()) idle.current = setTimeout(() => setTyping(false), IDLE_MS);
  };
  useEffect(() => () => clearTimeout(idle.current), []);
  useEffect(() => {
    let on = true;
    const ping = () => client.call(conversationPresence, { conversationId, typing }).then((r) => { if (on) setOthers(r.data.map((p) => p.name)); }, () => {}); // lỗi mạng: lượt sau thử lại
    void ping();
    const h = setInterval(ping, PING_MS);
    return () => { on = false; clearInterval(h); };
  }, [client, conversationId, typing]);
  return { others, touch };
}

/** {ten_khach} {ten_nhan_vien} {so_don} {tong_tien} của hội thoại đang mở. Nhóm không có "một khách" ⇒ để thiếu, nhân viên tự điền. */
export function useTemplateValues(conv: Conversation, orders: readonly OrderRequest[]): TemplateValues {
  const people = useQueryAction(conversationAssignees, { conversationId: conv.conversationId });
  const last = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'rejected' && o.status !== 'expired').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  return {
    ten_khach: conv.kind === 'group_thread' ? null : conv.title,
    ten_nhan_vien: people.data?.find((p) => p.me)?.name,
    so_don: last ? last.orderRef ?? last.code : null,
    tong_tien: last ? vnd(last.total) : null,
  };
}
