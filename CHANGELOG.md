# Changelog

## [Unreleased]

- 2027-01-01 — <!-- [2027-01-01 11:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105 --> **Đổi:** lên lõi Open Backend **0.9.18** (từ 0.9.7). Tách đơn vị giờ đóng khi thiếu đơn vị: đọc ngoài đơn vị ra rỗng, ghi bị từ chối. Sửa theo: vòng gửi lại tin, sao lưu, cách ly hàng chờ và kiểm khôi phục chạy theo từng đơn vị. Thêm quyền `devtools:write` của lõi. **Việc của người vận hành khi nâng:** sao lưu CSDL, dừng API, chạy job migrate, bật API mới.
- 2027-01-01 — <!-- [2027-01-01 11:10 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-201…204, 209, 210 --> **Thêm:** ảnh / tệp khách gửi được tải về kho của Open CRM và xem trong khung chat; đính kèm ở ô soạn; tài khoản ngắt có thông báo và nút Đăng nhập lại; nút gửi tệp theo khả năng máy kết nối khai. Gửi tệp ra Zalo vẫn tắt tới khi máy kết nối gửi được. Migration 0130–0132.
- 2027-01-01 — <!-- [2027-01-01 02:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-404 --> **Gỡ (phá vỡ):** đường gửi đơn sang Open POS (action gửi, kết nối cửa hàng, `POST /ingress/v1/pos-events`, hai vòng nền đơn hàng). Đơn sau này nộp thẳng Open-Kế toán (chưa có). Nháp đơn vẫn lưu / huỷ được; yêu cầu cũ chỉ đọc. Migration 0117 chép chi nhánh sang `tenant_links` và đóng yêu cầu đã rời nháp, không xoá bảng. **Việc của người vận hành sau khi nâng:** vào Cài đặt kiểm "Yêu cầu cũ cần kiểm với cửa hàng" và hỏi cửa hàng từng yêu cầu; thu hồi khoá `opb_…` ở phía cửa hàng.
- 2027-01-01 — <!-- [2027-01-01 02:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-404 --> Sửa: đổi hội thoại không còn mang chữ đang gõ, giỏ và nháp đơn của khách này sang khách khác; máy chủ từ chối đổi khách của đơn đã có (`CAKE_ORDER_CONTACT_FIXED`).
- 2027-01-01 — <!-- [2027-01-01 02:20 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT --> **Đổi:** bỏ đường BizCity Hub; Zalo và Facebook cá nhân nối thẳng vào Open CRM bằng máy kết nối chạy sẵn trong Docker Compose. Bỏ `CAKE_HUB_*`; `CAKE_SECRET_KEY` thành bắt buộc. Số từng nối qua Hub phải đăng nhập lại (khách, hội thoại, tin giữ nguyên — migration 0110). Gửi ảnh / tệp ra kênh tạm tắt tới khi máy kết nối gửi được. Sửa: cài mới dừng ở bước cấp khoá và bước dựng web.
- 2027-01-01 — <!-- [2027-01-01 12:03 AM Johnny Chu - Chu Hoàng Anh] README-OWNER-FIRST --> Tài liệu: README viết lại cho chủ doanh nghiệp; phần chi tiết chuyển sang docs/GIOI-THIEU-CHI-TIET.md và docs/DETAILS.en.md.

- 2026-12-29 — <!-- [2026-12-29 10:43 AM Johnny Chu - Chu Hoàng Anh] OB-0039 --> Sửa: cổng nhận sự kiện cửa hàng (`POST /ingress/v1/pos-events`) đọc bí mật cặp trong `pos_links` trong ngữ cảnh đơn vị của sự kiện. Với lõi ≥ 0.9.18 (RLS đóng khi thiếu đơn vị), đọc trần không ra dòng nên mọi sự kiện ký đúng bị trả 401 như sai chữ ký. Lõi đang ghim 0.9.7 chưa có `withKnownTenant` nên dùng `withRequestContext` (cách tương đương ở 0.9.7). Test mới `pos-events-rls.http.test.ts` chạy dưới vai ứng dụng với hàm RLS của 0039.

- 2026-12-27 — <!-- [2026-12-27 11:32 PM Johnny Chu - Chu Hoàng Anh] OBM-3 --> Tài liệu: repo lõi đổi tên thành `hoanganh8389/open-backend`; khối README sinh lại để link trỏ tên mới. Ghim lõi giữ URL cũ (vẫn chuyển hướng) tới bản phát hành kế tiếp.

- 2026-12-27 — <!-- [2026-12-27 11:10 PM Johnny Chu - Chu Hoàng Anh] OBM-1 --> Tài liệu: tên hiển thị OpenSilk → **Open Backend** (trước đây là OpenSilk) trong README và AGENTS; khối README sinh lại từ opensilk-growth. Định danh, URL ghim lõi và lịch sử không đổi.

### Tài liệu

- 2026-12-27 — <!-- [2026-12-27 08:11 PM Johnny Chu - Chu Hoàng Anh] README-ERP --> README (vi + en): lời của chủ dự án ở đầu trang; phần đầu viết lại cho chủ doanh nghiệp và anh em dev, nhấn Open Cake là một mảnh của bộ ERP mã nguồn mở xuyên suốt tới sổ kế toán.

### Đổi (lõi 0.9.7)

- 2026-12-19 — <!-- [2026-12-19 08:19 PM Johnny Chu - Chu Hoàng Anh] CORE-0.9.7 (open-silk PHASE-009) --> Lên lõi open-silk **0.9.7** (thay cho 0.9.6 ở mục dưới; 0.9.7 chỉ thêm, đã ký). Bảy ghim `@bizcity/*` ở `package.json`, `apps/api`, `apps/web` + `pnpm-lock.yaml`. Mang các sửa cờ của `bizcity tool run` (Silk Completion Gate).

### Đổi (lõi 0.9.6)

- 2026-12-18 — <!-- [2026-12-18 09:01 PM Johnny Chu - Chu Hoàng Anh] UIU-05c SCG-5 (open-silk PHASE-009) --> Lên lõi open-silk **0.9.6** (thay cho 0.9.5 ở mục dưới; 0.9.6 chỉ thêm). Hook trước khi đẩy có bước **Silk Completion Gate**: `bizcity tool run silk.gate --base origin/main` chạy công cụ ở commit Platform đã ghim (`d4570b76`), không cần bản bizcity-platform đặt cạnh. Bước này **chỉ nhắc, không chặn** (chủ chốt 18/12): MISSING / INVALID / UNKNOWN in là CHƯA ĐẠT, thiếu công cụ in là BỎ QUA, không cái nào tính là đạt. Ghi quyết định bằng một dòng `Silk: CREATE|EVOLVE|REUSE <id>` hoặc `Silk: NO-OP — <lý do>` trong commit hoặc mô tả PR. Test: `tools/hook-truoc-day.test.mjs` (vitest đọc thêm `tools/*.test.mjs`).

- 2026-12-18 — <!-- [2026-12-18 01:28 PM Johnny Chu - Chu Hoàng Anh] UIU-07b (open-silk PHASE-009) --> Lên lõi open-silk **0.9.5** (từ 0.9.4). Thêm `db/migrations/migrations.meta.json` (`bizcity_migrations@0`: 9 tệp, `since` 0.1.0, không đảo được, checksum tại thẻ v0.1.0). Lệnh `pnpm kiem:migration` (`bizcity migrate meta`); hook trước khi đẩy chạy bước này ở chế độ chỉ báo, không chặn. Migration mới: `pnpm kiem:migration --write --since <bản sắp phát hành>`.

### Đổi (lõi 0.9.0)

- 2026-12-16 — <!-- [2026-12-16 12:35 PM Johnny Chu - Chu Hoàng Anh] UIU-08 (open-silk PHASE-009) --> Lên lõi open-silk **0.9.0** (từ 0.8.1): sáu ghim `@bizcity/*` ở `package.json`, `apps/api`, `apps/web` + `pnpm-lock.yaml`. Làm bằng `bizcity upgrade plan` → `apply` (chỉ đổi chữ ghim, có nhật ký; bộ phát hành kiểm manifest, SHA256SUMS, sha256 / sha512 từng gói, thẻ v0.9.0 → `23bd2ae0`). Không đổi mã sản phẩm. Test 221/221 trước và sau, so từng ca: không ca nào mới hỏng.

### Thêm (OpenSilk Lint)

- 2026-12-15 — <!-- [2026-12-15 06:12 PM Johnny Chu - Chu Hoàng Anh] LINT-15 --> open-cake nhận OpenSilk Lint (`bizcity_lint@1`, bizcity-platform PHASE-010): chính sách `bizcity.lint.json`, sổ nợ `tools/lint/no.json` (rỗng), `tools/kiem-lint.mjs`. `pnpm test` chạy Lint trước vitest; quét riêng: `pnpm lint:opensilk`. Năm luật chỉ cảnh báo, không chặn; thiếu `../bizcity-platform` thì in SKIP (không phải đạt). Khối chỉ dẫn chung trong `AGENTS.md` đồng bộ lại theo mẫu (i18n, Lint, đọc theo ngân sách). Không đổi mã sản phẩm.

### Bỏ (đường khởi động cũ)

- 2026-12-14 — <!-- [2026-12-14 11:06 PM Johnny Chu - Chu Hoàng Anh] UAR-05A --> Xoá `server-legacy.ts` và biến `CAKE_RUNNER`: API chỉ còn chạy trên runner của lõi. Cần lùi thì dùng ảnh bản trước (đã diễn tập: ảnh cũ chạy được trên CSDL mới).
- Xoá bản chép quan sát (`registerObservability`, `genReqId`, `/metrics`) và phần tự gắn route đọc của lõi; `@bizcity/server` đã lo.

### Đổi (action chạy bằng lõi, CRM là module)

- 2026-12-14 — <!-- [2026-12-14 10:19 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B2 / S019-5 --> Mọi action của cake (đọc và ghi) chạy qua `runAction` của lõi. Bỏ bộ chạy riêng, `core-bridge.ts` và biến `CAKE_CORE_RUNTIME` (còn đặt trong `.env` thì không có tác dụng).
- CRM khai thành module `cake` của lõi (`apps/api/module/bizcity.module.json`, 57 action). Job `db-migrate` cài module vào `module_registry`; API ở bản thật **không khởi động** khi module chưa cài. **Thêm hay bớt action phải nâng `version`** trong tệp đó.
- **Lệnh ghi bắt buộc `Idempotency-Key`** (trước: nên có). Web đã gửi sẵn; tích hợp gọi thẳng API mà thiếu khoá nhận 400.
- Người khác dùng lại khoá của mình ⇒ 409 (trước: nhận kết quả của người kia). Gửi lặp trả kèm biên nhận của lần đầu. Khoá quá 7 ngày coi như khoá mới.
- Bằng chứng lệnh ghi có thêm `after_data.input.ref` (chỉ băm) và, khi thất bại, câu báo lỗi. `core.record.*` ghi `module_id = core` (trước: `cake`).
- Khoá chống gửi lặp của bản trước vẫn nhận ra; gửi lại qua lúc nâng cấp không chạy hai lần.
- Không có migration mới. Kiểm: 222 / 222 test ở cả hai đường khởi động (Postgres thật), ba phép đột biến đều bị bắt; diễn tập ảnh Docker từ bản `main` trước: chưa cài module thì API dừng, cài xong chạy, gửi lại khoá của bản cũ không tạo thêm, lùi về ảnh cũ vẫn chạy.

### Đổi (API chạy trên Universal App Runner của lõi)

- 2026-12-14 — <!-- [2026-12-14 10:01 PM Johnny Chu - Chu Hoàng Anh] UAR-05A --> API lắp bằng `createServer` của `@bizcity/server` 0.8.1 thay cho Fastify tự dựng. Phần riêng của cake tách ra `routes.ts`, hai đường khởi động gắn cùng một bộ.
- **Ba vòng nền** (gửi lại đơn, gửi lại lệnh ra kênh, đối chiếu đơn) chạy trong runtime của lõi. Hai vòng đơn hàng có khoá lượt: nhiều bản API cùng chạy thì mỗi lượt chỉ một bản làm. Dừng máy chủ thì chờ lượt đang chạy xong.
- **Đổi khuôn trả lời:** `/health/ready` khi chưa sẵn sàng vẫn là 503 `NOT_READY`, nhưng `details` là `{ state, checks }` (trước: `{ pending }`); khi đạt trả `status`, `state`, `checks` (trước: `schema`). `/health` vẫn có `app`, `version`.
- **Bản thật phải đặt `DB_SET_ROLE`** (compose mẫu đã đặt `cake_app`): API chạy bằng siêu người dùng thì `/health/ready` trả 503.
- Lõi gắn thêm `core.meta.*`, `core.module.*`, `core.repair.*`, đều có quyền riêng. Không có migration mới.
- **Test không rơi về CSDL mặc định của lõi** (CSDL dev của open-ketoan): `vitest.config.ts` đặt sẵn `DATABASE_URL`. Thêm `.gitattributes` (LF) sửa `loi-dev.test.ts` trượt trên Windows.
- Kiểm: 217 / 217 test ở cả hai đường (Postgres thật); diễn tập ảnh Docker trên CSDL dựng từ ảnh `main`.

<!-- [2026-12-14 09:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 -->
- Sửa `selfcheck`: SC-CAKE-WEB-1 cho phép `@bizcity/web-shell` như test `sc-cake-web` đã cho từ 2026-11-30. Hai bản của cùng một luật bị lệch nên `selfcheck` báo trượt giả.

### Đổi (lõi Open Silk 0.8.1 — bản chính thức)

- 2026-12-14 — <!-- [2026-12-14 08:43 PM Johnny Chu - Chu Hoàng Anh] CLL-06 — lõi 0.8.1 --> Gói lõi `@bizcity/*` 0.8.0-beta.10 → **0.8.1** (tarball của bản phát hành). Từ 0.8.0, `fastify` / `kysely` / `zod` / `pg` là peer dependency của lõi; app đã khai sẵn đúng phiên bản nên cây vẫn một bản lõi, một bản mỗi thư viện.
- **Khi triển khai phải chạy job migrate:** lõi thêm ba migration 0024 (hướng dẫn, mẫu in), 0025 (số serial mặt hàng), 0026 (quyền của phiên cấp ngoài). Chưa chạy ⇒ `/health/ready` trả 503.
- Kiểm: typecheck, 212 / 212 test (Postgres thật), `web:build`, build ảnh API và web. Diễn tập nâng cấp: CSDL dựng và nạp dữ liệu mẫu bằng ảnh beta.10, migrate bằng ảnh 0.8.1 ⇒ số dòng các bảng cũ giữ nguyên, API chạy vai `cake_app`, `health/ready` đạt. `selfcheck` 8 / 9 như `main` (SC-CAKE-WEB-1 có sẵn).

<!-- [2026-12-14 08:45 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE -->
- Tài liệu nghiệp vụ từ một link: trang dẫn `AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/` và bảng "Mở gì trước" ở README; dùng khuôn 20 mục chung ở open-silk, trang này chỉ khai nguồn riêng của repo.

<!-- [2026-12-13 07:48 PM Johnny Chu - Chu Hoàng Anh] MAT-11 -->
- Silk Thread (MAT-11): thêm `docs/silk/` (index rỗng), luật Native Silk trong `AGENTS.md`, khối nghiệp vụ trong README; dấu bản đồ khuôn đổi sang `bizcity:skeleton@1`. Chưa trích sợi nào.

### Tài liệu (khuôn bizcity:khung@1)

- 2026-12-13 — <!-- [2026-12-13 02:51 AM Johnny Chu - Chu Hoàng Anh] BAS-12 — khuôn tài liệu --> Khuôn tài liệu chung `bizcity:khung@1`: bảng ánh xạ ở `docs/architecture/README.md`, bản đồ năng lực lõi ở `docs/CAPABILITY-MAP.md`; liên kết canon chung trỏ về bizcity-platform. Không đổi mã.

### Thêm (Lean Code — LCQ-06)

- 2026-12-11 — <!-- [2026-12-11 12:01 AM Johnny Chu - Chu Hoàng Anh] LCQ-06 --> Lean Code ở nấc chỉ báo (bizcity-platform PHASE-005 LCQ-06): `bizcity.code-quality.json` + `tools/lean-code/` (ESLint + SonarJS, jscpd, dependency-cruiser, typescript — ghim, chỉ dev, ngoài workspace) + sổ nợ ban đầu **98 mục** (chờ chủ duyệt). Chưa gắn hook / CI. Cách dùng: `tools/lean-code/README.md`.

### Tài liệu (README-STANDARD)

- 2026-12-08 — <!-- [2026-12-08 12:02 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD --> README viết lại theo chuẩn tám mục của opensilk-growth (mở đầu cho anh em dev, Dual Trust, bảng thời gian mục tiêu, chạy thử 3 lệnh, trụ cột có trạng thái, skill, repo liên quan, liên hệ); phần kỹ thuật dời xuống dưới. Thêm bản tiếng Anh `README.en.md`. Chỉ tài liệu.

### Đổi (lõi Open Silk 0.8.0-beta.10 — dùng CLI của lõi `@bizcity/cli`, ca `cll:0002`)

- 2026-12-07 — <!-- [2026-12-07 05:31 PM Johnny Chu - Chu Hoàng Anh] CLL-06 (cll:0002) --> Gói lõi `@bizcity/*` 0.8.0-beta.8 → **0.8.0-beta.10** (tarball của bản phát hành). Cây chỉ có một bản lõi, một bản zod / kysely.
- Thêm `@bizcity/cli` (devDependency): `pnpm core:link <thư mục open-silk>` / `pnpm core:unlink` chạy open-cake trên bản open-silk ở máy dev, qua `bizcity dev link-core` của lõi. `tools/loi-dev.mjs` gọi lệnh đó cho **mọi** gói workspace có lõi (apps/api, apps/web), không tự viết lại việc đổi node_modules. Chỉ máy dev, CI ⇒ từ chối; package.json và pnpm-lock.yaml không đổi. `pnpm core:tim <từ khoá> --core <thư mục open-silk>` tra lỗi / mã của lõi (`bizcity doctor --tim`).
- Kiểm: typecheck, test trên Postgres thật (có `apps/api/test/loi-dev.test.ts`). Thử thật: nối vào bản open-silk `main` build sẵn ⇒ 209 / 209 test chạy trên lõi nối; `core:unlink` ⇒ về bản ghim, git sạch. `selfcheck` 8 / 9 như `main` (SC-CAKE-WEB-1 có sẵn, không do thay đổi này).

### Đổi (lõi Open Silk 0.8.0-beta.8 — bỏ bản chép `ensureAppRole`, ca `cll:0001`)

- 2026-12-07 — <!-- [2026-12-07 12:45 AM Johnny Chu - Chu Hoàng Anh] CLL-06 --> Gói lõi `@bizcity/*` 0.7.4 → **0.8.0-beta.8** (tarball của bản phát hành). Hàm tự viết `ensureAppRole` bị xoá: job migrate và `freshDb` của test gọi `ensureRuntimeRole` của lõi (`@bizcity/platform/db/runtime-role`, open-silk ADR-0013), vẫn theo `CAKE_APP_ROLE`. Cùng quyền như cũ; thêm: kiểm tên trước khi kết nối, câu lệnh dựng bằng `format('%I')`, từ chối vai có sẵn là superuser / BYPASSRLS.
- Cùng lõi: `zod` 3.25.76 → 4.6.7 và `kysely` 0.27.4 → 0.28.20 (bản lõi dùng; lõi nhận lỗi kiểm bằng `instanceof ZodError` — hai bản zod làm lỗi kiểm đầu vào thành 500, hai bản kysely làm sai kiểu `Db`). Sửa theo zod 4: `z.record` có khoá, `z.partialRecord` cho số tin theo kênh, `IdentityKeyBaseSchema` (refine không còn bọc), `ZodPipe` thay `ZodEffects`, mặc định đủ trường, lời báo lỗi trong một test.
- Kiểm: typecheck, 209 / 209 test (Postgres thật), `web:build` đạt; `selfcheck` 8 / 9 như `main` (SC-CAKE-WEB-1 có sẵn).


### Tài liệu (CLL-06 — sổ học năng lực)

- 2026-12-06 — **Sổ học năng lực: quan sát đầu tiên `open-cake:obs-0001`** (db.runtime-role; <!-- [2026-12-06 09:24 PM Johnny Chu - Chu Hoàng Anh] CLL-06 -->): hàm `ensureAppRole` (`apps/api/src/migrate.ts`) trùng gần nguyên văn với open-kiot. Chủ dự án duyệt ca `cll:0001` (CAP-3) ở bizcity-platform; hướng xử lý: ADR-0013 của open-silk: `migrate({ runtimeRole })`; khi lên bản lõi có điểm này, xoá `ensureAppRole`. Chép khối "Lõi trước" + ô "Lõi hay app?" bản `bizcity_core_first@1` 1.3 (thêm dòng CLL; tra lõi bằng `open-silk/tools/tim-loi.mjs`). Chỉ tài liệu, không đổi mã.

### Đổi (phụ thuộc)
- 2026-12-01 — <!-- [2026-12-01 02:06 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 — lõi 0.7.4 --> gói lõi Open Silk (`@bizcity/contracts`, `@bizcity/platform`) 0.7.3 → **0.7.4** và `@bizcity/web-shell` 0.7.2 → **0.7.4**. Không migration mới, `fastify` giữ 5.12.8. Chân trang nay hiện đúng phiên bản gói lõi đang chạy.

### Thêm (PHASE-019 S019-9: Bàn soi của Open Silk)
- 2026-11-30 — <!-- [2026-11-30 10:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-9 --> gói lõi và `@bizcity/web-shell` lên **0.7.2**. Thanh **Bàn soi** (thời gian lượt, SQL, đệm, lỗi, cây span, ô Môi trường) dưới cùng web cho người có quyền `devtools:read`, khi máy chủ bật `INSPECTOR=dev`; tắt ⇒ không hiện gì. API gắn các action đọc của lõi (`core.meta.about`, `core.inspect.*`) qua `apps/api/src/core-reads.ts`, thêm `GET /api/v1/system/core-routes` (bảng tuyến cho web).

### Thêm (PHASE-019 S019-3 B3 / S019-9: chân trang Open Silk)
- 2026-11-30 — <!-- [2026-11-30 05:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B3 --> `GET /api/v1/meta/about` (action `core.meta.about` của lõi, công khai: chỉ số phiên bản Open Silk) và chân trang **"Open Silk phiên bản x"** ở góc dưới phải của web (`OpenSilkFooter` từ `@bizcity/web-shell` 0.7.1, R-UX-13). Số lấy từ gói lõi đang chạy thật; chế độ giả lập để trống.

### Đổi — PHÁ VỠ (PHASE-019 S019-3 B1: mã action theo khuôn Open Silk)
- 2026-11-29 — <!-- [2026-11-29 10:53 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-3 B1 — chủ chốt "đổi hẳn" --> **26 mã action đổi gạch dưới → gạch nối** (`cake.catalog_item.create` → `cake.catalog-item.create`, `cake.order_request.save` → `cake.order-request.save`…), khớp `bizcity_action@1` và `ID_RE` của lõi; `ACTION_ID_RE` của hợp đồng nay chỉ nhận gạch nối. **Phá vỡ** với bên gọi theo **mã** (MCP, công cụ ngoài) — theo STD-ACT-6 đây là thay đổi lớn của module, cần nâng phiên bản ở lần phát hành tới. **Không đổi:** đường REST, phong bì, tên sự kiện (`bizcity.cake.order_request.saved`… theo `bizcity_event@1`).
  - Dữ liệu cũ: dòng `audit_logs` giữ nguyên tên cũ (bảng có chuỗi băm); báo cáo gộp tên qua `LEGACY_ACTION_IDS` / `actionIdAliases()` (`@open-cake/contracts`).
  - Chống gửi lặp lúc nâng cấp: `runtime.ts` tìm khoá `action_requests` theo cả tên mới và cũ — yêu cầu gửi trước lúc nâng cấp, gửi lại sau đó, không chạy lần hai (test `evidence.http.test.ts`).

### Thêm (Lõi trước — bánh xe đóng góp)
- 2026-11-29 — <!-- [2026-11-29 01:19 AM Johnny Chu - Chu Hoàng Anh] S005-BX-3 --> khối chung "Lõi trước — bánh xe đóng góp" (`bizcity:loi-truoc@1`, chuẩn `bizcity_core_first@1`) trong AGENTS.md + `.github/pull_request_template.md` có ô "Lõi hay app?". Thứ phổ thông viết ở cake (lớp mềm 0103, outbox, hàng chờ…) đi đường A / B để lõi lớn lên.

### Added
- 2026-11-28 — S003-14b (<!-- [2026-11-28 08:18 PM Johnny Chu - Chu Hoàng Anh] S003-14b -->): gói nền **open-core v0.5.0**; yêu cầu đặt hàng lên **trục chứng từ chung** theo cách phản chiếu (`apps/api/src/orders/document.ts`): `order_requests` vẫn là bảng nguồn + trạng thái (cửa hàng gửi về), lõi giữ đầu phiếu `cake.order_request:<ULID>` (số `orderCode`, khách, cửa hàng xuất, tổng) và dòng hoạt động — gọi sau mỗi lần lưu / gửi / huỷ / sự kiện cửa hàng, cùng giao dịch. Trạng thái → nhóm chuẩn: confirmed = approved, shipped = in_progress, delivered / returned = done (trả hàng sau giao là chứng từ riêng, status_raw giữ returned), rejected / expired / cancelled = cancelled. Test orders kiểm đầu phiếu + hoạt động; 199 / 199 trên Postgres.
- 2026-11-28 — NC-003 C3: gói nền lên **open-core v0.3.1** (secrets, `users.external_sub`, tool-password từ open-ketoan); 199/199 test, typecheck, selfcheck 9/9. <!-- [2026-11-28 02:15 PM Johnny Chu - Chu Hoàng Anh] NC-003 C3 -->
- 2026-11-28 — NC-003 C2: `@bizcity/platform` + `@bizcity/contracts` cài từ Release **open-core v0.3.0** (trước: bizcity-platform v0.2.0); 199/199 test, typecheck, selfcheck 9/9. <!-- [2026-11-28 12:06 AM Johnny Chu - Chu Hoàng Anh] NC-003 C2 -->
- 2026-11-27 — NC-003 ba vai nền: AGENTS (open-cake = open-core + module), ADR-0002 (repo gói chung = open-core), PHASE-019 S019-3…6 đổi đích sang open-core. <!-- [2026-11-27 11:08 PM Johnny Chu - Chu Hoàng Anh] NC-003 — chủ chốt Q-CORE-1…4 -->
- 2026-11-25 — PHASE-007 S007-8: chụp tự động 4 màn có ảnh chuẩn trên Chrome thật, đếm phần tử chính (`npm run ui:chup`): hộp thư 100 %, danh bạ 92 %, tổng quan 100 %, bốn trạng thái 100 %. Thêm tên thật trong danh bạ, ô tìm tài khoản ở Tổng quan, thẻ "Cần cài …" + bộ thành phần ở Bốn trạng thái; test tĩnh SC-CAKE-WEB-1..3. 117 test.
- 2026-11-25 — PHASE-007 R-WEB-11: chữ hiển thị của web và ui-kit chuyển vào tệp ngôn ngữ theo khoá (`apps/web/src/i18n`, `packages/ui-kit/src/vi.ts`), test chặn chữ viết thẳng. 114 test.
- 2026-11-25 — PHASE-007 R-WEB-15: phím tắt hộp thư (↑/↓, Enter, `/`, Esc), ô tìm hộp thư thật (từ khoá trên URL), nhãn `aria-*`; kiểm giao diện trên Chrome thật bằng `playwright-core` (`npm run ui:hop-thu`, 9 / 9).
- 2026-11-25 — PHASE-007 R-WEB-10: con trỏ keyset cho hội thoại và tin (`meta.nextCursor`), `useInfiniteQueryAction` + `LoadMore`; khung chat tải tin cũ khi cuộn lên, giữ chỗ đang đọc. 113 test.
- 2026-11-25 — PHASE-007 R-WEB-9 realtime: `pg_notify` trong giao dịch của mỗi lệnh ghi / tin vào (chỉ gợi ý đơn vị + năng lực, không dữ liệu), `GET /api/v1/stream` cho đúng đơn vị, web gộp 500 ms rồi làm mới truy vấn đang hiện, tự nối lại. 112 test.
- 2026-11-25 — PHASE-007: lớp mềm `core.record.*` chạy máy chủ thật (kiểm bằng `recordDataSchema` dùng chung với form, quyền riêng từng loại, lưu trữ không xoá; `record_types` đồng bộ từ registry sau migrate). R-WEB-8 `ErrorBoundary` ở Shell + mỗi màn, cổng `POST /api/v1/system/client-errors` (≤ 10 / phút, chỉ log). 111 test.
- 2026-11-24 — PHASE-004 ☑ S004-3: màn **Khoá API** (tab thứ ba Cài đặt › Nhân viên) theo mockup đã duyệt — danh sách, tạo ⇒ hiện khoá một lần + Chép, thu hồi có xác nhận; chỉ Chủ. Tách màn Nhân viên thành `screens/staff/` (tệp < 200 dòng). 107 test.
- 2026-11-24 — PHASE-004 S004-3 (máy chủ): khoá API site `cake.apikey.{list,create,revoke}` (`settings:write`) trên bảng `api_keys` của nền; khoá `kc_…` chỉ trả một lần, lệnh có Idempotency-Key không còn lưu trường `secret` rõ vào `action_requests`; phạm vi chỉ nhận phạm vi Cake đã khai (`cake:read`). Mockup màn Khoá API chờ duyệt. 107 test.
- 2026-11-24 — PHASE-004 S004-7: màn **Cài đặt › Nhân viên** và **Vai & quyền** theo mockup đã duyệt. 8 action `cake.staff.{list,invite,update,set_active}` (`users:write`) và `cake.role.{list,create,update,rule_set}` (`settings:write`) trên bảng của nền (`users`, `tenant_roles`, `tenant_role_rules`, `user_role_assignments`), quyền hiệu lực tính bằng hàm của nền. Mời ⇒ SSO lần đầu nhận đúng vai; vai riêng (Cho / Cấm, Cấm thắng) áp ngay cho phiên đang mở; đổi vai chính ⇒ phiên cũ hết; ngưng ⇒ đăng xuất, gỡ tài khoản kênh, hội thoại về hàng chung, vé WordPress bị chặn. Sửa: vai Quản lý không còn vô tình có `settings:write` (vai chỉ lấy quyền `cake:` / `core:`, quyền nền cộng đích danh). 106 test.
- 2026-11-24 — PHASE-004 S004-7 (chủ duyệt mockup Nhân viên + Vai & quyền): chuẩn hoá phân quyền ở 40-SECURITY §2–3 theo `@bizcity/platform` — ba lớp (sổ quyền / vai hệ thống bằng hook, vai riêng Cho / Cấm, người dùng kiểu WordPress), R-CAKE-AUTHZ-1..7, SSO xuyên suốt R-CAKE-SSO-1..7 (email là người, một nơi quyết quyền mỗi app, vé đúng `aud`, ứng dụng chặn cuối). Mã khớp chuẩn: giao tài khoản kênh = `users:write` (quản lý + chủ), SSO kiểm `aud`, đồng bộ tên + `last_login_at`. 101 test.
- 2026-11-24 — PHASE-004 S004-5: phạm vi xem hội thoại theo tài khoản kênh (40-SECURITY §2) — bảng `channel_account_members` (0104), quyền rủi ro cao `cake:all-inbox-xem` (manager / owner), `care/scope.ts` một chỗ lọc kênh / hội thoại / tin / dòng thời gian (ẩn nội dung tin ngoài phạm vi) và chặn gắn nhãn / giao (404); 2 action `cake.channel.members` / `members_set` (21 / 34 action). 100 test.
- 2026-11-24 — PHASE-004 S004-6 + R-WEB-7: bằng chứng mỗi lệnh ghi (`audit_logs` cùng giao dịch, chuỗi băm của nền, thất bại cũng ghi, `meta.receipt` / `meta.replayed`, `GET /api/v1/evidence/:id`, không lưu nội dung); web khoá nút ghi kèm lý do theo quyền thật (`useCan`, `/auth/me`). 95 test.
- 2026-11-24 — PHASE-004: đăng nhập + phân quyền trên phiên / `authPlugin` / cổng vai của nền — quyền `cake:*` sinh từ action spec, 7 vai, mỗi route kiểm quyền của spec; SSO WordPress cùng khuôn vé open-ketoan; đăng nhập dev chỉ khi `CAKE_DEV_AUTH=1`; khoá API phạm vi `cake:read`; người thao tác thật vào sổ / idempotency, "của tôi" = người đăng nhập; cổng nhận Hub suy đơn vị từ tài khoản kênh; vai CSDL `cake_app` (RLS có hiệu lực, 93 test chạy dưới vai này); web: `?sso=`, màn "Cần đăng nhập".
- 2026-11-24 — PHASE-007: 4 lệnh ghi không cần Cell trên máy chủ — gắn / gỡ nhãn (`tagContact`: dòng sổ chỉ khi thực sự đổi, nhãn là dẫn xuất), giao hội thoại (`assignConversation`: dòng sổ `assign`), ghép / tách (kernel có sẵn); cổng `CareRepo` thêm `getConversation`; lỗi kernel đổi phong bì ở một chỗ (`runtime.fromKernel`); 20 / 32 action có máy chủ. 87 test.
- 2026-11-24 — PHASE-006/007: cổng nhận `POST /ingress/v1/touch` (khoá dịch vụ, HMAC thân thô, lệch ≤ 300 s, 256 KB, `X-Bizcity-Contract`) ⇒ `submitTouchIn` trên `PgCareRepo`; 7 action đọc hộp thư / danh bạ / Contact 360 / gợi ý trên Postgres; `GET /api/v1/system/actions`; web `?api=mix` tự lấy danh sách action đã có (`createMixClient`); dữ liệu dev đi qua một cửa kernel (ca vàng G1 + Zalo); `CAKE_HUB_KEY` / `CAKE_HUB_SECRET` (trống ⇒ cổng tắt). 82 test.
- 2026-11-24 — PHASE-005: cổng `CareRepo` chuyển **bất đồng bộ** (bản Postgres không hiện thực được cổng đồng bộ); "dòng còn hiệu lực" tính thuần trên tập dòng (không hỏi kho từng dòng); `PgCareRepo` (9 bảng, mọi câu kèm `tenant_id`, chỉ-thêm do trigger CSDL giữ); bộ kịch bản `care-kernel/test/scenarios.ts` chạy trên **cả** `MemoryRepo` và `PgCareRepo`; mỗi tệp test có CSDL dùng database riêng (`fresh-db.ts`); care-kernel có bản build `cake-dist`. 79 test.
- 2026-11-24 — PHASE-016: `apps/api` trên `@bizcity/platform` v0.2.0 (cài từ GitHub Release) — 32 route sinh từ action spec, 9 action danh mục chạy Postgres, idempotency, lỗi `CAKE_REASONS`, health / ready; `migrate` (nền + cake một trình chạy), `seed-dev`; compose `db · db-migrate · api · web` (`JWT_SECRET` bắt buộc, `.env.example`); web `?api=mix` (`routeByCapability`); contracts có bản build `cake-dist` cho Node. **Sửa lỗi hợp đồng** lộ khi chạy thật: `cake.catalog_price.list` nhận `pageSize` 500 > trần meta 200 của phong bì ⇒ hạ về 200; bộ giả lập nay kiểm cả phong bì; test chốt chặn trần `pageSize`. 70 test (5 tích hợp Postgres).
- 2026-11-24 — PHASE-016 bắt đầu: migration `0103_flex.sql` (lớp mềm `user_meta`, `entity_meta` có `item`, `record_types`, `records`, RLS FORCE, chỉ mục khoá indexed); áp bằng trình chạy migration chung mới của platform (P2b-1, PR #4).
- 2026-11-24 — PHASE-017 S017-7/8 (chủ duyệt mockup): theo `bizcity_spine@1.1` — cột riêng của hàng sang lớp mềm `cake.item.*`, `itemRefOf` (khoá cục bộ, không bịa id), tenant slug, `ext_version`; tạo hàng kèm giá một lần gọi; màn Hàng hoá gọn một màn (sửa giá trên dòng, ⚠ thiếu chuẩn, Kế Toán giữ ⇒ chỉ "Bán trong CRM"); Gửi giá trong chat; Cài đặt › Nguồn danh mục; `bizcity.app.json` khai danh mục cục bộ; 64 test.
- 2026-11-24 — PHASE-017 S017-5/6: migration 0102 danh mục (8 bảng, RLS FORCE, kiểm trên Postgres 16); màn Hàng hoá & Bảng giá (form kiểm bằng schema hợp đồng, cảnh báo CAT-*, khoá cột kế toán khi nguồn ketoan); action `cake.catalog_price.list`; 4 ảnh build.
- 2026-11-24 — PHASE-017 danh mục độc lập sẵn ánh xạ (ADR-0004): chuẩn H-* open-ketoan ở hợp đồng (ĐVT, thuế, SKU, tên, giá), hàng / nhóm / bảng giá / liên kết đơn vị với khối ánh xạ chung, cổng ghi `catalogWriteGate`, 8 action `cake.catalog_*`, giả lập + hàng mẫu; 00-CANON: R-CAKE-SIB-1/3 → R-CAKE-MASTER-1..5; 61 test.
- 2026-11-24 — PHASE-005 care-kernel (logic thuần): `@open-cake/care-kernel` — một cửa submitTouchIn, sổ chạm khách chỉ thêm (dòng đảo), resolver danh tính có bằng chứng, ghép / tách, contact_state dựng lại từ sổ; MemoryRepo có giao dịch; 9 test (ca vàng G1–G4 bằng fixture thật).
- 2026-11-24 — PHASE-003 S003-9: RecordTypeScreen tự sinh từ registry lớp mềm, 4 action core.record.*, Tin nhắn nhanh dùng lại lớp mềm.
- 2026-11-24 — PHASE-003 UI/UX trên hợp đồng: `@open-cake/ui-kit` (từ bản mẫu duyệt), `@open-cake/action-client` (mock kiểm hợp đồng / http / hook React), `apps/web` 6 màn (Hộp thư, Danh bạ, Contact 360, Kênh, Tổng quan, Bốn trạng thái); 11 ảnh build; 38 test.
- 2026-11-24 — PHASE-002 nền hợp đồng: `@open-cake/contracts` (zod) — phong bì / lỗi / sự kiện / action spec, trục contact, bizcity_touch@1, bizcity_channel_command@1, bizcity_contact@1, 19 action, registry lớp mềm, fixture + bộ mẫu Shop Hoa Mai; 25 test.
- 2026-11-24 — ADR-0003: nền hợp đồng + UI/UX trước, open-ketoan sau.
- 2026-11-24 — khởi tạo: README, BIZCITY OPEN CANON v1, 00-CANON, ADR-0001, PHASE-001 kiến trúc, AGENTS.md. Chưa có mã.
