<!-- [2027-01-01 01:17 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — lane 1: nâng lõi 0.9.18, bảng năng lực nền, máy nộp chứng từ sang Kế toán -->
# Lane 1 — Hội tụ lõi và độ tin cậy

> Tệp này trả lời một câu: Open CRM (open-cake) phải làm gì để đứng vững trên Open Backend 0.9.18, và các lane khác được phép dựa vào năng lực nào của lõi. Ba trụ của hệ là Open Backend (nền, chuẩn, chứng từ, đồng bộ, quyền), Open Kiot (bán hàng, hàng hoá, thực hiện đơn) và Open-Kế toán (sổ cái, công nợ, đối tượng). Open CRM là ứng dụng đứng trên ba trụ đó, nên phần nào trụ đã có mẫu đang chạy thì Open CRM theo mẫu đó. Nội dung của trục `contact_id` (danh tính, sổ chạm, Contact 360, nội dung sự kiện) nằm ở lane 0; tệp này chỉ lo máy chạy bên dưới.
>
> **Hai quyết định của chủ dự án ngày 2027-01-01 làm đổi tệp này:** (a) đơn của Open CRM là đơn bán độc lập, song song với Kiot, đi thẳng sang phễu Store Day của Open-Kế toán; (b) đường Open POS trong open-cake bị gỡ hẳn. Vì vậy tệp thêm máy nộp chứng từ (mục 2.9, 4.9) và chốt thứ tự gỡ trước, nâng lõi sau (mục 4.3).

**Mốc đo:** open-cake `a073c73` · lõi đang ghim 0.9.7 · lõi đích [0.9.18](https://github.com/hoanganh8389/open-backend/tree/v0.9.18) · lõi `main` `37bd501` · open-kiot `5c8640e` · open-ketoan `50703aa`. Lane này **chỉ đọc mã**: không chạy test, không cài gói, không dựng cơ sở dữ liệu. Mọi câu "sẽ hỏng" là suy ra từ mã và từ quy tắc RLS, phải được chứng minh bằng test đỏ ở mục 6.

**Cách ghi đường dẫn:** `apps/…`, `packages/contracts/…`, `db/…` là của open-cake. `P/x.ts:n` là `packages/platform/src/x.ts` dòng n của lõi ở tag v0.9.18, nhập bằng `@bizcity/platform/x`. `S/` là `packages/server/src/`, nhập bằng `@bizcity/server`. `C/` là `packages/contracts/src/`, nhập bằng `@bizcity/contracts`.

## 1. Kết luận

1. Chưa được đổi số phiên bản lõi ngay. Từ migration lõi 0039, truy vấn chạy khi chưa biết đơn vị đọc ra **0 dòng mà không báo lỗi**. Open CRM có mười chỗ dính lỗi này; nặng nhất là đăng nhập, cổng nhận tin và các vòng gửi lại. Hai chỗ thuộc đường Open POS sẽ mất theo khi gỡ đường đó, còn tám chỗ phải sửa.
2. Migration `0101_care_kernel.sql` của open-cake định nghĩa lại hàm RLS theo kiểu mở. Bản cài **mới** trên lõi 0.9.18 sẽ mở lại RLS và không qua được kiểm sẵn sàng; bản cài **nâng cấp** thì đóng đúng. Handoff và PR #72 chưa nêu lỗi này.
3. Đa số test hiện chạy bằng siêu người dùng của PostgreSQL nên không thấy lỗi RLS. Việc đầu tiên là cho mọi test chạy dưới vai ứng dụng.
4. Lõi 0.9.18 có máy cho hầu hết phần Open CRM thiếu, nhưng không phải máy nào cũng có trụ đang dùng. Mục 2.8 ghi mẫu Kiot và Kế toán **đang chạy**; Open CRM theo mẫu đó. Máy nhận–gửi giữa hai bản cài, xuất nền và nhập nền của lõi thì chưa thấy app nào gọi.
5. Máy nộp chứng từ sang Kế toán **chưa có trong lõi**. Lõi có khuôn chứng từ và máy gửi sự kiện một lần; phần theo dõi một chứng từ qua chờ duyệt, đã ghi, gửi lại, huỷ, đối soát chỉ có ở Kiot và phần lớn tách được. Đề xuất: mở đề nghị cho lõi ngay, đồng thời làm trước ở open-cake thành một gói rời để lõi nhận về.
6. open-cake chưa có CI, chưa có sự kiện outbox nào, chưa có đăng nhập bằng mật khẩu cho bản đứng một mình, chưa diễn tập nâng cấp hay khôi phục.
7. Thứ tự: test dưới vai ứng dụng → **gỡ đường Open POS** → sửa chỗ thiếu đơn vị còn lại, gỡ hàm RLS ở 0101 → đổi ghim 0.9.18 → diễn tập nâng cấp → outbox → máy nộp Kế toán → các phần còn lại.

## 2. Hiện trạng đo được

### 2.1 Vì sao thiếu đơn vị là hỏng

Hàm `public.bizcity_tenant_visible(bigint)` quyết định vai ứng dụng thấy dòng nào. Trước 0039, thiếu đơn vị thì thấy hết. Từ [0039](https://github.com/hoanganh8389/open-backend/blob/v0.9.18/packages/platform/db/migrations/0039_platform_dong_khi_thieu_don_vi.sql), thiếu đơn vị thì không thấy dòng nào của đơn vị; ghi thì bị từ chối. Chỉ dòng có `tenant_id` rỗng và phiên mở phạm vi hệ thống được miễn. Siêu người dùng và vai BYPASSRLS vẫn bỏ qua RLS; chủ bảng thì không, vì các bảng đặt FORCE. Bảng `tenants` không bật RLS (đã tìm `ROW LEVEL` cho `tenants` trong mọi migration lõi, không có), nên tra đơn vị theo mã vẫn chạy.

Lõi cho hai cách sửa, dùng đúng hoàn cảnh:

| Hoàn cảnh | Dùng | Có từ |
|---|---|---|
| Đã biết đơn vị nhưng chạy ngoài yêu cầu đã đăng nhập | `withRequestContext` (`P/core/request-context.ts`) hoặc `withKnownTenant(conn, tenantId, fn)` (`P/core/security/tenant-bind.ts:19`) | cách đầu chạy được cả ở 0.9.7; cách sau chỉ có ở lõi mới |
| Phải hỏi "đơn vị nào có việc" | `registerSystemScopeReason('app:cake.…')` (`P/core/security/system-scope.ts:61`) rồi `withSystemScope(db, lyDo, fn)` (`:91`) | 0.9.18 |

`withKnownTenant` giữ nguyên đơn vị đã có trong ngữ cảnh, không đổi sang đơn vị khác. `withSystemScope` từ chối lý do chưa đăng ký. Trong `fn` phải dùng `tx` được truyền vào, không dùng `db`.

### 2.2 Từng chỗ Open CRM hỏng dưới 0039

| # | Chỗ | Vì sao hỏng, người dùng thấy gì | Sửa | Việc |
|---|---|---|---|---|
| 1 | `apps/api/src/auth/routes.ts:44,46,51` `issue()` | Đọc, tạo, cập nhật `users` trên `db` trần. Người cũ không tìm thấy, người mới không ghi được: **không ai đăng nhập được**, cả SSO lẫn dev-login | Bọc `issue()` trong `withRequestContext` với `tenant.id` | S020-102 |
| 2 | `apps/api/src/care/ingress.ts:52` → `care/channel-link.ts:35` | Khoá máy kết nối đúng vẫn bị trả "Khoá máy kết nối không đúng" | Đơn vị có sẵn trong khoá `ckn.<đơn vị>.…`: bọc phần đọc bằng đơn vị đó, rồi vẫn so khoá và chữ ký | S020-103 |
| 3 | `apps/api/src/care/ingress.ts:61-63` tra chủ tài khoản kênh | Đường máy kết nối đã biết đơn vị; đường Hub thì chưa. Mọi tin vào bị trả `CAKE_CHANNEL_NOT_CONNECTED` | Máy kết nối: dùng `conn.tenantId`. Hub: `withSystemScope` với lý do `app:cake.ingress-tenant`, chỉ đọc `tenant_id` | S020-103, S020-105 |
| 4 | `apps/api/src/care/ingress.ts:67,69` | `submitTouchIn` ghi sổ khi chưa gắn đơn vị: bị từ chối ghi | Bọc cả ghi sổ và `notifyChanged` trong `withRequestContext` | S020-103 |
| 5 | `apps/api/src/orders/service.ts:142` `retryQueuedOrders` | Tìm đơn đến hạn ra 0 dòng: đơn chờ gửi **không bao giờ được gửi lại, không có lỗi** | Không sửa: mất theo đường Open POS nếu gỡ trước khi nâng lõi | S020-4xx (lane 4) |
| 6 | `apps/api/src/orders/service.ts:158` `reconcileSentOrders` | Như trên: không còn đối chiếu đơn đã gửi | Như trên | S020-4xx (lane 4) |
| 7 | `apps/api/src/care/send.ts:86` `retryChannelCommands` | Như trên: tin kẹt ở "đang chờ", không chuyển sang "chưa rõ đã gửi" sau 10 phút | `withSystemScope`, lý do `app:cake.due-work`, chỉ cho câu tìm; phần xử lý từng lệnh ở `:88` đã vào đúng đơn vị | S020-105 |
| 8 | `apps/api/src/connector-link.ts:20,28,29` | Trong compose, việc này chạy bằng siêu người dùng nên hiện qua được. Ở PostgreSQL thuê ngoài (chủ CSDL không phải siêu người dùng) thì hỏng | Bọc sau khi tra được `t.id` | S020-103 |
| 9 | `apps/api/src/seed-dev.ts:33-61` | Cùng điều kiện số 8. Trong test có đặt `DB_SET_ROLE` thì hỏng ngay (đã được ghi nhận ở `apps/api/test/pos-events-rls.http.test.ts:54`) | Bọc phần sau dòng 32 | S020-103 |
| 10 | `db/migrations/0101_care_kernel.sql:10-13` | Xem mục 2.3 | Xem mục 4.2 | S020-104 |

Đã kiểm và **không** hỏng: `apps/api/src/orders/pos-events.ts:37-47` (PR #72 đã sửa); `apps/api/src/stream.ts:26` (chỉ LISTEN, không đọc bảng); `apps/api/src/storage/routes.ts` đường `/files/v1/*` (kiểm vé ký rồi đọc kho tệp, không đọc CSDL); `apps/api/src/migrate.ts:22-34` (`record_types` không theo đơn vị). `apps/api/src/loops.ts:20-27` chỉ gọi ba hàm ở dòng 5–7. Tệp `pos-events.ts` cũng bị gỡ cùng đường Open POS.

### 2.3 Hàm RLS bị định nghĩa lại ở 0101

Trình migration sắp mọi tệp theo tên (`P/db/migrate.ts`, `planMigrations`). Do đó thứ tự khác nhau giữa hai loại bản cài:

| Bản cài | Thứ tự | Kết quả |
|---|---|---|
| Mới, thẳng 0.9.18 | 0001 → … → 0039 (đóng) → **0101 (mở)** | RLS mở. Readiness báo `UAR_RLS_FAIL_OPEN` ở mọi hồ sơ (`S/index.ts:336-347`, `P/core/security/rls-guard.ts`) |
| Nâng từ 0.9.7 | 0001 → 0027 → 0101 đã áp từ trước → 0028 → … → 0039 (đóng) | RLS đóng |

Thân hàm trong 0101 giống hệt thân hàm ở migration lõi 0001 dòng 3192-3199. Vậy đoạn đó chưa từng thêm hành vi gì, và gỡ nó đi không đổi kết quả trên lõi 0.9.7.

### 2.4 Test có che lỗi không

`apps/api/test/fresh-db.ts` tạo CSDL bằng `TEST_DATABASE_URL`. Chỉ bảy tệp đặt `DB_SET_ROLE` sang vai ứng dụng: `auth`, `diagnose`, `evidence`, `pos-events-rls`, `records`, `scope`, `staff` (đều `.http.test.ts`). `orders`, `send`, `inbox`, `channel-link`, `catalog`, `files` không đặt. Nếu tài khoản test là siêu người dùng, các test này vẫn xanh khi lỗi ở mục 2.2 đã xảy ra. Bộ test cho vòng gửi lại cũng dùng cửa hàng giả và Hub giả, nên chưa phải kiểm trên hệ thật.

**Một điểm phải giữ khi gỡ Open POS:** `pos-events-rls.http.test.ts` là tệp duy nhất dựng RLS kiểu đóng trên lõi 0.9.7 (hằng `FAIL_CLOSED`, dòng 18-23). Phải chuyển phần dựng đó vào `fresh-db.ts` trước khi xoá tệp, nếu không open-cake mất luôn phép kiểm RLS đóng.

Không có biến `TEST_DATABASE_URL` thì mọi `describe.skipIf(!url)` bị bỏ qua. Bộ test vẫn có thể xanh mà chưa chạm PostgreSQL.

### 2.5 Các phần còn lại

| Phần | Đo được |
|---|---|
| CI (S016-7) | Không có `.github/workflows`. Chỉ có hook máy cá nhân `.githooks/pre-push` → `tools/hook-truoc-day.mjs`; thiếu công cụ thì in "BỎ QUA" và vẫn cho đẩy |
| `scripts/` (S016-9) | Thư mục chưa tồn tại, nhưng `AGENTS.md:45,55` vẫn dặn chạy `node scripts/so-tiep-theo.mjs` |
| Outbox (S005-6) | Không có lời gọi `emitEvent` nào trong `apps/api/src`. Hợp đồng đã khai `emits` (vd `packages/contracts/src/cake/actions.ts:124-152`) nhưng không máy nào phát |
| Action trả 501 | Năm: `cake.message.draft`, `cake.comment.reply`, `cake.contact.lookup`, `cake.contact.resolve`, `cake.contact.link`. Đo bằng cách so mã action trong `packages/contracts/src` với mã xuất hiện trong `apps/api/src`; trả lỗi ở `apps/api/src/action-routes.ts` |
| Module | `apps/api/module/bizcity.module.json` 0.1.0, 57 action. `requires.capabilities` rỗng; không khai `ports`, `degradation`, `secrets`. `apps/api/src/module.ts:28` đặt `required: true` |
| Ngữ cảnh handler | `cakeCtx` (`apps/api/src/actions.ts:41-44`) chỉ đưa `tx`, `tenantId`, `actor`, `userId`, `can`. Handler **chưa với tới** `ctx.events`, `ctx.documents`, `ctx.notify`, `ctx.secrets` của lõi |
| Gọi mạng trong giao dịch | `apps/api/src/orders/service.ts:113-138` và `apps/api/src/care/send.ts:59-82` gọi HTTP khi giao dịch còn mở. Bên kia nhận xong mà giao dịch lùi lại thì mất dấu đã gửi |
| Đăng nhập khi đứng một mình | Chỉ có SSO WordPress và dev-login. Chưa có email + mật khẩu (`docs/NO-CHUAN-NEN.md`, nợ 3) |
| Nhiều site | S014-1…6 chưa làm; `S016-4` chưa làm |

### 2.6 Chỗ handoff lệch với mã

| Handoff | Mã cho thấy |
|---|---|
| Rủi ro nâng lõi nằm ở vòng nền và PR #72 | Thêm hai chỗ nặng hơn: hàm RLS ở 0101 và đăng nhập |
| Bật outbox/sync của lõi như một phần có sẵn | Lõi có máy, nhưng chưa thấy app nào khai bên gửi hoặc bên nhận (mục 2.7); Kiot và KT nói chuyện qua hàng đợi riêng (mục 2.8) |
| G20: tắt rồi bật lại module | CRM là module bắt buộc của app này. G20 chỉ chứng minh được trên module tuỳ chọn, ví dụ gửi hàng loạt |
| Đơn đi CRM → Kiot → Kế toán; Kiot là S1 | Đã đổi theo quyết định 2027-01-01: S1 là CRM → Kế toán trực tiếp; đường Open POS bị gỡ; chuyển đơn cho Kiot là tuỳ chọn, ưu tiên thấp |
| `stream.ts` nghi hỏng vì RLS | Không đọc bảng nên không liên quan RLS |

### 2.7 Bảng năng lực lõi 0.9.18, và ai đang dùng thật

"Dùng thật" nghĩa là có lời nhập trong mã chạy của app, không tính test. Đã quét `apps/`, `modules/`, `packages/` của ba repo, tìm lời nhập từ `@bizcity/platform`, `server`, `module-sdk`, `web-shell` và tên hàm. "—" nghĩa là **không thấy trong phạm vi quét đó**. Viết tắt: KT = Open-Kế toán.

**A. Nền chung đã có app dùng: dựa vào được**

| Năng lực | Symbol · nơi khai | Mức ở lõi | Kiot | KT | Cake |
|---|---|---|---|---|---|
| Action, chống gửi lặp, bằng chứng | `defineAction` `P/core/actions.ts:492`, `runAction` `:579` | có máy | `apps/api/src/actions/ban-hang-doc.ts:6` | `apps/api/src/addins/tro-ly/index.ts:31` | `apps/api/src/actions.ts:14` |
| Trục chứng từ: đầu phiếu, trạng thái, bản phản chiếu | `defineDocumentType` `P/core/document-spine.ts:51`, `documentSpine` `:182` (`create`, `update`, `transition`, `mirror`, `note`, `archive`, `activities`) | có máy | `apps/api/src/actions/cho-tien.ts:9` | `apps/api/src/modules/khung-chung-tu/khung-chung-tu.routes.ts:19` | `apps/api/src/orders/document.ts:7` (chỉ `mirror`) |
| Phiên bản, liên kết, đính kèm, đánh số, ký chứng từ | `documents` `P/core/documents.ts:110` (`saveVersion`, `versions`, `link`, `links`, `attach`, `nextNumber`, `sign`); trong action là `ctx.documents` `P/core/actions.ts:205` | có máy | `apps/api/src/don-online/doc.ts:6` | `apps/api/src/core/documents.ts:4` | — |
| Outbox và người nghe trong app | `emitEvent` `P/core/events.ts:229`, `defineSubscriber` `:178`, `registerSubscribers` `:192`; trong action là `ctx.events.emit` | có máy | `apps/api/src/ke-toan/keo-ve.ts:86`, `su-kien.ts:116` | `apps/api/src/modules/catalog/catalog-notify.ts:40` | — |
| Việc hẹn giờ | `defineSchedule` `P/core/jobs.ts:148`, `registerJobs` `:225` | có máy | `apps/api/src/hoa-don/nhac.ts:34` | `apps/api/src/modules/co-cau/lich-co-cau.ts:158` | — |
| Vòng nền có khoá lượt | `leased` `S/lease.ts:68`, tham số `loops` của `createServer` | có máy | — | — | `apps/api/src/loops.ts:18` |
| Phạm vi hệ thống có lý do | `withSystemScope` `P/core/security/system-scope.ts:91` | có máy | `apps/api/src/moi-cua-hang.ts:6` | `packages/kernel/src/modules/documents/posting.metrics.ts:15` | — (0.9.7 chưa có) |
| Luồng trạng thái | `parseWorkflow` `P/core/workflow.ts:278`, `Workflow` `:189` | có máy; đây là máy trạng thái chứng từ, **không phải** công cụ kịch bản tự động | kiểu dữ liệu | `apps/api/src/modules/access/workflows.ts:50` | — |
| Thực thể và màn khai báo (sinh danh sách, biểu mẫu) | `defineEntity` `P/entity/entity.ts:322`, `defineScreen` `P/entity/screen.ts:135` | có máy | `apps/api/src/ke-toan/man-hinh.ts:23,69` | `modules/tra-cuu/api/ho-so.ts:24` | — |
| Việc có hạn, hoàn tất | `taskCreateAction` `P/entity/collab.ts:66`, `taskCompleteAction` `:100` | có máy | — | `modules/tra-cuu/api/ho-so.ts:108,112` | — |
| Bàn làm việc, ghế, nghĩa vụ trong ngày | `createServer({ workspace: true })`, `defineDesk` `P/core/workspace/registry.ts:99`, `defineDuty` `:114`, `openWorkspace` `P/core/workspace/seats.ts:124` | có máy | — | `apps/api/src/main-uar.ts:169`, `modules/pos/api/dong-ngay.ts:78` | — |
| Thông báo trong app | `sendNotification` `P/core/notify.ts:33`, `myNotifications` `:71`; trong action là `ctx.notify.send`; chuông `@bizcity/web-shell/notify-bell` | có máy | `apps/api/src/cua-hang/thong-bao.ts:7` | `apps/api/src/modules/system/notify.actions.ts:12` | — |
| Cài đặt theo đơn vị | `registerModuleSettings` `P/core/settings.ts:137`, `getSetting` `:392`, `setSetting` `:450` | có máy | `apps/api/src/actions/ca.ts:14` | `apps/api/src/app.ts:51` | — |
| Bí mật mã hoá theo đơn vị | `registerModuleSecrets` `P/core/secrets.ts:193`, `secretsFor` `:225` | có máy | `apps/api/src/ke-toan/ket-noi.ts:7,49` | `apps/api/src/phan-he/mua-hang/ai/cau-hinh.ts:27` | — (có bản riêng) |
| Đăng nhập, người dùng, vai | `AUTH_ACTIONS` `P/core/auth-actions.ts:354`, `USER_ACTIONS` `:359`; hoặc `createServer({ auth: true })` `S/index.ts:107` | có máy | `apps/api/src/server.ts:15,48` | một phần, `apps/api/src/modules/access/access.routes.ts:45` | — |
| Khoá API | `API_KEY_ACTIONS` `P/core/api-key-actions.ts:111` | có máy | — | `apps/api/src/modules/access/access.routes.ts:43` | — (có bản riêng) |
| MCP | `mountMcpRoutes` `P/core/mcp.ts:234`; duyệt lệnh ghi `POST /api/v1/mcp/approve` `:280` | có máy; công cụ sinh từ `expose.mcp` + `expose.ai` của action | — | `apps/api/src/phan-he/loi.ts:42,121` | — |
| Webhook ký ra app ngoài | `registerAppManifests` `P/core/apps.ts:125`, `signWebhook` `:172` | có máy; gửi ngoài giao dịch | — | `apps/api/src/app.ts:199` | — |
| Việc soạn dở | `DRAFT_ACTIONS` `P/core/draft-actions.ts:202` | có máy; giữ bản đang nhập của nhân viên, **không phải** cổng duyệt gửi | — | `apps/api/src/modules/system/tuy-chon-ca-nhan.ts:39` | — |
| Cổng giữa module | `definePort` `P/core/ports.ts:85`, `providePort` `:98` | có máy | — | `packages/ledger-port/src/approval.ts:33` | — |
| Che trường theo quyền | `maskFields` `P/core/field-mask.ts` | có máy | — | `apps/api/src/modules/doc-refs/doc-ref.routes.ts:32` | — |
| Từ điển nhiều ngôn ngữ | `defineMessages` `P/core/i18n.ts:54`; web `@bizcity/web-shell/i18n` | có máy | — | `apps/api/src/modules/access/desks.ts:94` | — |
| Bằng chứng, niêm phong theo ngày | `EVIDENCE_ACTIONS` `P/core/evidence-actions.ts:108`, `evidenceSealSubscriber` `P/core/evidence-export.ts:361` | có máy | — | `apps/api/src/app.ts:58` | — (có đường đọc riêng) |
| Sao lưu một bản cài | `createBackup` `S/index.ts:511`, `verifyBackup` `:528`, `restoreInstance` `:537` | có máy | — | `apps/api/src/cli/sao-luu.ts:73` (chỉ sao lưu) | — |
| Nhiều site: sổ site, cấp, nâng cấp, sao lưu | `P/db/site-registry.ts`, `site-provisioner.ts:165`, `site-migrate.ts:122`, `site-backup.ts:247` | có máy | — | `apps/api/src/cli/site.ts:31-46` | `siteMode` ở `apps/api/src/storage/index.ts:10` |
| Bàn soi vận hành | `INSPECTOR_ACTIONS` `P/inspect/actions.ts` | có máy | do `createServer` gắn | do `createServer` gắn | `apps/api/src/core-reads.ts:8` |
| Cài module | `installModules` `S/index.ts:603` | có máy | `apps/api/src/migrate.ts:26` | đường riêng | `apps/api/src/migrate.ts:42` |

**B. Lõi có máy và có test, nhưng chưa thấy app nào dùng: Open CRM sẽ là app đầu tiên**

| Năng lực | Symbol · nơi khai | Test ở lõi (`packages/platform/test/`) | Lưu ý cho lane dùng |
|---|---|---|---|
| Gửi sự kiện sang bản cài khác | `registerPeer` `P/core/peer-delivery.ts:181`, `pingPeer` `:244`, vòng 1 giây `:563` | `peer-delivery`, `peer-circuit`, `sync-peers` | Gọi mạng ngoài giao dịch, có ngắt mạch, thử lại, việc chết |
| Kênh gửi ra ngoài bất kỳ | `registerOutboundChannel` `P/core/peer-delivery.ts:97` | `peer-delivery` | KT đi qua máy này gián tiếp bằng webhook. Không đủ cho chứng từ kế toán (mục 2.9) |
| Nhận sự kiện từ bản cài khác | `registerPeerSource` `P/core/sync-inbound.ts:58`, `mountSyncInbound` `:166`, `registerInboxHandler` `P/core/sync-inbox.ts:88` | `sync-inbound`, `sync-inbox` | Phải gắn đường nhận; vòng xử lý hộp nhận tự chạy khi `events: true` |
| Kéo dữ liệu theo trục, đối soát | `pullAxis` `P/core/sync/pull.ts:426`, `mountSyncPull` `:175`, `reconcileAxis` `P/core/sync/reconcile.ts:174`, `replicaProjector` `P/entity/replica.ts:73` | `sync-pull`, `sync-receiver`, `sync-reconcile` | `C/sync.ts` chỉ là lược đồ và hàm thuần (`decideApply` `:81`, `diffDigest` `:131`); máy nằm ở `P/core/sync/` |
| Công việc một lần chạy nền | `defineJob` `P/core/jobs.ts:175` | `jobs`, `jobs-run-at` | |
| Danh sách tự khai, xuất CSV/XLSX | `defineListAction` `P/core/list.ts:443`; xuất nền `EXPORT_JOBS` `P/core/list-export.ts:148`, `EXPORT_ACTIONS` `:253` | `list-export-nen` | Đồng bộ tối đa 10.000 dòng; nền 200.000 dòng (XLSX 100.000): `P/core/list.ts:107-118` |
| Nhập nền từ bảng tính | `startImportJob` `P/entity/import-jobs.ts:257`, `IMPORT_JOBS` `:250` | `import-nen`, `entity-import-file` | Đi cùng `defineEntity`; bảng `contacts` không phải thực thể của lõi, lane 3 phải quyết đường nhập |
| Thao tác hàng loạt | `BULK_ACTIONS` `P/entity/bulk.ts:145`, tối đa 500 dòng `:41` | UNKNOWN | |
| Tải tệp lên có kiểm quyền, đường tải ký | `mountFileUploads` `P/core/file-links-upload.ts:150`, `mountFileLinks` `P/core/file-links.ts:183` | `ob11-upload`, `file-links` | Tối đa 15 MB mỗi tệp (`P/core/documents.ts:62`), lưu trên đĩa. Open CRM cho tới 25 MB và có R2: **giữ kho tệp riêng** |
| Luồng thông báo trực tiếp | `mountNotificationStreamRoutes` `P/core/events-stream.ts:112` | `ob-l3-dispatcher-notify` (gần nhất) | Chỉ mang thông báo, không thay luồng "có tin mới" |
| Quy tắc thông báo, email, webhook thông báo | `defineNotificationRule` `P/core/notify-rules.ts:191`, `registerBundledNotificationSenders` `P/core/notify-senders.ts:245`, `NOTIFY_WEBHOOK_ACTIONS` `P/core/notify-webhook-actions.ts:159` | `notify-rules`, `ob13-*` | Gửi cho **nhân viên**, không phải kênh gửi khách |
| Tài liệu OpenAPI | `createServer({ openapi: true })` | `ob06-openapi` | Sinh từ `expose.http`. Action của Open CRM khai `expose: {}` (`apps/api/src/actions.ts:53`) nên **sẽ không hiện** |
| Lịch làm việc của chi nhánh | cổng `WORKSPACE_CALENDAR` `P/core/workspace/calendar.ts:27` | — | App phải tự cung cấp. Đây **không phải** lịch hẹn khách |
| Bật / tắt module theo đơn vị | `MODULE_ACTIONS` `P/core/module-lifecycle.ts:392`, `setModuleEnabled` `:299` | `packages/server/test/at15-uninstalled` | Tắt không xoá dữ liệu; module `required` không tắt được |
| Nhập lại mật khẩu cho việc rủi ro cao | `requireStepUp` `P/core/step-up.ts:55` | UNKNOWN | |

**C. Chỉ có kiểu dữ liệu, không có máy**

| Thứ | Nơi khai | Hệ quả |
|---|---|---|
| Dòng chứng từ | `documentLineSchema` `C/documents.ts:94` | Lõi **không có bảng dòng chứng từ** (đã tìm `document_lines` trong migration và mã nguồn lõi). Dòng đơn vẫn do Open CRM giữ; ảnh chụp lưu bằng `documents.saveVersion` |
| Cổng giao chứng từ cho kế toán, đọc danh mục | `ACCOUNTING_INTAKE_PORT` `C/cer-purchase.ts:49`, `MASTERDATA_READ_PORT` `:54` | Chưa thấy app nào cung cấp theo hai khoá này. KT cung cấp danh mục qua cổng `MASTERDATA` khác (`packages/ketoan-legacy/src/index.ts:18`) |

**D. Có trên `main` của lõi, chưa phát hành: không được dựa vào**

| Thay đổi | Ảnh hưởng tới Open CRM khi có bản sau |
|---|---|
| Migration 0042: chỉ thành viên vai hệ thống mới mở được phạm vi hệ thống; định nghĩa lại hàm RLS | Bản cài mới còn 0101 cũ sẽ đè mất kiểm này. Đây là lý do gỡ hẳn, không chép thân hàm 0039 vào migration mới. Vai chạy migration cần quyền CREATEROLE |
| Migration 0040: quyền mới do module thêm **không tự cấp** cho đơn vị đã có | Mọi lane thêm quyền `cake:*` phải có bước mở quyền khi nâng cấp |
| Migration 0043: `scope_id` của lần gán vai chuyển sang chữ | Kiểm `apps/api/src/auth/staff.ts` khi nâng |
| Dừng ghi khi còn migration chưa áp; sao lưu đọc đủ dòng dưới RLS (L-333); 14 người đăng nhập cùng lúc không cạn kết nối (L-382) | Nên có trước khi đưa bản nhiều người dùng ra thật |

Nguồn: [CHANGELOG `main`](https://github.com/hoanganh8389/open-backend/blob/main/CHANGELOG.md) và [bản nháp hướng dẫn nâng cấp](https://github.com/hoanganh8389/open-backend/blob/main/docs/UPGRADING-AFTER-0.9.18.md).

### 2.8 Mẫu đang chạy ở Kiot và Kế toán mà Open CRM theo

Bảng 2.7 nói lõi có gì. Bảng này nói hai trụ **đang ghép các mảnh đó thế nào**, và cột cuối chốt Open CRM theo mẫu của ai.

| Việc | Mẫu đang chạy | Open CRM hiện làm | Theo mẫu nào |
|---|---|---|---|
| Tìm đơn vị có việc đến hạn | Kiot: một tệp [`moi-cua-hang.ts:10-15`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/moi-cua-hang.ts), `acrossShops(DUE_WORK, đọc)`; biết cửa hàng rồi mới vào `withRequestContext` | Truy vấn trần trong vòng nền | Kiot (S020-105) |
| Đổi nghiệp vụ thành việc gửi đi | Kiot: action phát `kiot.*` vào outbox → `defineSubscriber` [`ke-toan/su-kien.ts:116`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/ke-toan/su-kien.ts) → thêm dòng vào bảng hàng đợi riêng → vòng nền gửi | Ghi thẳng bảng lệnh, không có sự kiện | Kiot (S020-110, S020-120) |
| Gọi mạng | Kiot: nhận việc trong giao dịch ngắn, gọi ngoài giao dịch, chốt trong giao dịch khác ([`ke-toan/gui.ts`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/ke-toan/gui.ts)) | Gọi khi giao dịch còn mở | Kiot (S020-211, S020-120) |
| Tin nhắn không được gửi đôi | Kiot [`bao-zalo/gui.ts:31-36`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/bao-zalo/gui.ts): khoá dòng, đổi sang `sending`; quá hạn thành `unknown`, không tự gửi lại | Có khoá dòng (`care/send.ts:90`) nhưng không có trạng thái "đang gửi", nên máy chủ dừng giữa chừng thì lệnh được gửi lại | Kiot (S020-211) |
| Hồ sơ kết nối một đầu ngoài | Kiot [`ke-toan/ket-noi.ts:9-74`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/ke-toan/ket-noi.ts): bảng theo cửa hàng, tạm dừng có lý do, ngắt mạch sau 3 lần hỏng (2/4/8/15 phút), khoá trong kho bí mật của lõi, bắt https ngoài mạng nội bộ | Bản mã hoá riêng, không ngắt mạch | Kiot (S020-111) |
| Bản sao chỉ đọc của trụ khác | Kiot kéo phiếu bán của Kế toán: 7 ngày gần nhất mỗi 5 phút, 92 ngày mỗi ngày một lần ([`don-ke-toan/keo.ts`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/don-ke-toan/keo.ts)) | Chưa có | Kiot, cho danh mục hàng và giá |
| Nhắc việc theo giờ | Kiot [`hoa-don/nhac.ts:31-34`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/hoa-don/nhac.ts): `defineSchedule` + `sendNotification` gửi theo **quyền**, có `dedupeKey` | Chưa có | Kiot (S020-118) |
| Đăng nhập, người dùng, vai | Kiot gắn ba bộ action của lõi và chặn sửa khi Kế toán làm chủ trục đó ([`server.ts:34-48`](https://github.com/hoanganh8389/open-kiot/blob/main/apps/api/src/server.ts), mã `AXIS_MANAGED_BY_ERP`) | Mã riêng | Kiot (S020-107) |
| Tuyến HTTP | Kiot khai `expose.http`, lõi gắn tuyến; bảng tuyến sinh từ action (`server.ts:54`) | `action-routes.ts` riêng, `expose: {}` | Kiot (S020-114) |
| Việc có hạn, bàn làm việc, nghĩa vụ ngày | Kế toán: `modules/tra-cuu/api/ho-so.ts:108,112`, `apps/api/src/main-uar.ts:169`, `modules/pos/api/dong-ngay.ts:78` | Chưa có | Kế toán (lane 3) |
| MCP, webhook ký ra ngoài, cổng giữa module | Kế toán: `apps/api/src/phan-he/loi.ts:121`, `apps/api/src/app.ts:199`, `packages/ledger-port/src/approval.ts:33` | Chỉ có khai báo | Kế toán (lane 5, S019-2) |

Hai trụ **không** dùng `registerPeer` của lõi để nói chuyện với nhau. Vì vậy Open CRM cũng không mở đường đó một mình; muốn chuyển sang phải là quyết định chung của ba trụ (Q020-L1-7).

### 2.9 Máy nộp chứng từ sang Kế toán: lõi có gì, Kiot có gì

Nay có hai app cần cùng một máy: Kiot và Open CRM. Lõi 0.9.18 mới có ba mảnh:

| Mảnh ở lõi | Dùng được tới đâu |
|---|---|
| Khuôn chứng từ `ingestDocumentSchema` `C/documents.ts:564`, có `sale`, `sale_return`, `customer_payment` | Dùng ngay. Kiot dựng `LedgerDocument` từ kiểu này (`ke-toan/port.ts`) |
| `egressFetch` `P/core/egress.ts`, `secretsFor`, `emitEvent`, `defineSubscriber`, `bodyHash` `P/core/sync-wire.ts` | Dùng ngay; Kiot đang dùng cả năm |
| `registerOutboundChannel` `P/core/peer-delivery.ts:97` | **Không đủ.** Nó giao một sự kiện outbox tới khi đầu kia trả lời, rồi xong (`DeliverResult`: `done`, `skipped`, `more`, `retry`, `permanent`). Không có chỗ cho: tra lại chứng từ đang `pending`, báo huỷ sau khi đã gửi, chờ chứng từ gốc tới trước, gửi theo lô, đóng băng nội dung theo phiên bản |

`ACCOUNTING_INTAKE_PORT` chỉ là kiểu (bảng C). `reconcileAxis` đối chiếu bản sao danh mục theo trục, không đối chiếu tiền của chứng từ theo ngày. Trong `packages/*/src` của lõi không thấy hàng đợi chứng từ nào khác.

Phần của Kiot ở `apps/api/src/ke-toan/` (29 tệp, 2.334 dòng) chia được thành ba nhóm:

| Nhóm | Tệp | Nhận xét |
|---|---|---|
| **1. Tách được gần như nguyên** | `trang-thai.ts` (máy trạng thái, hàm thuần, 10 trạng thái), `port.ts` (cổng `AccountingPort`), `http.ts` (gọi API Kế toán), `ket-noi.ts` (hồ sơ kết nối, ngắt mạch), `loi.ts`, `compareDay` ở `doi-soat.ts:26`, `settleCancel` ở `huy.ts:48` | Vướng chỗ nhỏ: `http.ts` ghi cứng `sourceSystem=kiot` ở hàm `day`; tên khoá bí mật và tên bảng mang chữ `kiot` |
| **2. Tách được sau khi thay chỗ cắm** | `hang-doi.ts`, `gui.ts`, `gui-lai.ts`, `ban-ke-tiep.ts`, `huy.ts`, `kiem-truoc.ts`, `so.ts` | `mirrorSaleStatus` ghi thẳng `kiot_sale`; `contentChanged`, `listQueue` nối bảng `kiot_sale`, `kiot_return`; `withdrawIfVoided` đọc `kiot_sale`; bảng ở migration 0230 có CHECK `doc_ref` phải bắt đầu bằng `kiot.`; `so.ts`, `kiem-truoc.ts` lấy số thập phân từ `@open-kiot/retail-kernel` |
| **3. Ở lại Kiot** | `chung-tu.ts`, `nap-chung-tu.ts`, `su-kien.ts`, `ngu-canh.ts` (quầy, ca), `duoc-ghi.ts` (cắt chuyển từng quầy), `kiotDay` ở `doi-soat.ts:50`, và các tệp lệch két, chuyển kho, chuyển tiền, điều chỉnh kho, đổi hình thức, thu tiền, tiền ship, tự kiểm, kéo về, màn hình | Nghiệp vụ bán tại quầy. Open CRM viết phần tương ứng của mình: đơn CRM thành `sale`, đơn trả thành `sale_return`, thu tiền thành `customer_payment` |

Bốn luật trong nhóm 1 và 2 phải giữ nguyên khi tách:

1. Chỉ nói "đã ghi sổ" khi Kế toán trả `posted`. Trả `unchanged` hoặc hết giờ thì tra lại, không tự suy ra.
2. Nội dung được đóng băng **trước** khi gọi mạng. Gửi lại luôn đúng bản đó; đổi nội dung là phiên bản mới, bản cũ mang mã `SUPERSEDED`.
3. Báo huỷ thì đổi sang `unknown_timeout` trước khi gọi, vì Kế toán có thể huỷ xong mà trả lời bị mất.
4. Khoá sai hoặc thiếu quyền thì dừng cả kết nối kèm lý do; lỗi của một chứng từ chỉ dừng chứng từ đó.

Khác với tin nhắn cho khách, chứng từ **được** tự gửi lại khi hết giờ, vì cửa nạp của Kế toán chống trùng theo `docKey` và phiên bản. Hai máy phải tách nhau, không dùng chung một luật thử lại.

**Phễu Store Day phía Kế toán chưa mở cho app ngoài.** Ở `50703aa`, `registerStoreDayScope` và `registerStoreDaySource` chỉ được gọi trong test; mã chạy mới có phần định nghĩa. Phạm vi viết sẵn chỉ gồm tiền tố `pos:` (`apps/api/src/phan-he/ke-toan/dong-ngay/pham-vi.ts`), và `nguon.ts:9-10` chỉ giữ một nguồn, đăng ký sau đè trước. Hợp đồng `bizcity_retail_source@1` còn là bản nháp và §7 đang cấm CRM gửi `sale`. Mở phễu cho nhiều nguồn là việc của open-ketoan. Máy trạng thái của Kiot đã hiểu mã `SD-HOLD` là "Kế toán đã nhận, chờ đóng ngày" và giữ chứng từ ở `pending`, nên khi phễu mở thì phía gửi không phải đổi.

### 2.10 open-kiot đã lên 0.9.18 thế nào

open-kiot đi từ 0.9.17, ngắn hơn open-cake, nhưng bốn bài học dùng lại được (`CHANGELOG.md` mục "Đổi (lõi 0.9.18)" của [open-kiot](https://github.com/hoanganh8389/open-kiot)):

1. Mọi câu hỏi "cửa hàng nào có việc" đi qua một tệp nhỏ `apps/api/src/moi-cua-hang.ts`. Phạm vi hệ thống chỉ để đọc; xử lý chạy trong từng cửa hàng.
2. Mọi địa chỉ ghim đổi sang `open-backend` cùng lúc. Còn sót `open-silk` thì trình cài gói cài lõi hai bản.
3. Dùng `bizcity upgrade plan` và `apply`, kèm tệp khoá `opensilk.lock.json` lập từ `SHA256SUMS` có chữ ký. open-cake chưa có tệp khoá này.
4. Test chạy dưới vai ứng dụng.

open-kiot không định nghĩa lại hàm RLS nên không có bài học cho mục 2.3. open-ketoan có: nó hoãn migration lõi xuống cuối bằng hook `runLast` (`packages/ketoan-legacy/src/migrate-hooks.ts`) và có test khẳng định hàm trả sai khi thiếu đơn vị (`apps/api/test/ketoan-legacy-ban-sao.test.ts:121-123`).

## 3. Ma trận năng lực nền

Mức chấm theo thứ open-cake đang có, **trên lõi đang ghim 0.9.7**. Bằng chứng là tên tệp test có trong repo; lane này không chạy lại. Mức 60 không có nghĩa là đã đạt trên 0.9.18.

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S3 / Hub) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F00-01 | Dữ liệu đơn vị này không lộ sang đơn vị khác khi mã quên gắn đơn vị | Bản cài mới sẽ mở RLS: `db/migrations/0101_care_kernel.sql:10` | `checkRlsFailClosed` · `core/security/rls-guard`; readiness có sẵn | ADAPT | RLS đóng ngay cả khi chỉ có một đơn vị | Không đổi | S020-101, 104, 105 | 20 (chỉ `pos-events-rls.http.test.ts`, tệp sẽ bị gỡ; giữ bộ dựng) |
| F00-02 | Nhân viên đăng nhập từ WordPress | `auth/routes.ts:64` | `withRequestContext` | KEEP | Tuỳ chọn | Vé SSO từ site của shop | S020-102 | 60 (`auth.http.test.ts`) |
| F00-03 | Chủ shop đăng nhập bằng email và mật khẩu, tạo chủ đầu tiên, quên mật khẩu | Chưa có | `AUTH_ACTIONS` · `core/auth-actions`, gắn như Kiot `server.ts:48`; `createFirstOwner` · `@bizcity/server`; màn `@bizcity/web-shell/auth-screen` | REUSE | **Bắt buộc**: đây là cửa vào của bản đứng một mình | SSO chạy song song | S020-107 | 0 |
| F00-04 | Vai và quyền; quyền trong vé không vượt danh sách đã biết | `auth/authz.ts`, `auth/staff.ts` | `USER_ACTIONS`, `ROLE_ACTIONS` · `core/auth-actions`, `core/role-actions` | KEEP | Đủ bảy vai | Không đổi | S004-1, S004-2 (xong) | 60 (`auth`, `staff` `.http.test.ts`) |
| F00-05 | Nhân viên chỉ thấy hội thoại được giao | `care/scope.ts` | — (nghiệp vụ của Cake) | KEEP | Chạy đủ | Không đổi | S004-5 (xong) | 60 (`scope.http.test.ts`) |
| F00-06 | Sai quyền hoặc sai đơn vị thì mọi action đều từ chối, không để lại dấu ghi | Quyền: `stab-inherit-si02.test.ts:67`. Đơn vị: chỉ vài bảng, `auth.http.test.ts:78` | `freshDb`, `addTenant`, `signIn` · `@bizcity/testing` | ADAPT | Quét toàn bộ action | Thêm đường nhận từ app khác và MCP | S020-112 | 40 |
| F00-07 | Mỗi lệnh ghi có bằng chứng, gửi lặp không chạy hai lần | `actions.ts:47-76` | `runAction` · `core/actions` | REUSE | Chạy đủ | Cùng khoá đi sang app khác | S019-3 (xong) | 60 (`actions-core`, `evidence` `.http.test.ts`) |
| F00-08 | Tạo, thu hồi khoá API theo phạm vi | `auth/apikeys.ts` (bản riêng) | `API_KEY_ACTIONS` · `core/api-key-actions`, có hạn dùng | ADAPT | Chạy đủ | Khoá cho app khác đọc khách | S020-115 | 60 (`auth.http.test.ts:97`) |
| F00-09 | Mỗi thay đổi quan trọng phát một sự kiện, cùng giao dịch với dữ liệu | Chưa phát | `emitEvent` · `core/events` | REUSE | Người nghe trong app dùng ngay: chuông, việc hẹn | Kiot, KT, webhook cùng nghe | S005-6, S020-110 | 0 |
| F00-10 | Gửi tin ra kênh không mất dấu khi máy chủ dừng giữa chừng | `care/send.ts:59-95`, gọi mạng trong giao dịch | `withRequestContext`, `egressFetch` · `core/egress`; mẫu Kiot `bao-zalo/gui.ts` | ADAPT | Máy kết nối tự cài | Hub | S020-211 | 40 (`send.http.test.ts`, Hub giả) |
| F00-11 | Chuyển đơn cho Kiot thực hiện (tuỳ chọn, ưu tiên thấp) | Đường Open POS `orders/service.ts:113-150` bị gỡ, không dùng lại | Mẫu hàng đợi ở F00-38 | DEFER | Không cần; CRM làm trọn đơn | Kiot thành nguồn của đơn đó | — | 0 |
| F00-12 | Việc nền không chạy đôi khi có hai máy chủ | `loops.ts:20-27`; vòng gửi lại lệnh kênh không khoá lượt, dựa vào khoá dòng | Khoá từng việc như Kiot `hang-doi.ts`; `leased` · `@bizcity/server` cho vòng không khoá dòng | REUSE | Chạy đủ | Không đổi | S020-105 | 60 (`runner.http.test.ts:56`) |
| F00-13 | Nhận tin vào chỉ khi chữ ký và khoá đúng | `care/ingress.ts:46-71` | — | KEEP | Khoá máy kết nối tự cài | Khoá Hub | S020-103 | 60 (`channel-link`, `inbox` `.http.test.ts`) |
| F00-14 | Trao đổi sự kiện có biên nhận với bản cài khác | Đường nhận duy nhất `orders/pos-events.ts` bị gỡ | Lõi có `registerPeer`, `registerInboxHandler`, chưa trụ nào dùng | DEFER | Không chạy, không báo lỗi | Chờ ba trụ cùng quyết | Q020-L1-7 | 0 |
| F00-15 | Giữ bí mật kết nối mã hoá, đổi được khoá gốc | `orders/clients.ts:11-28` (bản riêng, không đổi khoá gốc được) | `secretsFor`, `rotateSecretsMasterKey` · `core/secrets`; mẫu Kiot `ke-toan/ket-noi.ts` | ADAPT | Khoá máy kết nối | Khoá Hub, cửa hàng, KT theo từng đơn vị | S020-111 | 60 (`orders.http.test.ts:110`) |
| F00-16 | Đơn hiện trên trục chứng từ chung | `orders/document.ts` | `documentSpine.mirror` · `core/document-spine` | REUSE | Đọc lại tại Cake | Trạng thái ghi sổ của Kế toán gắn vào cùng chứng từ | lane thương mại | 60 (`orders.http.test.ts:165-174`) |
| F00-17 | Cài đặt theo đơn vị, có lịch sử thay đổi | Chưa có; đang dùng biến môi trường | `registerModuleSettings`, `getSetting` · `core/settings` | REUSE | Giờ làm, thời hạn trả lời, trần gửi | Cấu hình nguồn danh mục | S011-4, S020-118 | 0 |
| F00-18 | Chuông báo cho nhân viên | Chưa có | `sendNotification` · `core/notify`; `notify-bell` của web-shell | REUSE | Khách mới, việc tới hạn | Trạng thái đơn đổi | S020-118 | 0 |
| F00-19 | Màn hình tự cập nhật khi có tin mới | `stream.ts:34` | luồng của lõi chỉ mang thông báo | KEEP | Chạy đủ | Không đổi | — | 60 (`records.http.test.ts`) |
| F00-20 | Việc chăm sóc có người nhận, hạn, nhắc | Chưa có | `taskCreateAction`, `myTasksAction` · `entity/collab` | REUSE | Chạy đủ | Tham chiếu chứng từ của app khác | S012-3 (lane 3) | 0 |
| F00-21 | Xuất danh sách ra tệp | Chưa có | `defineListAction`, `EXPORT_JOBS` · `core/list`, `core/list-export` | REUSE | Chạy đủ | Không đổi | S007-4 (lane 3) | 0 |
| F00-22 | Nhập danh sách từ bảng tính | Chưa có | `startImportJob` · `entity/import-jobs` | UNKNOWN | Chạy đủ | Không đổi | lane 3 | 0 |
| F00-23 | Tệp đính kèm: nhận, giữ, cấp đường tải ký | `storage/files.ts`, `storage/routes.ts` | có, nhưng tối đa 15 MB, chỉ lưu đĩa | KEEP | Lưu đĩa | R2 | S018-5…8 | 60 (`files.http.test.ts`) |
| F00-24 | Trợ lý bên ngoài gọi công cụ qua MCP, lệnh ghi phải có người duyệt | Chỉ khai trong hợp đồng (`expose.mcp`) | `mountMcpRoutes` · `core/mcp` | ADAPT | Tắt mặc định | Twin Brain kết nối | S013-1, S013-2 (lane 5) | 20 |
| F00-25 | Tài liệu API tự sinh | Chưa có | `createServer({ openapi: true })`; tuyến khai bằng `expose.http` như Kiot | ADAPT | Có tài liệu để tự nối | App khác đọc | S020-114 | 0 |
| F00-26 | Nhật ký, số đo, truy vết | `observability.ts` | do `createServer` lo | REUSE | Chạy đủ | Truy vết xuyên app | S016-Q4, S016-Q5 | 60 (`observability.http.test.ts`) |
| F00-27 | Máy chủ chỉ nhận khách khi CSDL và module sẵn sàng | `server-uar.ts:18` | readiness, thêm `checks.rls` | REUSE | Chạy đủ | Thêm `readinessChecks` mức cảnh báo cho kết nối | S020-105 | 60 (`runner.http.test.ts:47`) |
| F00-28 | Xem lại một yêu cầu đã chạy thế nào | `core-reads.ts` | `INSPECTOR_ACTIONS` | REUSE | Chạy đủ | Tra xuyên app | S019-9 | 60 (`core-reads.http.test.ts`) |
| F00-29 | Khai báo module khớp mã; cài lại không đổi gì | `module.ts`, `migrate.ts:39-47` | `installModules` · `@bizcity/server` | REUSE | Chạy đủ | Không đổi | S019-5 | 60 (`actions-core.http.test.ts:103`) |
| F00-30 | Tắt rồi bật lại một phần tuỳ chọn, dữ liệu còn nguyên | Chưa có module tuỳ chọn | `MODULE_ACTIONS`, `setModuleEnabled` · `core/module-lifecycle` | REUSE | Tắt gửi hàng loạt thì hộp thư vẫn chạy | Tắt kết nối thì đơn ở lại Cake | S020-113 | 0 |
| F00-31 | Hợp đồng đã hứa thì máy chủ có làm | Năm action trả 501 | — | BUILD | Ba action khách cần cho 360 | App khác gọi `cake.contact.lookup` | S020-116 và chủ từng action | 20 |
| F00-32 | Nâng cấp và lùi lại có diễn tập | Chưa có | `down/` của lõi, `bizcity upgrade plan/apply/rollback` | ADAPT | Bắt buộc | Nâng Kiot, KT độc lập | S020-106 | 0 |
| F00-33 | Sao lưu, khôi phục, đối chiếu đủ dữ liệu | Chưa có | `createBackup`, `verifyBackup`, `restoreInstance` · `@bizcity/server` | REUSE | Bắt buộc; kèm thư mục tệp | Không đổi | S020-542 | 0 |
| F00-34 | Một máy chủ phục vụ nhiều site | Chưa có | `db/site-*` | DEFER | Một site là đủ cho phase này | open-setup cấp site | S014-1…6, S016-4 | 0 |
| F00-35 | Mỗi thay đổi được kiểm tự động trước khi gộp | Chỉ hook máy cá nhân | `bizcity-evidence` · `@bizcity/testing` | BUILD | — | Thêm kiểm liên repo | S016-7 | 0 |
| F00-36 | Bộ tự kiểm chuẩn của repo | `tests/conformance/selfcheck.mjs` | — | KEEP | — | — | S016-8 (xong) | 40 |
| F00-37 | Phần chăm sóc và phần đơn không dính ruột vào nhau | `care/send.ts:15`, `care/channel-link.ts:10` nhập từ `orders/` | `definePort` · `core/ports` | ADAPT | Bán riêng hộp thư được | Tắt nộp Kế toán không chạm hộp thư | S019-2 | 0 |
| F00-38 | Nộp chứng từ sang Open-Kế toán bằng hàng đợi bền: có phiên bản, gửi lại đúng bản, chờ chứng từ gốc | Chưa có; canon hiện cấm (R-CAKE-SIB-2) | Lõi chỉ có khuôn `ingestDocumentSchema` · `@bizcity/contracts`; mẫu Kiot `ke-toan/hang-doi.ts`, `gui.ts` | PROPOSE_CORE | Không nối thì hàng đợi trống; đơn vẫn đủ vòng đời | S1: đơn CRM vào thẳng Kế toán | S020-119, S020-120 | 0 |
| F00-39 | Hiện đúng chứng từ đang chờ, đã ghi sổ hay lỗi; tra lại, báo huỷ, gửi lại bằng tay | Chưa có | Mẫu Kiot `ke-toan/trang-thai.ts`, `huy.ts`, `gui-lai.ts` | PROPOSE_CORE | Hiện "chưa nối Kế toán" | `pending` gồm cả chờ đóng ngày; chỉ `posted` mới là đã ghi sổ | S020-119, S020-120 | 0 |
| F00-40 | Đối soát một ngày: chứng từ của CRM so với chứng từ ở Kế toán theo `docKey` và số tiền | Chưa có | Mẫu Kiot `compareDay` `ke-toan/doi-soat.ts:26` | PROPOSE_CORE | Không chạy | Người đóng ngày thấy đúng đơn thiếu, đơn lệch | S020-121 | 0 |

Trung bình 37 dòng không DEFER, tính bằng máy từ cột cuối: **29,2%**. Con số này đo độ chín của nền tảng ở open-cake. Ba dòng F00-38…40 ở mức 0 vì quyết định nộp thẳng Kế toán mới có. Hai dòng F00-15 và F00-16 đang dựa vào ca kiểm nằm trong các test có cửa hàng giả (`orders.http.test.ts:110`, `:148`): khi gỡ Open POS phải tách ca đó ra, không thì hai dòng tụt về 20.

## 4. Thiết kế phần phải làm

### 4.1 Test chạy dưới vai ứng dụng (S020-101)

Sửa `apps/api/test/fresh-db.ts`: mặc định đặt `CAKE_APP_ROLE` và `DB_SET_ROLE` trước khi gọi `migrateInstance()`. Tệp nào cần vai chủ CSDL phải khai rõ và nêu lý do. Thêm lựa chọn `closed: true` để áp thân hàm 0039 trên lõi 0.9.7, lấy từ cách đã có ở `pos-events-rls.http.test.ts:18-23`. Các test đỏ của mục 2.2 viết ở đây, mỗi chỗ một ca; ca đỏ đi cùng PR sửa nó để nhánh chính luôn xanh.

Giới hạn đã biết: kiểm phiên của lõi 0.9.7 không chạy được dưới thân hàm 0039 (`pos-events-rls.http.test.ts:77`). Trước khi đổi ghim chỉ kiểm được cổng công khai và đăng nhập trả 200; phần sau đăng nhập kiểm ở S020-105.

### 4.2 Gỡ hàm RLS khỏi 0101 (S020-104)

| Cách | Được | Mất |
|---|---|---|
| **A. Gỡ đoạn định nghĩa hàm khỏi 0101, khai chấp nhận dấu vân mới (đề xuất)** | Đúng gợi ý thứ nhất của lõi; hàm chỉ có một chủ; bản lõi sau (0042) vẫn đúng | Sửa một migration đã phát hành, cần chủ duyệt; bản cài cũ cần hook ở lần nâng đầu |
| B. Hook `runLast` cho 0038, 0039 như open-ketoan | Không sửa tệp cũ | Mỗi migration lõi sau này đụng hàm phải thêm vào danh sách; quên là mở lại |
| C. Migration 0110 chép thân hàm 0039 | Dễ nhất | Bản lõi có 0042 sẽ bị 0110 đè, mất kiểm vai hệ thống |

Việc cụ thể của cách A:
- Xoá dòng 9-13 của `0101_care_kernel.sql`, cập nhật dấu vân trong `db/migrations/migrations.meta.json`.
- Trong `apps/api/src/migrate.ts`, gọi `registerMigrationDefaults({ hooks: { acceptChecksumChange } })` (`P/db/migrate.ts:122`). `migrate()` của `@bizcity/server` không nhận `hooks` trực tiếp (`S/index.ts:482`) nhưng `runMigrations` lấy hook mặc định. Hook chỉ nhận đúng tệp `0101_care_kernel.sql`, nguồn `cake`, và trả lý do; tệp khác vẫn bị chặn bằng `MIGRATION_CHECKSUM_MISMATCH`.
- Thêm test tĩnh: không tệp nào trong `db/migrations` chứa `FUNCTION bizcity_tenant_visible`.

### 4.3 Gỡ Open POS trước hay nâng lõi trước

**Gỡ trước rẻ hơn, và nên gỡ trước.** So hai thứ tự:

| | Gỡ trước, nâng sau (đề xuất) | Nâng trước, gỡ sau |
|---|---|---|
| Chỗ phải mở phạm vi hệ thống | Một vòng (`retryChannelCommands`) và đường Hub ở cổng nhận tin | Thêm hai vòng `retryQueuedOrders`, `reconcileSentOrders` |
| Test phải viết | Không viết gì cho đường sắp xoá | Hai ca đỏ cho hai vòng, rồi xoá |
| Việc bỏ được hẳn | Gọi mạng ngoài giao dịch cho đơn Open POS (S020-109 cũ) | Vẫn bỏ được, nhưng phải giữ hai vòng chạy đúng ở giữa |
| Rủi ro | Trong lúc chờ máy nộp Kế toán, đơn chỉ nằm ở Open CRM, chưa đi đâu. Đây đúng là chế độ S0 | Nếu quên sửa hai vòng, đơn chờ kẹt im lặng |
| Lùi lại | Lõi còn 0.9.7 nên lùi bằng cách trả mã | Phải lùi cả lõi lẫn CSDL |

Lane 4 giữ việc gỡ (mã S020-4xx, danh sách tệp, dữ liệu đơn cũ). Lane 1 cần bốn điều ở việc đó:

1. **S020-101 xong trước.** Bộ dựng RLS đóng phải nằm trong `fresh-db.ts` trước khi xoá `pos-events-rls.http.test.ts`.
2. **Đưa phần dùng chung ra khỏi `orders/clients.ts`.** `open`, `seal`, `signBody` đang được `care/channel-link.ts:10`, `care/send.ts:15` và `connector-link.ts:13` nhập. Xoá cả tệp là hỏng kênh chat.
3. **Chốt đơn đang dở trước khi xoá vòng nền.** Đơn có `send_state` là `queued` hoặc `sent` mà chưa có trạng thái cuối thì sau khi gỡ không còn ai đổi trạng thái nữa. Phải liệt kê và cho người xử lý.
4. **PR gỡ mã không xoá bảng.** `pos_links` và các cột `pos_ref`, `send_state` để lại tới sau diễn tập nâng cấp và một bản sao lưu; xoá bằng migration riêng. Nhờ vậy bản cũ vẫn chạy được nếu phải lùi. Khoá cửa hàng còn trong `pos_links` thì huỷ ở phía cửa hàng ngay khi gỡ.

Mẫu tìm việc của nhiều đơn vị dưới RLS **không mất đi**: tệp `moi-don-vi.ts` phục vụ vòng lệnh kênh ngay, và sau đó phục vụ hàng đợi nộp Kế toán (S020-120).

### 4.3b Đổi ghim 0.9.18 (S020-105)

- Đổi **mọi** địa chỉ ghim sang `open-backend` bản 0.9.18: `package.json`, `apps/api/package.json`, `apps/web/package.json`.
- Tệp mới `apps/api/src/moi-don-vi.ts` (đề xuất) khai hai lý do `app:cake.due-work` và `app:cake.ingress-tenant`. Mỗi lần mở phạm vi hệ thống chỉ có một câu đọc, chỉ lấy mã đơn vị và khoá dòng. Hình của tệp theo `moi-cua-hang.ts` của Kiot.
- Thêm `opensilk.lock.json`; thêm dấu phiên bản lõi trong README mà `bizcity doctor` tìm.
- Mười hai migration lõi 0028–0039 chạy trong job `db-migrate`. API cũ không được chạy trên CSDL đã ở 0039: dừng API, chạy migrate, bật API mới.
- 0.9.9 thêm `ctx.authz` là thành viên bắt buộc. Tìm nơi test dựng ngữ cảnh giả bằng tay khi kiểm kiểu.

### 4.4 Máy outbox (S005-6 và S020-110)

Lane 0 quyết tên sự kiện và dữ liệu; lane này chỉ làm đường phát.

- Đường nhận tin: `submitTouchIn` chạy trong giao dịch của `PgCareRepo` (`care/pg-care-repo.ts:34`). `care-kernel` không nhập gói lõi và phải giữ như vậy. Vì thế thêm một hàm vào cổng `CareRepo` (`packages/care-kernel/src/types.ts:25`), tên đề xuất `publish(event)`; `PgCareRepo` cài đặt bằng `emitEvent(trx, …)`, kho bộ nhớ cài đặt bằng mảng.
- Đường action: thêm `emit` vào ngữ cảnh ở `apps/api/src/actions.ts:41`, nối thẳng `ctx.events.emit`.
- Luật dữ liệu: chỉ mã, số, trạng thái. Không tên, số điện thoại, nội dung tin. `subject` là khoá thứ tự, đề xuất `contact:<contact_id>`. `dedupeKey` lấy từ khoá của dòng sổ để ghi lại không phát hai lần.
- Người nghe thử nghiệm đầu tiên nằm trong app, để chứng minh outbox chạy khi không nối gì.
- Chưa bật gửi sang app khác ở PR này.

### 4.5 Gọi mạng ngoài giao dịch cho lệnh kênh (S020-211)

Theo mẫu `bao-zalo/gui.ts` của Kiot, không mở khung mới. Bảng `channel_commands` đang có vẫn là sổ trạng thái.

1. Action chỉ ghi lệnh `queued` trong giao dịch của nó và trả lời ngay.
2. Vòng nền nhận từng lệnh bằng `FOR UPDATE SKIP LOCKED` (đã có ở `care/send.ts:90`), đổi sang trạng thái mới `sending`, kết thúc giao dịch.
3. Gọi mạng khi không còn giao dịch nào mở.
4. Chốt kết quả trong giao dịch mới, chỉ khi lệnh vẫn ở `sending`.
5. Lệnh `sending` quá hạn chuyển thành "chưa rõ đã gửi" và **không tự gửi lại**; người chọn gửi lại hay không.

Khoá lệnh giữ nguyên cho mọi lần thử. Bên kia từ chối rõ ràng là "không gửi được". Chưa nối được tới bên kia (chắc chắn chưa có gì gửi đi) thì về `queued`; Kiot phân biệt trường hợp này bằng danh sách mã lỗi `NOT_SENT` trong `ke-toan/http.ts`. Mã hiện tự gửi lại cùng khoá trong 10 phút và trông vào việc Hub chống lặp theo khoá đó; lane này chưa kiểm phía Hub; có bỏ hẳn gửi lại ở đường Hub hay không là câu của lane 2.

### 4.6 Module, năng lực, tắt/bật (S020-113, S020-114, S019-2)

- CRM giữ `required: true`: đây là lõi của app. Chức năng tuỳ chọn mới là module riêng. Lõi gác module theo đoạn đầu của mã action, nên action của module gửi hàng loạt phải mang khoá module đó (vd `broadcast.*`), không phải `cake.broadcast.*`. Lane 3 và lane 5 cần biết trước khi đặt tên.
- Khai `secrets`, `ports`, `degradation` trong `bizcity.module.json`. Khai báo phải nói đúng: mất Hub thì đọc được, gửi thì chờ.
- S019-2 vẽ `core/*` trong open-cake từ khi lõi chưa tách. Phần đó nay đã nằm ở lõi. Việc còn lại là ranh giới bên trong: `care`, `orders`, `storage`, `auth` không nhập ruột của nhau. Chỗ hở lớn nhất là hàm ký và mã hoá nằm trong `orders/clients.ts` nhưng `care` dùng; S020-111 xoá được phần mã hoá.
- `openapi: true` chỉ có ích khi action khai `expose.http`. Hiện route do `action-routes.ts` gắn, nên phải bổ sung khai báo mà không gắn route hai lần. Kiot để lõi gắn tuyến từ `expose.http`; Open CRM chuyển theo, từng nhóm action một (Q020-L1-5).

### 4.7 CI và `scripts/` (S016-7, S016-9)

Một quy trình, bốn việc, PostgreSQL 16 thật: (1) cài theo tệp khoá, kiểm kiểu, lint; (2) test có `TEST_DATABASE_URL` với tài khoản quản trị nhưng ứng dụng hạ xuống `cake_app`; (3) cài mới và nâng cấp từ CSDL mẫu; (4) `selfcheck.mjs`, so `bizcity.authz.json`. Báo cáo phải in **số test bị bỏ qua**; test CSDL bị bỏ qua thì CI đỏ.

S016-9 thu gọn: `so-tiep-theo.mjs kiem` không cần nữa vì trình migration của lõi đã dừng khi trùng số (`P/db/migrate.ts`, `planMigrations`). `kiem-nang-cap.sh` gộp vào S020-106. `nhan-viec`, `ky-dau`, `lay-log` chưa có người cần; đề xuất bỏ khỏi `AGENTS.md`.

### 4.8 Nâng cấp và lùi (S020-106)

1. Dựng CSDL ở 0.9.7 bằng `db-migrate`, gieo khách, tin, lệnh kênh đang chờ, đơn cũ còn dấu Open POS, tệp.
2. Sao lưu, kiểm bản sao lưu.
3. Dừng API, chạy migrate 0.9.18, bật API mới.
4. Kiểm: RLS đóng, đăng nhập được, tin vào được, lệnh kênh đang chờ được gửi tiếp, đơn cũ đọc đủ, số khách và số dòng sổ không đổi.
5. Lùi: ưu tiên khôi phục bản sao lưu cùng gói cũ. Đường thứ hai là chạy `down/` 0039, 0038, 0037 **cùng lúc** với trả gói về 0.9.7. Chỉ trả gói mà không trả hàm thì bản cũ không đọc được dữ liệu.
6. Migration 0101–0109 không có đường lùi (`reversible: false`), nên bước 2 là bắt buộc.

### 4.9 Máy nộp chứng từ sang Kế toán (S020-119…121)

**Chọn chỗ đặt:**

| Cách | Được | Mất |
|---|---|---|
| A. Chờ lõi làm xong rồi mới dùng | Một bản duy nhất từ đầu | Đường chính S1 chờ một bản phát hành lõi; chưa có app thứ hai để thử khuôn chung |
| **B. Mở đề nghị cho lõi kèm chữ ký, đồng thời làm gói rời ở open-cake đúng chữ ký đó (đề xuất)** | Không phải chờ; app thứ hai chứng minh khuôn dùng chung được thật | Một thời gian có hai bản cùng sống: Kiot một bản, open-cake một bản |
| C. Chép thư mục của Kiot vào Open CRM | Nhanh nhất | Hai bản lệch nhau mãi, trái luật dùng lại năng lực chung |

Với cách B, gói `packages/ledger-delivery` của open-cake phải thoả bốn điều để lõi nhận được: không nhập gì từ `apps/`; không có chữ `cake` hay `kiot` trong tên bảng và ràng buộc; mọi chỗ nghiệp vụ đi qua hàm truyền vào; bộ test chạy với một app giả. Đầu tệp ghi `core-candidate`. Khi lõi phát hành bản chung, open-cake xoá gói trong một PR; Kiot chuyển sang theo lịch của Kiot.

**Chữ ký đề nghị lõi** (`@bizcity/platform/core/ledger-delivery`):

```ts
export type DeliveryStatus = 'not_configured' | 'queued' | 'sending' | 'pending' | 'posted'
  | 'accepted_error' | 'rejected_retryable' | 'rejected_blocked' | 'unknown_timeout' | 'cancelled';

export interface LedgerSource {
  id: string;       // nguồn, ví dụ 'kiot': cũng là sourceSystem và đoạn đầu của docKey
  module: string;   // module sở hữu quyền và bí mật
  load(tx: Db, tenantId: string, ref: { docRef: string; docType: string; sourceVersion: number; version: number }): Promise<IngestDocument>;
  mayPost(tx: Db, tenantId: string, doc: IngestDocument): Promise<true | { hold: string }>;
  onStatus(tx: Db, tenantId: string, docRef: string, status: DeliveryStatus): Promise<void>;
  day(tx: Db, tenantId: string, date: string): Promise<{ docRef: string; docNo: string; total: string; voided?: boolean }[]>;
}

export function registerLedgerSource(s: LedgerSource): LedgerDeliveryHandle;
// handle: enqueue, enqueueVersion, withdraw, resend, list, summary, reconcileDay, loop
```

`load` thay `nap-chung-tu.ts`; `mayPost` thay `duoc-ghi.ts`; `onStatus` thay `mirrorSaleStatus`; `day` thay `kiotDay`. Bảng chung có cột `source` thay cho CHECK bắt đầu bằng `kiot.`; khoá duy nhất `(tenant_id, doc_ref, version, destination)` giữ nguyên. Mã nguồn của CRM (`crm` hay `cake`) do lane 4 chốt cùng open-ketoan.

**Dưới RLS đóng.** Câu tìm "đơn vị nào có chứng từ đến hạn" là câu duy nhất chạy trong phạm vi hệ thống, qua `moi-don-vi.ts`. Nhận việc, dựng nội dung, chốt kết quả đều chạy trong từng đơn vị. Phải có ca kiểm hai đơn vị cùng có việc đến hạn, chạy dưới vai ứng dụng.

**Ranh giới.** Máy này không định khoản, không đóng ngày, không ghi sổ: nó giao chứng từ và đọc lại trạng thái. Nội dung chứng từ (đơn, thuế, tiền) thuộc lane 4; đối tượng công nợ và `contact_id` thuộc lane 0. Khối `extra.retail` không tính vào dấu vân nội dung, như Kiot đang làm ở `ke-toan/so.ts:20-21`, để đổi tên quầy hay kênh không sinh phiên bản mới.

**Phải xong trước khi bật thật:** ADR mới ở open-cake thay R-CAKE-SIB-2, H-CAKE-LEDGER-INTAKE, mục 7 của ADR-0004 và câu tương ứng trong canon; sửa §7 của `bizcity_retail_source@1` ở open-ketoan; phễu Store Day nhận được nhiều nguồn. Lane 1 không làm ba việc này, chỉ ghi là điều kiện chặn.

## 5. Độc lập và kết nối

| Phần | Đứng một mình | Khi nối | Tắt nối thì còn gì |
|---|---|---|---|
| Đăng nhập | Email và mật khẩu của lõi | Thêm SSO | Người dùng, vai, bằng chứng còn nguyên |
| Outbox | Vẫn phát; chuông và việc hẹn trong app nghe | App khác đăng ký nghe | Sự kiện trong thời hạn giữ có thể phát lại; lõi giữ 90 ngày (`P/core/events.ts:165`) |
| Nộp Kế toán (S1) | Đơn CRM đủ vòng đời, hàng đợi trống | Chứng từ đi thẳng sang phễu của Kế toán | Dòng chờ giữ nguyên nội dung đã đóng băng; đơn không tự nhận là đã ghi sổ |
| Song song với Kiot (S2) | Không cần Kiot | Mỗi đơn đúng một nguồn | Hai hàng đợi độc lập, tắt một bên không ảnh hưởng bên kia |
| Chuyển đơn cho Kiot (tuỳ chọn) | Không chạy | Kiot thành nguồn, CRM giữ tham chiếu và **không** nộp Kế toán | Đơn chưa được nhận ở lại CRM |
| Bí mật | Chỉ khoá máy kết nối | Thêm khoá từng nơi | Xoá đúng khoá của nơi đó |
| Sẵn sàng | Chỉ CSDL, RLS, module | Kết nối ngoài là cảnh báo | Kiot hay KT dừng không làm Open CRM dừng |

Hàng và giá khi đã nối thì đọc bản sao chỉ đọc của trụ làm chủ; công nợ và tiền đã ghi sổ đọc theo Kế toán. Open CRM tham chiếu bằng `docRef`, không giữ bản sự thật thứ hai. Khi đứng một mình, dữ liệu vẫn mang khuôn của trụ (`IngestDocument`, `docKey`, phiên bản) để nối sau không phải đổi.

Nối vào sau thì dữ liệu cũ **không tự chạy sang**: lõi giữ sự kiện 90 ngày, nên shop dùng riêng lâu ngày rồi mới nối phải có bước gửi lần đầu từ bảng, không trông vào outbox.

Nền này chạm trục `contact_id` ở bốn điểm:

| Việc | Ghi gì vào trục | Bằng chứng | Đọc lại ở Contact 360 | App khác tham chiếu |
|---|---|---|---|---|
| Nhận tin | Dòng sổ gắn `contact_id` | Khoá sự kiện, chữ ký | Dòng thời gian | Sự kiện mang `contact_id` |
| Gửi tin | Không thêm dòng sổ khi mới xếp hàng; dòng sổ đến từ kết quả thật | Khoá lệnh | Trạng thái tin | Không |
| Nộp chứng từ | Dấu chạm loại `document` với `doc_ref` khi đơn xác nhận; tra lại trạng thái không sinh thêm dòng sổ | Dòng hàng đợi: phiên bản, dấu vân nội dung, `intake_id` | Đơn theo khách kèm "chờ Kế toán" hoặc "đã ghi sổ" | `docKey` và phiên bản |
| Ghép khách | `merged_into`, không xoá sổ | `audit_logs` | Sổ của cả hai mã | Sự kiện ghép, để app khác đổi mã |

## 6. Danh sách việc

Mỗi việc là một PR. Cột "Xong khi" là phép kiểm chạy được.

| TT | Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi | Golden |
|---|---|---|---|---|---|---|---|
| 1 | S020-101 | Test chạy dưới vai ứng dụng; bộ dựng RLS đóng | open-cake | `apps/api/test/fresh-db.ts` | — | Mọi test xanh dưới `cake_app`; tệp ngoại lệ có lý do; bộ dựng `FAIL_CLOSED` nằm trong `fresh-db.ts` | G05 |
| 1a | S020-4xx | Gỡ đường Open POS (lane 4 giữ), theo bốn điều ở mục 4.3 | open-cake | `orders/`, `loops.ts`, `routes.ts`, `packages/contracts`, web | 1 | Không còn lời gọi nào ra cửa hàng; đơn cũ đọc được đủ; kênh chat vẫn gửi và nhận; không bảng nào bị xoá | G02, G06 |
| 2 | S020-102 | Gắn đơn vị khi đăng nhập | open-cake | `auth/routes.ts` | 1 | Ca đỏ trước: hàm 0039 + SSO, người cũ và người mới đều nhận phiên | G01, G21 |
| 3 | S020-103 | Gắn đơn vị ở cổng máy kết nối, cấp khoá nối, gieo dữ liệu | open-cake | `care/ingress.ts`, `connector-link.ts`, `seed-dev.ts` | 1 | Ca đỏ trước: tin ký đúng vào sổ; khoá của đơn vị khác vẫn bị từ chối | G02, G05 |
| 4 | S020-104 | Gỡ hàm RLS khỏi 0101 | open-cake | `db/migrations/0101_care_kernel.sql`, `migrate.ts` | Q020-L1-1 | Test tĩnh đỏ rồi xanh; CSDL đã áp 0101 cũ vẫn migrate được; sửa tệp khác vẫn bị chặn | G21 |
| 5 | S016-7 | CI có PostgreSQL thật | open-cake | `.github/workflows/ci.yml` | 1, Q020-L1-2 | PR làm hỏng một test CSDL thì đỏ; thiếu CSDL thì đỏ | tất cả |
| 6 | S020-105 | Lên lõi 0.9.18, khai phạm vi hệ thống | open-cake | `package.json` các nơi, `moi-don-vi.ts`, `care/send.ts`, `care/ingress.ts` | 1a, 2, 3, 4 | Dưới `cake_app`: vòng gửi lệnh kênh xử lý đúng việc của hai đơn vị; `checks.rls` = `pass` trên CSDL **mới**; chỉ một bản lõi trong tệp khoá | G05, G11, G21 |
| 7 | S020-106 | Diễn tập nâng cấp và lùi | open-cake | `apps/api/test/nang-cap.pg.test.ts`, `docs/` | 6 | Sáu bước mục 4.8 chạy tự động; số dòng trước và sau bằng nhau | G21 |
| 8 | S020-107 | Đăng nhập bằng email và mật khẩu, tạo chủ đầu tiên | open-cake | `server-uar.ts`, `apps/web` | 6 | Cài mới, không WordPress, tạo chủ, đăng nhập, mời nhân viên | G01 |
| 9 | S020-110 | Đường phát outbox | open-cake | `care-kernel/src/types.ts`, `care/pg-care-repo.ts`, `actions.ts` | 6 | Giao dịch lùi thì không có sự kiện; nhận tin hai lần có một sự kiện | G02, G11 |
| 10 | S005-6 | Nội dung sự kiện `bizcity.cake.*` | open-cake | `packages/contracts` | 9; lane 0 giữ | Test quét: không tên, số điện thoại, nội dung tin trong dữ liệu sự kiện | G11 |
| 11 | S020-112 | Quét sai đơn vị và sai quyền trên mọi action | open-cake | `apps/api/test/` | 6 | Hai đơn vị, mọi action có `rest`; không action nào đọc hay ghi chéo; action mới chưa phủ thì đỏ | G05 |
| 13 | S020-119 | Đề nghị lõi máy nộp chứng từ: chữ ký, danh sách tệp tách, bộ ca kiểm | open-backend | tài liệu đề nghị | Q020-L1-8 | Lõi, Kiot, Kế toán đồng ý chữ ký ở mục 4.9 | — |
| 13a | S020-120 | Gói rời `ledger-delivery`: hàng đợi, máy trạng thái, gọi API, huỷ, gửi lại | open-cake | `packages/ledger-delivery` | 6, 9, 14, ADR mới | Với Kế toán giả, dưới `cake_app`, hai đơn vị: mất trả lời rồi gửi lại chỉ có một chứng từ; sửa sau khi gửi thành phiên bản mới; huỷ mất trả lời không hiện "đã ghi sổ"; gói không nhập từ `apps/` | G08, G11 |
| 13b | S020-121 | Đối soát ngày của nguồn CRM | open-cake | như trên | 13a | Đơn thiếu, lệch tiền, thừa ở Kế toán đều gọi đúng tên; thiếu một trang thì báo lỗi, không báo khớp | G08 |
| 14 | S020-111 | Chuyển bí mật sang kho của lõi | open-cake | phần mã hoá tách từ `orders/clients.ts`, `care/channel-link.ts` | 6 | Bí mật cũ đọc được sau nâng cấp; đổi khoá gốc xong kết nối vẫn chạy | G05, G21 |
| 15 | S020-118 | Mở cài đặt và chuông báo của lõi cho các lane | open-cake | `server-uar.ts`, `actions.ts`, `apps/web` | 6 | Một cài đặt có lịch sử; một thông báo tới đúng người, không tới đơn vị khác | G16 |
| 16 | S020-116 | Chốt danh sách action chưa làm | open-cake | `apps/api/test/`, `packages/contracts` | — | Test giữ danh sách năm mã; mỗi mã có chủ; làm xong một mã phải xoá khỏi danh sách | G05 |
| 17 | S019-2 | Ranh giới giữa chăm sóc, đơn, tệp, đăng nhập | open-cake | `tools/`, `apps/api/src` | 14 | Phép kiểm đỏ khi `care` nhập từ `orders` và ngược lại, trừ cổng đã khai | G20 |
| 18 | S020-113 | Chứng minh tắt và bật lại một module tuỳ chọn | open-cake | module đầu tiên của lane 3 hoặc 5 | S011-1 | Tắt: action trả lỗi rõ, hộp thư vẫn chạy; bật lại: dữ liệu cũ còn | G20 |
| 19 | S020-114 | Khai đủ manifest; bật OpenAPI | open-cake | `bizcity.module.json`, `actions.ts` | 6, Q020-L1-5 | Tài liệu nêu đủ action có `rest`, không gắn route hai lần | G20 |
| 21 | S020-115 | Bỏ bản chép: khoá API, bộ sinh mã, đường trả lời khoá cũ | open-cake | `auth/apikeys.ts`, `runtime.ts:34`, `actions.ts:83` | 6 | Test khoá API cũ vẫn xanh trên action của lõi | G05 |
| 22 | S016-9 | Thu gọn `scripts/`, sửa `AGENTS.md` | open-cake | `AGENTS.md` | Q020-L1-3 | Không còn lệnh trỏ tới tệp không có | — |

Đường ngắn nhất tới lõi mới là việc 1 → 1a, 2, 3, 4 → 6. Bốn việc ở giữa làm song song được và chạy đúng ngay trên lõi 0.9.7. Mã S020-109 (gửi đơn Open POS ngoài giao dịch) đã bỏ vì đường đó bị gỡ. Các lane khác xây chức năng dùng `withSystemScope`, `createServer({ auth, openapi })`, tải tệp của lõi hoặc quy tắc thông báo mới thì phải chờ việc 6.

## 7. Rủi ro và câu hỏi cho chủ

| Rủi ro | Mức | Cách chặn |
|---|---|---|
| Đổi ghim trước khi sửa chỗ thiếu đơn vị: đăng nhập và nhận tin dừng, vòng gửi lại im lặng | Rất cao | Việc 6 phụ thuộc 2, 3, 4 |
| Test xanh vì chạy bằng siêu người dùng hoặc vì bị bỏ qua | Cao | Việc 1, 5 |
| Trả gói về bản cũ nhưng CSDL vẫn ở 0039 | Cao | Mục 4.8 bước 5 |
| Gỡ Open POS làm mất phép kiểm RLS đóng, hoặc hỏng kênh chat vì xoá nhầm `orders/clients.ts` | Cao | Mục 4.3, điều 1 và 2 |
| CRM gửi `sale` khi phễu Store Day chưa mở: chứng từ đi vào cửa nạp thường, không chờ đóng ngày | Cao | Không bật gửi thật trước khi open-ketoan mở phễu nhiều nguồn; tới lúc đó dòng giữ ở `not_configured` |
| Một đơn được nộp từ cả CRM lẫn Kiot | Cao | Mỗi đơn một nguồn; đã chuyển Kiot thì `mayPost` trả `hold` |
| Hai bản máy nộp chứng từ lệch nhau trước khi lõi nhận | Vừa | Cùng bộ ca kiểm trạng thái; điều kiện xoá gói ghi trong S020-119 |
| Luồng tự cập nhật (`stream.ts`) chỉ kiểm quyền lúc mở; người bị thu quyền còn nhận tín hiệu tối đa 10 phút | Thấp: tín hiệu chỉ có tên nhóm chức năng, không có nội dung | Ghi nhận, sửa khi chạm tệp |
| `packages/ui-kit/src/deplao.tsx` mang tên sản phẩm khác; ghi chú đầu tệp nói lấy từ bản mẫu đã duyệt | Cần chủ xác nhận nguồn | Q020-L1-4 |

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q020-L1-1 | Có cho sửa migration 0101 đã phát hành, chỉ gỡ đoạn định nghĩa hàm RLS trùng với lõi, kèm khai chấp nhận dấu vân? | **Có** (cách A, mục 4.2). Nếu không, dùng `runLast` như open-ketoan |
| Q020-L1-2 | Bật GitHub Actions cho open-cake? open-backend và open-ketoan có `ci.yml`; open-kiot chưa có | **Có**, một quy trình chạy trên PR và `main`. Nếu không bật, cùng bộ lệnh chạy ở máy và nộp báo cáo kèm PR |
| Q020-L1-3 | Bỏ `nhan-viec`, `ky-dau`, `lay-log`, `so-tiep-theo` khỏi S016-9? | **Bỏ** |
| Q020-L1-4 | Tệp `deplao.tsx` do ai vẽ, từ nguồn nào? | Chủ xác nhận nguồn; đổi tên tệp theo chức năng |
| Q020-L1-5 | Chuyển tuyến của Open CRM sang `expose.http` do lõi gắn như Kiot, hay giữ `action-routes.ts`? | **Chuyển theo Kiot**, từng nhóm action, giữ nguyên đường dẫn |
| Q020-L1-6 | Lên 0.9.18 ngay hay chờ bản kế tiếp có 0040–0043? | **Lên 0.9.18 ngay**. Bản kế có thêm thay đổi phá vỡ; đi hai bước dễ tìm lỗi hơn |
| Q020-L1-7 | Trao đổi với hai trụ theo mẫu hàng đợi riêng Kiot đang chạy, hay là app đầu tiên dùng máy nhận–gửi của lõi? | **Theo mẫu Kiot**. Chuyển sang máy lõi khi ba trụ cùng quyết |
| Q020-L1-8 | Máy nộp chứng từ: chờ lõi (A), hay gói rời ở open-cake kèm đề nghị lõi (B)? | **B** (mục 4.9), với cam kết xoá gói khi lõi phát hành bản chung |

**Chưa kiểm chứng:** chưa chạy test nào; chưa cài lõi 0.9.18 vào open-cake nên chưa biết lỗi kiểu; chưa thử hook chấp nhận dấu vân trên CSDL thật; máy nộp chứng từ của Kiot theo hồ sơ dự án mới thử với Kế toán giả, chưa thử thật; chưa đếm đơn Open POS đang dở ở bản đang chạy; chưa kiểm Hub có chống lặp theo khoá lệnh không; số "không app nào dùng" chỉ đúng trong phạm vi quét ở mục 2.7.
