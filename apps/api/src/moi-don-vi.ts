// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:43 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: mọi câu hỏi "đơn vị nào có việc" của vòng nền đi qua MỘT tệp.
//   Lõi ≥ 0.9.18 đóng RLS khi thiếu đơn vị: đọc trần ngoài yêu cầu ra 0 dòng, không báo lỗi. Phạm vi hệ thống ở đây CHỈ ĐỌC mã đơn vị và khoá dòng;
//   xử lý từng việc chạy trong đơn vị của nó (withTenant).
import { db } from '@bizcity/platform/db/client';
import { registerSystemScopeReason, withSystemScope } from '@bizcity/platform/core/security/system-scope';

const DUE_WORK = registerSystemScopeReason('app:cake.due-work');

/** Lệnh ra kênh còn chờ gửi và đã đến hạn, của mọi đơn vị. */
export function dueChannelCommands(limit: number): Promise<{ tenant_id: string; command_key: string }[]> {
  return withSystemScope(db, DUE_WORK, (tx) => tx.selectFrom('channel_commands').select(['tenant_id', 'command_key'])
    .where('state', '=', 'queued').where('next_at', '<=', new Date()).limit(limit).execute());
}
