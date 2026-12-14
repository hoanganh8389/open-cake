# Bản đồ năng lực — open-cake

<!-- [2026-12-13 02:51 AM Johnny Chu - Chu Hoàng Anh] BAS-12 — bản nền của bản đồ năng lực: rút từ import thật trong mã, chưa có run_id -->

> Mỗi dòng một năng lực: dùng của lõi Open Silk hay tự viết, vì sao. Khuôn `bizcity:skeleton@1` (bizcity-platform, APP-SKELETON §2b). Đây là bảng tài liệu, không phải registry lúc chạy. PR thêm hay đổi năng lực thì sửa đúng dòng đó.

**Phạm vi bản nền:** các năng lực app **đang dùng**, rút từ import khi retrofit. Chỗ app tự viết mà lõi đã có **chưa** được rà hết. `REUSE` chưa có `run_id` nghĩa là *có dùng trong mã, chưa có lượt nghiệm thu kèm bằng chứng*: bộ đo tính là chưa chứng minh.

<!-- [2026-12-14 08:43 PM Johnny Chu - Chu Hoàng Anh] CLL-06 — bản ghim lên lõi 0.8.1 -->
Chỉ mục thư viện hiện có tới 0.8.0-beta.22, chưa có bản 0.8.1: các hàng ghi `INDEX_STALE`, đã đối chiếu bằng import trong mã của repo.

**Quyết định:** `REUSE` (dùng thẳng API công khai) · `ADAPT` (lớp nối mỏng) · `A` (đề xuất lên lõi) · `B` (ứng viên lõi, `src/core-candidate/`) · `C` (nghiệp vụ riêng) · `NOT_APPLICABLE` (phải có lý do). `chưa quyết` = chờ chủ dự án.

| Năng lực | Yêu cầu (BUSINESS-SPEC §) | Câu tra VI / EN | Bản ghim | Chỉ mục | Tìm thấy (symbol / hợp đồng / đường dẫn) | Quyết định | Lý do | PR | Bằng chứng (run_id) |
|---|---|---|---|---|---|---|---|---|---|
| Khởi động app (app-runner) | — | "create server" | 0.8.1 | INDEX_STALE | `createServer`, `leased` · `@bizcity/server`; lắp ở `apps/api/src/server-uar.ts` <!-- [2026-12-14 10:01 PM Johnny Chu - Chu Hoàng Anh] UAR-05A --> | REUSE | chủ dự án đồng ý 2026-12-14; đường cũ `server-legacy.ts` còn để lùi | UAR-05A | `apps/api/test/runner.http.test.ts` |
| Đăng nhập, quyền, vai (auth-permission) | — | "permission" | 0.8.1 | INDEX_STALE | `core/auth`, `core/roles`, `core/security/{password,tokens,role-assignments}` | REUSE |  | | |
| Tách dữ liệu theo đơn vị (tenant-isolation) | — | "tenant transaction" | 0.8.1 | INDEX_STALE | `db/client`, `core/request-context`, `db/runtime-role` | REUSE |  | | |
| Chạy action (action-runtime) | — | "run action" | 0.8.1 | INDEX_STALE | `core/actions` (`defineAction`, `runAction`), `core/http`, `core/errors` | REUSE | dùng ở `apps/api/src/actions.ts` <!-- [2026-12-14 10:26 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 --> | | |
| Chạy migration (db-migrate) | — | "migrate" | 0.8.1 | INDEX_STALE | `db/migrate`, `db/site`, `db/paths` | REUSE |  | | |
| Trục chứng từ (document-spine) | — | "document type" | 0.8.1 | INDEX_STALE | `defineDocumentType`, `documentSpine` · `core/document-spine` | REUSE |  | | |
| Trang giới thiệu và soi hệ thống (about-inspector) | — | "inspector" | 0.8.1 | INDEX_STALE | `core/about`, `inspect/actions`; `@bizcity/web-shell/inspector-bar` | REUSE |  | | |
| Nhật ký, chỉ số, vết (observability) | — | "metrics" | 0.8.1 | INDEX_STALE | `core/logger`, `core/metrics`, `core/tracing` | REUSE |  | | |
| Khung giao diện (web-shell) | — | "web shell" | 0.8.1 | INDEX_STALE | `@bizcity/web-shell` (`slots`, `footer`, `action-client`) | REUSE |  | | |
| Khách 360 và sổ chạm khách (care-kernel) | — |  |  | — | `docs/architecture/20-DATA-SPINE.md`, gói care-kernel | C | cake làm chủ trục `contact` / `touch` | | |

## Thêm bằng chứng

Chạy `npx bizcity-evidence run --kind acceptance -- <lệnh test>` trên cây sạch, commit tệp ở `evidence/runs/`, dán `run_id` vào dòng tương ứng. Đo: `node ../bizcity-platform/tools/capability-check.mjs --utilization --repo .`
