# PHASE-019 — Tách open-cake thành open-core + module CRM; áp các chuẩn Universal trước tiên ở đây
<!-- [2026-11-27 09:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-019 — chủ (2026-11-27): open-cake tách thành open-core và module nghiệp vụ CRM; tối ưu các chuẩn Universal từ open-cake trước; tuân stack chung và contract bizcity_workspace@1, bizcity_app_registry@1. -->

> **Việc lộ trình:** W3 · **Áp dụng cho:** cake · bizcity-platform · open-setup · bizcity-web · **Trạng thái:** ◐ — chủ chốt NC-002 Q-OC-1…9 ngày 2026-11-27, bắt đầu S019-1 <!-- [2026-11-27 10:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-019 — chủ chốt Q-OC-1…9 --> · **Phụ thuộc:** 014 (nhiều site), 016 (khung chạy), 018 (nơi lưu tệp)
> **Trạng thái từng việc:** [CHECKLIST.md](CHECKLIST.md).
> **Kiến trúc:** bizcity-platform [NC-002 open-core](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/research/NC-002-OPEN-CORE-WORKSPACE-UNIVERSAL.md) · [NC-001 học từ WordPress](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/research/NC-001-KERNEL-TU-WORDPRESS.md).
> **Mục tiêu:** open-cake chạy như **một module CRM trên open-core**: máy chủ khung, giao diện khung, kernel (Site Context, Cache, Options, Meta, Records & Hooks, Storage) là phần chung; phần CRM (chạm khách, hộp thư, kênh, đơn, danh mục) là module có manifest. **Không đổi hành vi** trong lúc tách.
> **Ngoài phạm vi:** tính năng CRM mới; open-ketoan nhận open-core (đợt riêng qua R-FLOW của repo đó).

<!-- [2026-11-27 11:03 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 — chủ chốt Q-CORE-1…4 (bizcity-platform NC-003): ba vai nền; open-core là repo mã lõi riêng -->
> **Sửa 2026-11-27 — ba vai nền (canon R-CANON-17, [NC-003](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/research/NC-003-TACH-OPEN-CORE.md)):** đích của S019-3…6 là repo **open-core** (không phải bizcity-platform). Thứ tự xuyên repo: C1 tạo repo open-core → C2 dời `packages/*` (0.3.0) → C3 gom bản nền mới của open-ketoan → C4 rút phần kế toán khỏi lõi → **C5 = S019-3…6** (lõi nhận Storage, Records / Meta, Cache, máy chủ, web shell, module-sdk từ cake) → C6 open-ketoan dùng open-core → C7 open-setup `Bizcity App Instance` + `core_version` (= S019-8) → C8 open-core 1.0. S019-3 **hết chặn** khi xong C3 (một nguồn mã nền, Q-CORE-3).

## Đầu ra

| # | Repo | Việc |
|---|---|---|
| S019-1 | cake | chuyển npm workspaces → pnpm workspace (Q-OC-6: **PR riêng**, 170 test xanh; sau đó bizcity-platform → open-ketoan); CI, Docker giữ nguyên kết quả |
| S019-2 | cake | ranh giới gói **trong cùng repo** theo NC-002 §8: `core/*` (server, web-shell, ui-kit, action-client, contracts nền) và `modules/crm/*`; kiểm tự động "module không import nội bộ core" |
| S019-3 | open-core → cake | `SiteContext` (NC-001 P-K1); open-cake đổi `Ctx` hiện tại sang `ctx` của nền — **chặn** tới khi chốt "một nguồn mã nền" (NC-002 §13) | **Gỡ chặn 2026-11-29:** điều kiện "một nguồn mã nền" đã thoả (C2) — làm theo "Đợt B" bên dưới. <!-- [2026-11-29 10:38 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 — chủ 2026-11-29: "làm B" (open-cake lên khung Open Silk: mountActions + @bizcity/web-shell) -->
| S019-9 | open-core → cake | chân trang "Open Silk phiên bản x" (`core.meta.about` + `OpenSilkFooter`, R-UX-13) và `DashboardScreen` (R-UX-14) trong `apps/web` — đợt B3, B4 |
| S019-4 | open-core → cake | Universal Cache (P-K2) · Settings (P-K3, `bizcity_settings@1` giữ tên) · Meta + Records (P-K4) — open-cake dùng trước, chuyển `0103_flex.sql` về kernel |
| S019-5 | open-core → cake | `@bizcity/module-sdk` + manifest `bizcity.module.json`; CRM nạp như module, bật / tắt theo instance |
| S019-6 | open-core | rút `@bizcity/server` + `@bizcity/web-shell` từ open-cake lên nền; phát hành open-core 1.0 |
| S019-7 | cake | khai `bizcity_app_registry@1` đủ trường (tiền tố `cake_`, tên miền gốc `opencake.net`, URL `/_sites/v1`, module mặc định) |
| S019-8 | open-setup + bizcity-web | `bizcity_workspace@1`, `bizcity_app_instance@1` (tổng quát hoá `Bizcity Ketoan Site`, thêm `product`), API help desk; plugin "Bizcity Workspace" trên bizcity.vn |

## Đợt B — chạy action của cake qua khung lõi (S019-3, S019-9) <!-- [2026-11-29 10:38 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 — chủ 2026-11-29: "làm B" (open-cake lên khung Open Silk: mountActions + @bizcity/web-shell) -->

**Vì sao bây giờ.** S019-3 bị chặn "tới khi chốt một nguồn mã nền" (NC-002 §13). Điều kiện đó đã thoả: gói nền cài từ bản phát hành của Open Silk (repo `open-silk`, trước là `open-core`; C2 ☑ 2026-11-28, đang ở 0.7.0). Chủ chọn đường đúng chuẩn (B) thay cho đường ngắn (app tự vẽ dòng phiên bản) ngày 2026-11-29.

**Hiện trạng (đo 2026-11-29 trên `origin/main` 627d8cd).** `apps/api/src/runtime.ts` là bộ chạy action riêng: 66 `ActionSpec` (≈ 61 có handler) ⇒ route REST, kiểm vào / ra bằng zod, idempotency qua `action_requests` của nền, lỗi `CAKE_REASONS`, `paged()`, 501 `CAPABILITY_MISSING`. `Ctx` riêng (`tx, tenantId, actor, userId, can`) dùng 58 lần trong 15 tệp. Giao diện `apps/web` dùng `@open-cake/ui-kit` + `action-client` (có bộ giả lập), **chưa** dùng `@bizcity/web-shell`. Đã dùng từ nền: auth, lỗi, http, request-context, tracing, metrics, logger, db.

**Cách làm: bộ chuyển đổi, không viết lại handler.** Mỗi `ActionSpec` của cake được bọc thành một `defineAction` của lõi và chạy qua `runAction`; handler giữ chữ ký `(ctx: Ctx, input)`, một hàm `cakeCtx(ctx)` dựng `Ctx` cũ từ ngữ cảnh lõi. Route giữ nguyên đường và phong bì (web và bộ giả lập không đổi). Được ngay: bằng chứng + biên nhận, trace span `action <id>`, Bàn soi, danh mục action, và gắn được `core.meta.*` bằng `mountActions` cùng chỗ.

| Đợt (≤ 4 bước mỗi đợt) | Việc | Xong khi |
|---|---|---|
| **B1** bộ chuyển đổi | `cakeCtx()` + `specToAction(spec, handler)`; ánh xạ lỗi `KernelError` / `CAKE_REASONS` ⇄ lỗi lõi giữ nguyên `details { reason, hint, field }`; `paged` giữ `meta`; chạy 9 action danh mục qua đường mới sau cờ | 199 test cũ xanh; 9 action cho cùng kết quả ở cả hai đường (test so sánh) |
| **B2** chuyển hết | 61 action qua `runAction`; bỏ đường cũ trong `runtime.ts`; 501 cho action chưa có handler giữ nguyên | 199 test xanh; `audit_logs` có biên nhận cho action ghi |
| **B3** lõi 0.8.0 | nâng gói nền lên 0.8.0 (cần lane R phát hành); `mountActions` thêm `core.meta.about` (+ `core.inspect.*` khi `INSPECTOR` bật) | `GET /api/v1/meta/about` chạy; chưa đăng nhập chỉ trả phiên bản Open Silk |
| **B4** giao diện | `apps/web` thêm `@bizcity/web-shell`: `<OpenSilkFooter call={…} />` + `<DashboardStyles />` trong `Shell.tsx`, trang Tổng quan dùng `DashboardScreen` với action của cake; bộ giả lập thêm `core.meta.about` | ảnh chụp so mockup d1 / d4 (open-silk `docs/ui/mockup-src/dashboard.html`) |

**Mã action — chủ chốt "đổi hẳn" 2026-11-29.** <!-- [2026-11-29 10:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 — chọn A: đổi hẳn sang gạch nối, không đổi tên ở bộ chuyển đổi --> Lõi và `bizcity_action@1` chỉ nhận `<module>.<thực-thể>.<động-từ>` gạch nối; **26 / 66** mã cake có gạch dưới. Đã đổi hẳn trong hợp đồng, mã, bộ giả lập, test (PR #11) — **một tên ở mọi nơi**, không có hai tên. Phá vỡ với bên gọi theo mã (STD-ACT-6 ⇒ nâng phiên bản lần phát hành tới). Dữ liệu cũ: `audit_logs` giữ tên cũ (chuỗi băm), báo cáo gộp qua `LEGACY_ACTION_IDS` / `actionIdAliases()`; khoá chống gửi lặp tìm theo hai tên lúc nâng cấp. Tên sự kiện (`bizcity_event@1`) không đổi. Việc gì B1 cần sửa ở open-core thì giữ chỗ ở LANES / CLAIMS của open-core trước.

**Tiền và số lượng (R-MONEY của lõi, open-core #97 / #99).** <!-- [2026-11-29 10:47 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 — kiểm ca tiền ở test so sánh --> Lõi nay từ chối số sai thay vì làm tròn / về 0 âm thầm (ô trống ⇒ lỗi, quá 2 số lẻ với tiền, hex / số mũ / Infinity, quá 15 chữ số có nghĩa) — áp ở `defineEntity` / `listEngine`. Bộ chuyển đổi dùng `defineAction` với zod của cake nên không tự đổi hành vi; nhưng test so sánh của B2 phải có đủ các ca này cho action có tiền (đơn, giá, công nợ), và khi thay dần bằng `defineEntity` thì hành vi mới của lõi thắng.

**Rủi ro và cách giữ.** Khác biệt hành vi giữa hai bộ chạy (mã lỗi, thứ tự kiểm quyền, idempotency) ⇒ B1 chạy song song sau cờ với test so sánh trước khi bỏ đường cũ. Phiên khác đang làm open-cake ⇒ đợt B làm trên nhánh riêng, nhận việc ở CLAIMS, mỗi đợt một PR.

## Xong khi

Bộ test hiện có của open-cake (170) xanh nguyên trước và sau mỗi bước; open-cake khởi động từ `@bizcity/server` với module `cake.crm`; tắt module ở một instance ⇒ menu, action, subscriber của CRM biến mất ở instance đó, instance khác không đổi; open-setup tạo được một Workspace có Open Cake + Open Kế Toán từ trang "Workspace của tôi" trên bizcity.vn và đặt lại mật khẩu một người dùng qua help desk.

## Nhật ký

- 2026-11-27: mở phase (chỉ tài liệu), chờ chủ chốt NC-002 §12.
- 2026-11-27: chủ chốt NC-002 Q-OC-1…9 — tên gói `@bizcity/*` (open-core là tên sản phẩm), Workspace / Instance / Tenant, outbox là nguồn, A ngay sẵn sàng B, Redis riêng, pnpm, module `include/workspace/` ở bizcity-web, tên miền `opencake.net` · `openkiot.com` · `openketoan.com` trên Cloudflare, options không gấp. Bắt đầu S019-1.
- 2026-11-27: <!-- [2026-11-27 10:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-1 --> **S019-1 ☑ pnpm** — `pnpm-workspace.yaml`, `packageManager: pnpm@9.15.9` (bản 9: pnpm 10 mặc định chặn script cài của esbuild mà vite cần), gói nội bộ `workspace:*`, script gốc `pnpm --filter`, bỏ `package-lock.json`. pnpm bắt ngay **2 phụ thuộc ma** mà npm che: test API dùng `@open-cake/action-client` và `@opentelemetry/sdk-trace` (2.12.0, cùng bản của nền) không khai ⇒ khai `devDependencies` của `apps/api`. Docker: API cài theo `pnpm-lock.yaml` rồi `pnpm deploy --prod` ⇒ ảnh **312 MB (trước 410 MB)**, không phụ thuộc dev, nạp trọn đồ thị module tới `dist/server.js`; web sửa luôn lỗi có sẵn: ảnh chưa chép `bizcity.authz.json` nên bước kiểm luôn trượt. Kiểm: typecheck 0 lỗi, **170/170**, web build, `tests/ui/ket-noi-kenh.mjs` 6 ảnh, selfcheck 9/9, standard-check 0 phát hiện, build được cả hai ảnh.
- 2026-11-27: <!-- [2026-11-27 10:43 AM Johnny Chu - Chu Hoàng Anh] PHASE-019 --> giữ tên settings (`bizcity_settings@1`); link trỏ PR #30 thay vì nhánh; S019-3 chặn bởi NC-002 §13.
- 2026-11-27: <!-- [2026-11-27 11:03 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 --> chủ chốt Q-CORE-1…4 (bizcity-platform NC-003): open-core là **repo mã lõi riêng** (thay Q-OC-1), bizcity-platform = open-platform (chuẩn + bộ kiểm), mọi gói `@bizcity/*` chung một số phiên bản, nền chỉ sửa ở open-core; "documents" của lõi = khung chứng từ chung. S019-3…6 đổi đích sang open-core; S019-3 ⛔ tới khi xong NC-003 C3.
- 2026-11-28: <!-- [2026-11-28 12:06 AM Johnny Chu - Chu Hoàng Anh] PHASE-019 --> NC-003 **C2 ☑** — gói nền cài từ [open-core v0.3.0](https://github.com/hoanganh8389/open-core/releases/tag/v0.3.0); 199/199 test xanh, không đổi mã cake.
- 2026-11-29: <!-- [2026-11-29 11:18 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 --> **B1 có mã, cờ mặc định TẮT** — `apps/api/src/core-bridge.ts` (ActionSpec ⇒ `defineAction`, `cakeCtx`, khớp năm chỗ: meta `replayed`, `object_type` = capability, khoá do đường cũ ghi so bằng băm kiểu cake, `paged`, KernelError đổi trong handler), `runtime.ts` rẽ nhánh theo `CAKE_CORE_RUNTIME`. So sánh cả bộ test: đường cũ **203 / 203**; `CAKE_CORE_RUNTIME=cake.catalog` **202 / 203**. Khác biệt duy nhất: lõi 0.7.0 ghi **toàn bộ đầu vào** vào `audit_logs.after_data` của mọi bằng chứng thành công; cake cố ý không (PII, 40-SECURITY) và `bizcity_evidence@1` STD-EVD-5 đứng về phía cake ("chỉ trường thay đổi; trường pii ghi băm" — chuẩn tự ghi "chưa có" ở lõi). ⇒ **Chưa bật cờ cho action ghi** tới khi lõi có tuỳ chọn không lưu đầu vào (yêu cầu lane R ở open-silk LANES §9.4). Action đọc bật được trước (không có bằng chứng).
