// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-402: đường Open POS đã gỡ hết khỏi mã. Còn lại chỉ có migration (lịch sử) và việc ĐỌC lịch sử đơn cũ.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const GONE = /posCall|POS_PATH|PosTarget|pos-link|posLink|PosLink|pos_link|pos_links|opb_|pos-events|registerPosEvents|CAKE_POS_NOT_LINKED|retryQueuedOrders|reconcileSentOrders|order-request\.send|order_request\.send|orderRequestSend|order-retry|order-reconcile|wp-json\/open-pos/;
/** Tệp được nhắc tên cũ: chính test này và test chuyển dữ liệu 0117 (dựng dữ liệu của đường cũ). */
const ALLOWED = new Set(['apps/api/test/pos-removed.test.ts', 'apps/api/test/legacy-orders.http.test.ts']);
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  if (n === 'node_modules' || n === 'dist') return [];
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|mjs|js|json)$/.test(n) ? [p] : [];
});

describe('S020-402 hết dấu vết đường Open POS', () => {
  it('apps/, packages/, tests/ không còn tên nào của đường cũ', () => {
    // [2027-01-01 03:24 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — ảnh dựng web chỉ chép một phần repo (không có tests/) ⇒ chỉ quét thư mục đang có.
    const hits = ['apps', 'packages', 'tests'].filter((d) => existsSync(join(ROOT, d))).flatMap((d) => files(join(ROOT, d))).flatMap((f) => {
      const rel = relative(ROOT, f).replace(/\\/g, '/');
      return ALLOWED.has(rel) ? [] : readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (GONE.test(l) ? [`${rel}:${i + 1}`] : []));
    });
    expect(hits).toEqual([]);
  });
});
