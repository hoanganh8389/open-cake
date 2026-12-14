// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 09:41 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — ba vòng nền của open-cake khai một chỗ, chạy trong runtime sự kiện của lõi (`loops` của createServer) thay cho setInterval trong server.ts.
//   Hai vòng đơn hàng không khoá dòng ⇒ bọc `leased`: nhiều bản API cùng chạy thì mỗi lượt chỉ một bản làm (trước đây có thể gửi trùng lượt).
//   Vòng lệnh ra kênh đã tự giữ dòng (FOR UPDATE SKIP LOCKED) ⇒ không cần.
import { leased, type AppLoop } from '@bizcity/server';
import { reconcileSentOrders, retryQueuedOrders } from './orders/service.js';
import { retryChannelCommands } from './care/send.js';

export interface CakeLoopJobs { retryQueuedOrders(): Promise<unknown>; reconcileSentOrders(): Promise<unknown>; retryChannelCommands(): Promise<unknown> }
const JOBS: CakeLoopJobs = { retryQueuedOrders, reconcileSentOrders, retryChannelCommands };

/** `lease: false` chỉ cho đường cũ (giữ nguyên hành vi); `jobs` chỉ cho test. */
export function cakeLoops(opts: { lease?: boolean; jobs?: CakeLoopJobs } = {}): AppLoop[] {
  const jobs = opts.jobs ?? JOBS;
  const one = (name: string, everyMs: number, job: () => Promise<unknown>, needsLease: boolean): AppLoop => {
    const run = async () => { await job(); };
    return { name, everyMs, run: needsLease && opts.lease !== false ? leased(name, run) : run };
  };
  return [
    // [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 — RC-ORDER-1: mỗi phút gửi lại yêu cầu đặt hàng chưa tới được cửa hàng.
    one('cake.order-retry', 60_000, () => jobs.retryQueuedOrders(), true),
    // [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3 — mỗi 15 giây gửi lại lệnh ra kênh chưa tới Hub (cùng khoá; quá 10 phút ⇒ "chưa rõ đã gửi").
    one('cake.channel-command-retry', 15_000, () => jobs.retryChannelCommands(), false),
    // [2026-11-26 11:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-6 — RC-ORDER-1: mỗi 5 phút đối chiếu yêu cầu đã gửi > 15 phút mà cửa hàng chưa có trạng thái.
    one('cake.order-reconcile', 300_000, () => jobs.reconcileSentOrders(), true),
  ];
}
