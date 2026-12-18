// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-24 03:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-002 — S002-1: vitest cho mọi gói.
// [2026-11-25 01:55 PM Johnny Chu - Chu Hoàng Anh] NO-CHUAN R-STD-SEC-5 (như open-ketoan vitest.config.ts): test tích hợp tạo / XOÁ database theo từng tệp ⇒ CSDL trong
//   TEST_DATABASE_URL phải có chữ "test" (vd postgres://…/cake_test); thiếu thì DỪNG trước mọi tệp, không bỏ qua. Không đặt biến ⇒ chỉ chạy test không cần Postgres.
// [2026-12-18 09:01 PM Johnny Chu - Chu Hoàng Anh] open-silk PHASE-009 UIU-05c SCG-5 — thêm tools/*.test.mjs (test của hook trước khi đẩy)
import { defineConfig } from 'vitest/config';

const url = process.env.TEST_DATABASE_URL;
if (url) {
  const dbName = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/^[A-Za-z0-9_]*test[A-Za-z0-9_]*$/i.test(dbName)) {
    throw new Error(`Test không chạy trên CSDL "${dbName}": bộ test tạo và XOÁ database theo từng tệp. Dùng CSDL có chữ "test", vd TEST_DATABASE_URL=postgres://…/cake_test (R-STD-SEC-5).`);
  }
}

// [2026-12-14 09:46 PM Johnny Chu - Chu Hoàng Anh] UAR-05A — lõi có DATABASE_URL mặc định (CSDL dev của open-ketoan, cổng 5434) và đọc biến lúc nạp: tệp test nạp mã API TRƯỚC freshDb() thì pool nối vào CSDL đó.
//   Đặt sẵn biến cho mọi tệp: có TEST_DATABASE_URL ⇒ CSDL test; không có ⇒ địa chỉ không tồn tại (lỗi kết nối, không chạm CSDL nào).
export default defineConfig({
  test: { env: { DATABASE_URL: url ?? 'postgres://test@127.0.0.1:1/khong_co_test' }, include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.{ts,tsx}', 'tools/*.test.mjs'] },
});
