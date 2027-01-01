// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — vòng nền của open-cake khai một chỗ, chạy trong runtime sự kiện của lõi (`loops` của createServer) thay cho setInterval trong server.ts.
//   Vòng lệnh ra kênh tự giữ dòng (FOR UPDATE SKIP LOCKED) ⇒ nhiều bản API cùng chạy không gửi trùng.
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: hai vòng đơn hàng của đường Open POS đã gỡ.
import type { AppLoop } from '@bizcity/server';
import { retryChannelCommands } from './care/send.js';
import { fetchPendingAttachments } from './care/attachment-fetch.js';

export interface CakeLoopJobs { retryChannelCommands(): Promise<unknown>; fetchPendingAttachments(): Promise<unknown> }
const JOBS: CakeLoopJobs = { retryChannelCommands, fetchPendingAttachments };

/** `jobs` chỉ cho test. */
export function cakeLoops(opts: { jobs?: CakeLoopJobs } = {}): AppLoop[] {
  const jobs = opts.jobs ?? JOBS;
  return [
    // [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3 — mỗi 15 giây gửi lại lệnh ra kênh chưa tới máy kết nối (cùng khoá; quá 10 phút ⇒ "chưa rõ đã gửi").
    { name: 'cake.channel-command-retry', everyMs: 15_000, run: async () => { await jobs.retryChannelCommands(); } },
    // [2027-01-01 10:53 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-203: tải tệp của tin đến về kho.
    { name: 'cake.attachment-fetch', everyMs: 5_000, run: async () => { await jobs.fetchPendingAttachments(); } },
  ];
}
