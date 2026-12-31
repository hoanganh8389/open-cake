// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-25 05:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 · NO-CHUAN R-STD-OBS-1 — phần RIÊNG của cake: số đo bizcity_cake_* và khoá che dữ liệu cá nhân trong log.
// [2026-12-14 11:06 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — mã yêu cầu, trace HTTP, dòng log "xong yêu cầu", bizcity_http_* và GET /metrics do @bizcity/server lo (bỏ bản chép ở đây).
import { loggerOptions } from '@bizcity/platform/core/logger';
import { Counter, Gauge } from '@bizcity/platform/core/metrics';

/** Số đo riêng của Cake (SC-OBS-1: số đo dùng ở bảng / cảnh báo phải khai trong mã). Nhãn chỉ là tập nhỏ cố định. */
export const cakeMetrics = {
  touches: new Counter('bizcity_cake_touches_total', 'Lần chạm khách máy kết nối gửi vào cổng /ingress/v1/touch theo kết quả (accepted, unchanged, rejected)'),
  streamClients: new Gauge('bizcity_cake_stream_clients', 'Số luồng gợi ý realtime (GET /api/v1/stream) đang mở'),
  clientErrors: new Counter('bizcity_cake_client_errors_total', 'Lỗi giao diện web gửi về POST /system/client-errors theo kết quả (logged, limited)'),
};

/** Khoá PII riêng của Cake (R-LOG-4) — che thêm ngoài REDACT_PATHS của nền (phone, email, token, body, payload…): tên khách, nội dung tin, địa chỉ, mã người trên kênh. */
export const CAKE_PII = ['displayName', 'realName', 'text', 'content', 'address', 'note', 'externalUserId', 'avatarUrl'];

/**
 * Logger pino của nền (service / version / commit, errFp, LOG_DIR ⇒ tệp lỗi theo ngày giữ 30 ngày) + che CAKE_PII.
 * version của nền 0.2.0 đọc package.json SAI chỗ khi cài làm gói (ra 0.0.0) ⇒ ghi đè bằng VERSION của app; commit lấy từ BIZCITY_GIT_SHA (Dockerfile).
 */
export function cakeLoggerOptions(version: string) {
  const lo = loggerOptions({ service: 'open-cake-api', level: process.env.LOG_LEVEL ?? 'info', dir: process.env.LOG_DIR });
  if (!lo.base) return lo;
  return { ...lo, base: { ...lo.base, version }, redact: { ...lo.redact, paths: [...lo.redact.paths, ...CAKE_PII.flatMap((k) => [k, `*.${k}`])] } };
}
