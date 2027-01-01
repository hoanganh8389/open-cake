# PHASE-020 · 05 — Lane L0: trục `contact_id` và Contact 360

<!-- [2027-01-01 01:23 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — L0: trục khách theo quy tắc của ba trụ; so care-kernel với kernel sổ Kế toán; khung khách ở cửa nhận của Kế toán; tên sự kiện, nguồn ghi; hợp đồng đọc 360 -->

> **Phạm vi:** kernel khách, danh tính, sổ chạm, thuộc tính của khách, liên kết sang app khác, hợp đồng đọc Contact 360, khách trên chứng từ gửi Kế toán, sự kiện và tự kiểm (F03-01…F03-29, việc S020-001…099). Trải nghiệm chat và việc chăm sóc ở [lane L3](30-LANE-3-CHAM-SOC-KHACH.md). Chứng từ bán hàng và đường nộp sang Kế toán thuộc lane L4; tệp này chỉ chốt phần khách trên chứng từ.
> **Nối tiếp:** [PHASE-001](../PHASE-001-KIEN-TRUC-TRUC-CONTACT-ID/README.md) · [005](../PHASE-005-CARE-KERNEL-SO-CHAM-KHACH/README.md) · [006](../PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) · [010](../PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) · [20-DATA-SPINE](../../architecture/20-DATA-SPINE.md) · [BIZCITY-CONTACT-v1](../../contracts/BIZCITY-CONTACT-v1.md).
> **Nguồn đo:** open-cake `a073c73`; lõi đang ghim `v0.9.7`, lõi phát hành `v0.9.18`; open-kiot `5c8640e`; open-ketoan `50703aa`. Chỉ đọc mã, không chạy test nào trong lượt này.

## 1. Kết luận

1. Hệ sinh thái có ba trụ: Open Backend, Open Kiot, Open-Kế toán. Cả ba gọi khách mua hàng bằng **mã đối tượng** (`partner.code`), không bằng `contact_id`. Open-cake đứng trên ba trụ đó và thêm phần chúng không có: một người nhắn từ nhiều kênh vẫn là một `contact_id`.
2. Care-kernel đã theo đúng khuôn kernel sổ của Open-Kế toán ở phần cốt lõi: một cửa cho tin nhắn, sổ chỉ thêm, dòng đảo, phép đọc dựng lại được. Phần này có test trên PostgreSQL.
3. Khách chưa phải "nguồn sự thật" vì sáu chỗ hở: **ghép khách chỉ cần lời khai, máy chủ không kiểm**; ghép hai chặng làm mất lịch sử; tách khách xoá dòng danh tính; khoá chống ghi song song chỉ có trong lời chú; có cửa ghi thứ hai vào sổ; không sự kiện nào thật sự được phát ra.
4. **Nhân viên chưa ghi được gì về khách.** Không có action nào lưu số điện thoại, địa chỉ, ngày sinh, nhu cầu hay ghi chú. Vì vậy mã đối tượng theo số điện thoại chưa thể có trên dữ liệu thật.
5. Lõi đã có sẵn hai thứ Cake đang làm riêng: `entityLinks` (liên kết ID giữa các app, có hiệu lực, chỉ thêm) và trục đồng bộ `defineAxis`. Cake nên bỏ bảng tự viết để dùng chúng.
6. **Kế toán đang nhận khách mà không hỏi.** Chứng từ nào có `partner.code` thì cửa nạp tự tạo hoặc sửa đối tượng theo mã đó. Với hai nguồn đơn song song (CRM và Kiot), hai mã của một người thành hai công nợ mà không ai được báo. §6.9 đề xuất một khung chung cho cả hai nguồn: khớp chắc thì ghi, mơ hồ thì giữ chờ người chọn, trước khi ghi sổ.
7. Làm trước: sửa ghép khách (S020-005) và khoá (S020-002), vá phần còn lại của kernel (S020-001, 003, 004, 025), rồi lưu thông tin khách (S020-006), rồi khung khách ở Kế toán (S020-021…024), sự kiện và tra cứu (S005-6, S020-009). Điểm trung bình hiện tại: **29 %** trên 28 dòng không DEFER.

## 2. Ba trụ đang gọi khách thế nào

### 2.1 Bảng đối chiếu

| | Lõi Open Backend 0.9.18 | Open Kiot | Open-Kế toán |
|---|---|---|---|
| Bảng | `cc_partners` (`packages/catalog/migrations/partner/0951_cc_partners.sql:6-23`), bật theo module `partner` | Dùng `cc_partners` của lõi (`apps/api/src/catalog.ts:9`) + `kiot_khach` cho phần quầy khai (`db/migrations/0219_kiot_khach.sql:4`) | `partners` (`db/migrations/0002_goc_danh_muc.sql:513`) |
| Khoá đi ra ngoài | `code`, `^[A-Za-z0-9_.-]{1,40}$`. Cấm gửi `id` (`packages/contracts/src/spine.ts:116-119`) | `partner_code`, cùng khuôn | `code`. `partners.id` là số nội bộ, không lộ |
| Cách đặt mã khách | Không ép | **Mã = số điện thoại** dạng `0xxxxxxxxx` (`apps/api/src/actions/khach-sua.ts:40-49`); số không đổi được sau khi tạo (`khach-sua.ts:57`) | Thường là số điện thoại; vãng lai `KHACH-LE` |
| Đổi mã | `catalog.partner.recode`, mã cũ còn tra được theo ngày (`packages/catalog/src/partner.ts:100`, `:145`) | Không | `entity_codes` chỉ thêm, có hiệu lực (`db/migrations/0085_ma_thuc_the.sql:14`) |
| Đổi tên, địa chỉ, MST | Ghi hoạt động "từ gì sang gì", `version + 1` (`partner.ts:82-98`) | Cột `base` nhớ giá trị danh mục lúc sửa; danh mục đổi sau thì danh mục thắng (`apps/api/src/ban-hang/ho-so-khach.ts:12-14`) | `entity_attributes`: mỗi lần đổi một phiên bản có `valid_from / valid_to`; cột trên bảng chỉ là ảnh chụp (`db/migrations/0087…sql`) |
| Trùng số, trùng MST | Chỉ báo (`catalog.partner.same-tax`, `partner.ts:130`), không tự gộp | Trùng số ⇒ mở khách cũ, không tạo mới (`actions/khach.ts:34-46`) | Tra trùng: `GET /api/v1/partners/lookup` (`apps/api/src/modules/partners/partner.routes.ts:203`) |
| **Gộp hai khách** | **Chưa có** ("gộp là thao tác của chủ, làm sau", `partner.ts:129`) | **Chưa có** (tìm `merge`, `gộp` trong hồ sơ khách: không thấy) | **Chưa có** cho đối tượng; chỉ mặt hàng gộp được (`docs/rules/RULE-ENTERPRISE-CONTINUITY.md:73`, việc S029-20) |
| Cho app khác kéo | Trục `partner` khai bằng `defineCatalogAxis` (`partner.ts:20`) | Không phát sự kiện nào về khách. `kiot.sale.confirmed` không mang mã khách (`apps/api/src/ban-hang/ghi-don.ts:66-74`) | `GET /api/v1/sync/partners` và `/digest` (`apps/api/src/modules/sync/sync.service.ts:45-52`) |
| Nói gì về `contact_id` | "Khách đa kênh vẫn là contact của open-cake" (`partner.ts:6`); `contactRefSchema` chỉ nhận `{id}` hoặc danh tính có bằng chứng (`spine.ts:121-126`) | Cấm tự tạo `contact_id` (`docs/00-CANON.md:18`, R-KIOT-10). Chưa có đường nối với Cake (`docs/huong-dan/noi-crm.md`) | Nối qua `partner.code` (`docs/00-CANON.md:280`) |

**Khách đang tới Kế toán bằng gì.** Kiot gửi khối `partner {code, name, phone?}` chép từ dòng bán (`open-kiot/apps/api/src/ke-toan/nap-chung-tu.ts:33`), bỏ hẳn khối này với khách lẻ (`chung-tu.ts:118`), và chặn đơn ghi nợ không có tên khách (`chung-tu.ts:136`). Không có mã khách kênh hay bằng chứng nào đi kèm.

Phía nhận, `documentPartnerId` (`open-ketoan/packages/kernel/src/modules/documents/document.service.ts:190`, gọi ở `:489`) đưa thẳng khối đó vào `partnerRepository.upsert` (`packages/ketoan-legacy/src/masterdata/partner.repository.ts:142-169`). Hàm này:

- tạo đối tượng mới nếu mã chưa có, không so số điện thoại hay MST với đối tượng khác;
- ghi đè tên, MST, địa chỉ, email, số điện thoại bằng giá trị khác rỗng của chứng từ đến sau. Tên, MST, địa chỉ còn lịch sử nhờ trigger của migration 0087; số điện thoại và email thì mất giá trị cũ;
- chạy trước cổng Store Day (`:578`), nên chứng từ còn đang chờ đóng ngày cũng đã tạo khách.

Tiền kiểm chỉ xét dạng MST (`IN-MD-005`, `intake/preflight.ts:183`). Tìm `contactRef`, `customerRef` trong `packages`, `apps/api/src` và `docs/contracts` của Kế toán: không thấy.

### 2.2 Quy tắc Cake phải theo

1. `partner.code` là chìa khoá tiền: đơn, doanh thu, công nợ. Cake không đặt khoá thứ hai cho tiền.
2. Mã theo thứ tự: số điện thoại đã xác minh → `CAKE-<contact_id>` → `KHACH-LE` (SPINE 1.2 §2, R-CAKE-MASTER-5).
3. Số điện thoại viết đúng dạng Kiot dùng: mười chữ số, bắt đầu bằng `0`, đổi `84…` thành `0…` (`packages/retail-kernel/src/quote.ts:167-170`). **Cake hôm nay không chuẩn hoá**: `externalId` nhận chuỗi bất kỳ (`packages/contracts/src/cake/channel.ts:73`). Tìm `normalizePhone`, `+84` trong `packages` và `apps/api/src` của Cake không thấy. Cùng một người có thể thành `+84909…` ở Cake và `0909…` ở Kiot, tức hai đối tượng công nợ.
4. Trường khách theo khuôn `cc_partners`: tên ≤ 300, email ≤ 200, địa chỉ ≤ 500, MST 10 số hoặc `10-3`. Kiot còn nhận MST 12 và 13 số; hai trụ đang lệch nhau (Q020-L0-6).
5. Không gộp theo tên, số hay MST một cách tự động. Trùng thì báo người.
6. Khi đã nối, tên và MST của **đối tượng** do chủ trục `partner` giữ. Tên gọi khi chat của **contact** vẫn của Cake.

### 2.3 Hai điều phải nói rõ từ đầu

**Một contact có thể có nhiều mã đối tượng.** Ví dụ khách từng mua ở quầy bằng số cũ. Vì chưa trụ nào gộp được đối tượng, ghép hai contact ở Cake **không** gộp công nợ. Contact 360 phải hiện đủ các mã, mỗi mã một số dư, ghi rõ nguồn.

**"Đã xác minh" ở Cake chặt hơn Kiot.** Kiot nhận số do thu ngân gõ làm mã ngay. Cake đòi số có bằng chứng. Nếu giữ lệch này, người vừa nhắn tin vừa mua ở quầy sẽ thành `CAKE-…` và `0909…`. Đề xuất: nhân viên bấm "Đây là số của khách" thì coi là bằng chứng `human`, đúng nhánh "người có quyền xác nhận" của R-CAKE-ID-2 (Q020-L0-1).

## 3. Care-kernel so với kernel sổ của Open-Kế toán

Đây là bảng trung tâm. Cột "Mức" chấm Cake: **có**, **yếu**, **thiếu**. Đường dẫn cột giữa thuộc [open-ketoan](https://github.com/hoanganh8389/open-ketoan), cột phải thuộc repo này.

| # | Cơ chế | Open-Kế toán giữ bằng gì | Cake hôm nay | Mức | Việc |
|---|---|---|---|---|---|
| 1 | **Một cửa ghi** | `postDocumentIn` (`packages/kernel/src/modules/documents/document.service.ts:460`), `eventStore` cho việc lõi tự sinh; R-EVENT-2, R-LEDGER-4 | `submitTouchIn` (`packages/care-kernel/src/submit-touch.ts:23`) cho kênh; nhãn, giao, ghép, gửi là hàm kernel riêng. **Nhưng** `apps/api/src/orders/pos-events.ts:66-69` gọi thẳng `insertEvent` và `appendLedger`. Đường này sẽ bị gỡ cùng Open POS (L4); trạng thái từ Kế toán phải đi hàm kernel ngay từ đầu | yếu | S020-001 |
| 2 | **Cổng tĩnh chặn cửa thứ hai** | SC-KERNEL-1, 2, 3, 6, 7 (`tests/conformance/checks/kernel/kernel.check.mjs:31-121`): chặn ghi, chặn đọc thẳng bảng sổ, chặn import ruột kernel | `tests/conformance/selfcheck.mjs` có SC-CAKE-1, 6, 7, 8; không có phép nào quét người gọi kernel | thiếu | S020-014 |
| 3 | **Khoá tự nhiên + phiên bản chỉ tăng** | `(tenant, doc_key)`; trùng ⇒ `unchanged`, thấp ⇒ từ chối, cao ⇒ cất bản cũ (R-EVENT-3) | `(tenant, source, doc_key)` UNIQUE (`db/migrations/0101_care_kernel.sql:104`); `submit-touch.ts:28-46`. Test "phát lại … 0 dòng sổ mới", "phiên bản mới ⇒ đúng 1 dòng đảo" (`packages/care-kernel/test/scenarios.ts:80`, `:86`), chạy trên cả bộ nhớ và PostgreSQL | có | — |
| 4 | **CSDL khoá sự việc** | Trigger chặn xoá, đổi `doc_key`, lùi phiên bản (`db/migrations/0049…sql:84`); test `db-rules.test.ts:152` | `touch_events` chỉ chặn DELETE và TRUNCATE (`0101:172-173`). UPDATE đổi `doc_key` hoặc lùi `version` không bị chặn | yếu | S020-003 |
| 5 | **Sổ chỉ thêm** | Trigger trên bút toán, dòng, liên kết (`0006_goc_so_cai.sql:640-682`, `0049:63`); test `db-rules.test.ts:50-177` | Trigger trên `touch_ledger`, `touch_event_versions` (`0101:168-171`); test `scenarios.ts:102`, phép kiểm SC-CAKE-1 | có | — |
| 6 | **Dòng đảo, một lần** | Chỉ mục `ledger_entries_reversed_once` (`0006:586`) | `reverses_id UNIQUE` + hai CHECK (`0101:127-132`); test `scenarios.ts:102` | có | — |
| 7 | **Sổ không mồ côi** | `event_id NOT NULL` (0077) | `event_id NOT NULL REFERENCES touch_events` (`0101:120`); SC-CAKE-2 | có | — |
| 8 | **Một giao dịch** | R-EVENT-9 | `repo.tx` bọc sự việc, sổ, tin, trạng thái (`submit-touch.ts:26`); test "quay lui sạch" (`scenarios.ts:96`) | có | — |
| 9 | **Khoá khi ghi song song** | Khoá theo thực thể khi ghi mã và thuộc tính (`0085:53`, `0087`) | `types.ts:5` nói bản PostgreSQL có `pg_advisory_xact_lock`; [CHECKLIST 005](../PHASE-005-CARE-KERNEL-SO-CHAM-KHACH/CHECKLIST.md) đánh S005-2 xong. Tìm `advisory` trong `apps/api/src`, `packages`, `db` **không thấy khoá** (chỉ thấy lời chú). UNIQUE chặn được dòng trùng nhưng không giữ được `contact_state` (§4.1 mục 3) | thiếu | S020-002 |
| 10 | **Dẫn xuất cùng giao dịch, dựng lại được** | `ledger_balances_daily`; phép kiểm `LEDGER_BALANCES_DAILY`; test `integrity-checks.test.ts:40` | `contact_state` do một hàm `computeState` (`state.ts:20-45`); SC-CAKE-5 so bằng đúng hàm đó (`apps/api/src/care/diagnose.ts:30-41`), test `diagnose.http.test.ts`. Lệnh `bizcity cake rebuild-state` được ghi xong ở S005-5 nhưng tìm trong `.ts`, `.mjs`, `.json` không thấy hiện thực | yếu | S020-014 |
| 11 | **Bề mặt đọc riêng** | Khung nhìn `bizcity_read.*`, SC-KERNEL-7 | View `bizcity_read.touches_by_contact` ghi xong ở S005-4 nhưng không có trong migration nào | thiếu | S020-011 |
| 12 | **Thuộc tính có hiệu lực** | `entity_attributes` chỉ thêm, có phiên bản; cột là ảnh chụp | `entity_meta` (0103) ghi đè giá trị; `contacts.display_name` ghi đè, dấu vết chỉ còn trong payload của sự kiện `profile.updated` | thiếu | S020-006 |
| 13 | **Mã và gộp có lịch sử** | Mặt hàng: `merged_into` một lần, **đi theo chuỗi** A→B→C (`db/migrations/0068…sql:6-8`) | Ghép giữ `merged_into` nhưng chỉ đọc một cấp; bằng chứng ghép không được kiểm và ghi đè bằng chứng gốc (`merge.ts:28`); tách thì **xoá** dòng danh tính (`merge.ts:55`) | yếu | S020-003, 005, 025 |
| 14 | **Nhật ký ai làm** | `posting_log` cho mọi thao tác, kèm phiên bản kernel (R-KER-10) | `touch_events.actor`, `dims.by`; action ghi còn có bằng chứng của lõi. Chưa có phiên bản kernel. Nguồn bị lặp tiền tố thành `user:user:<id>` (§6.8) | yếu | S020-014 |
| 15 | **Chủ chứng từ** | `ownDocument`: app chỉ nộp chứng từ của mình (R-EVENT-13); cổng `LEDGER` (`packages/ledger-port/src/index.ts`) | Nguồn là chữ tự do, chưa kiểm app nào được ghi loại nào | thiếu | S020-001 |
| 16 | **Đầu vào xấu có chỗ chờ** | Bể `intake_inbox` (ADR-0014) | Sai khuôn, sai phiên bản ⇒ trả lỗi, không lưu | thiếu | S020-010 (dùng `sync_inbox` của lõi) |
| 17 | **Tự chẩn đoán có cách sửa** | Mỗi phép có `remedy`, người xử lý, chặn khoá sổ (`ledger.diagnostics.ts:83…`), có phép kiểm chính trigger (`LEDGER_TRIGGERS`, `:307`) | SC-CAKE-2…5 có mẫu lỗi, không có cách sửa; SC-CAKE-1 đọc tệp migration, không hỏi CSDL đang chạy | yếu | S020-014 |
| 18 | **Luật đổi kernel** | K0–K3, R-KER-1…10 (`docs/rules/RULE-KERNEL.md`) | Canon nói kế thừa R-KER, nhưng không có mốc hiệu năng và không có cổng nào nhắc | thiếu | S020-016 |
| 19 | **Phát ra ngoài qua outbox** | `emitEvent` cùng giao dịch | 0 sự kiện. Action khai `emits` nhưng tìm `emitEvent`, `events.emit`, `event_outbox` trong `apps` và `packages` không thấy lời gọi | thiếu | S005-6 |

**Đếm:** 5 có · 6 yếu · 8 thiếu.

Khác biệt chính đáng: sổ tiền cần cân Nợ = Có, khoá kỳ và số liên tục. Sổ chạm không cần ba thứ đó. Không chép chúng sang.

**Mức tương thích lõi mới.** `0101:10-13` định nghĩa lại `bizcity_tenant_visible` theo kiểu mở khi thiếu đơn vị. Từ migration 0039, lõi đóng khi thiếu. Cài mới trên 0.9.18 sẽ chạy 0039 trước rồi 0101 mở lại, và bộ canh của lõi báo `UAR_RLS_FAIL_OPEN` (`packages/platform/src/core/security/rls-guard.ts`). Ngoài ra `apps/api/src/care/ingress.ts:61` tìm đơn vị từ `channel_accounts` khi chưa có ngữ cảnh đơn vị, nên sau khi lõi đóng, cổng nhận sẽ không thấy tài khoản nào. Lane L1 sửa hai chỗ này (S020-104).

## 4. Sáu bất biến của Care Kernel

| Bất biến (handoff §2.2) | Mã giữ | Test chứng minh | Còn thiếu |
|---|---|---|---|
| 1. `contact_id` bất biến; danh tính theo kênh và phạm vi; ghép bằng chứng, không theo tên; tách giữ lịch sử | `identity.ts:37-60`; chỉ mục `contact_identities_live` (`0101:52`); `PROOF_KINDS` không có tên (`channel.ts:55`) | `scenarios.ts:50`, `:65`, `:137`; `inbox.http.test.ts:56`, `:80` | Không trigger chặn DELETE `contacts` (canon R-CAKE-SPINE-2 ghi "trigger"). Tách xoá dòng. Chuỗi ghép. Máy chủ tin chữ `phone` do màn gửi. `tax_code` có trong canon nhưng `byProof` không xử lý |
| 2. Một cửa, chống trùng, đến muộn không lùi | `submit-touch.ts:28-46`, `:80` | `scenarios.ts:80`, `:86`; `inbox.http.test.ts:40` | Cửa thứ hai ở `pos-events.ts` (hết khi gỡ Open POS). Khoá song song. Bản cũ đến sau bị từ chối nhưng không để lại dấu |
| 3. Sổ chỉ thêm, sửa bằng dòng đảo, 360 dựng lại được, PII có phạm vi | `0101:168-173`; `state.ts` | `scenarios.ts:102`; `diagnose.http.test.ts:32-40`; `scope.http.test.ts:78` | Thu hồi tin chỉ xoá `messages.body`; chữ gốc còn ở `touch_events.payload` và `touch_event_versions` (`submit-touch.ts:35-44`). "Chưa trả lời" lấy tin cuối của mọi kênh |
| 4. Việc chăm sóc đủ ai, ở đâu, khi nào, việc gì, chứng từ, kết quả | `kind = 'task'` đã có trong CHECK | chưa có | Thực thể thuộc L3; L0 cấp hàm ghi sổ (S020-001) |
| 5. Gửi có quyền, đúng tài khoản, đồng thuận, không báo thành công lúc xếp hàng | `send.ts:13-31`; `channel_commands` | `scenarios.ts:165`; `send.http.test.ts` | Không có chỗ lưu đồng thuận theo khách (S020-323) |
| 6. Trạng thái nghiệp vụ ở Cake, việc và cảnh báo dùng của lõi | Kernel không phụ thuộc máy chủ | — | Theo thiết kế của L3 và L5 |

### 4.1 Năm lỗi phải sửa đầu tiên

L3 báo ba lỗi đầu; lane này đã mở mã xác nhận cả năm. Chưa lỗi nào được dựng lại bằng test.

**1. Ghép khách theo lời khai.** `ProofSchema` (`packages/contracts/src/cake/channel.ts:55-62`) chỉ đòi `userId` khi `kind = 'human'`. `mergeContacts` (`merge.ts:14-22`) kiểm khuôn rồi ghép, không so hai khách có chung số hay email. Người có quyền ghép chọn "Số điện thoại" là ghép được hai người lạ, và sổ ghi rằng có bằng chứng số điện thoại. Trái R-CAKE-ID-2. Ngoài ra `merge.ts:28` ghi đè `proof` của **mọi** danh tính được chuyển bằng bằng chứng của lần ghép: dòng đang hiệu lực không còn cho biết vì sao số đó từng được xác nhận. Bằng chứng gốc còn ở dòng đã đóng.

**2. Bằng chứng "người xác nhận" ghi sai người.** Màn gửi cứng `userId: '7'` (`apps/web/src/screens/Contact360.tsx:19`), và máy chủ nhận nguyên giá trị trong thân (`apps/api/src/care/commands.ts:17-18`). `actor` của sự việc thì đúng vì lấy từ phiên, nên lần ghép cũ vẫn tra được người thật qua `touch_events.actor`.

**3. Không có khoá ghi song song.** Ràng buộc UNIQUE cứu được sổ, không cứu được trạng thái:

| Hai yêu cầu cùng lúc | Chuyện xảy ra | Sổ | `contact_state` |
|---|---|---|---|
| Cùng `source`, cùng `docKey`, tin mới | Cả hai không thấy tin cũ. Lần chèn thứ hai chờ lần đầu, rồi vấp UNIQUE (`0101:104`) và lùi cả giao dịch | **Không trùng** | Đúng |
| Cùng tin, cùng phiên bản mới | Lần hai vấp khoá chính của `touch_event_versions` (`0101:113`) | Không trùng | Đúng |
| Cùng tin nhưng **khác** `source` | UNIQUE không áp | **Trùng** — S020-228 của L2 | Sai |
| Hai tin khác nhau của một khách | Mỗi bên tính trạng thái khi chưa thấy dòng của bên kia, bên ghi sau thắng | Đúng | **Có thể mất một tin** ("chưa trả lời", nhãn) cho tới lần ghi sau |
| Hai tin đầu tiên của cùng người lạ | Lần hai vấp `contact_identities_live`, lùi sạch | Đúng | Đúng |

Ở các dòng "vấp", bên gửi nhận lỗi máy chủ chứ không nhận `unchanged`, vì `fromKernel` chỉ đổi `KernelError` (`apps/api/src/runtime.ts:30`). Sổ chỉ đúng nếu bên gửi gửi lại. Bốn việc S005-2 (khoá), S005-3 (`tax_code`), S005-4 (view `touches_by_contact`), S005-5 (lệnh dựng lại) đang đánh ☑ nhưng mã không có. Đề nghị điều phối hạ về ◐; lane này không sửa CHECKLIST.

**4. Ghép hai chặng làm khách cuối mất lịch sử của khách đầu.** `mergedFrom` chỉ lấy khách có `merged_into` bằng đúng mã đang hỏi (`pg-care-repo.ts:77`); dòng thời gian cũng vậy (`inbox.ts:153`). Sau A→B rồi B→C, dòng sổ của A không vào trạng thái, nhãn hay dòng thời gian của C. Tách A lúc này còn vướng thêm: danh tính của A đang hiệu lực dưới tên C, nên mở lại dòng cũ sẽ vấp chỉ mục.

**5. Phép đọc sai lặng lẽ.** "Chưa trả lời" của khách lấy hướng của tin cuối trên **mọi** kênh (`state.ts:33-37`), nên trả lời ở Facebook xoá dấu chờ ở Zalo. Bộ lọc hội thoại dùng `last_direction` của từng hội thoại nên không dính. `cake.contact.timeline` nhận con trỏ nhưng truy vấn chỉ có `limit` (`inbox.ts:154-155`): khách có nhiều dòng thì không bao giờ xem được phần cũ.

## 5. Ma trận chức năng

Mức: 0 chưa có · 20 hợp đồng hoặc bộ giả · 40 mã + unit test, hoặc có mã nhưng hụt yêu cầu chính · 60 API thật + CSDL thật trong test · 80 E2E hệ thật · 100 nghiệm thu. `ck` = `packages/care-kernel/src`, `api` = `apps/api/src`, `platform` = `@bizcity/platform`.

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1, S2) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F03-01 | Người lạ nhắn lần đầu ⇒ có khách và danh tính kênh | `ck/identity.ts:37` | — | KEEP | Tự chạy | S1/S2 không đổi `contact_id` | — | 60 · `inbox.http.test.ts:56` |
| F03-02 | Khách nhắn lại, hoặc nhắn qua tài khoản khác cùng phạm vi ⇒ đúng khách cũ | `ck/identity.ts:39-44` | — | KEEP | Tự chạy | — | — | 60 · `care.pg.test.ts` (kịch bản G1) |
| F03-03 | Trùng tên không bao giờ tự ghép | `channel.ts:55`; `diagnose.ts:28` | — | KEEP | Tự chạy | Trụ cũng cấm | — | 60 · `scenarios.ts:65` |
| F03-04 | Đang chat, lưu số / email của khách; xác nhận số là của khách | Không có action. Tìm `cake.contact.update`, `note`, nơi ghi danh tính `phone` ngoài test: không thấy | — | BUILD | Ghi danh tính `asserted`, xác nhận ⇒ `proven` | Số đã xác nhận thành `partner.code` | S020-004, 006 | 0 |
| F03-05 | App khác tra hoặc xin tạo khách theo danh tính | Có khuôn `cake.contact.lookup`, `resolve`, `link` (`packages/contracts/src/cake/actions.ts:118-151`); chỉ có bộ giả | `contactRefSchema` · `@bizcity/contracts` | BUILD | Mở trong cùng bản cài | Kiot, Kế toán tra bằng khoá máy | S020-009 | 20 |
| F03-06 | Ghép hai khách có bằng chứng | `ck/merge.ts:14` | `runAction`, bằng chứng của lõi | ADAPT | Người có quyền ghép | Phát `cake.contact.merged` | S020-005 | 40 · `inbox.http.test.ts:80`; hụt phần kiểm bằng chứng |
| F03-07 | Tách trong 30 ngày, lịch sử còn nguyên | `ck/merge.ts:45` | — | ADAPT | Tự chạy | Phát `cake.contact.unmerged` | S020-003, 005 | 40 · `scenarios.ts:137`; hụt vì xoá dòng |
| F03-08 | Ghép nhiều chặng A→B→C vẫn đủ lịch sử | Đọc một cấp (`api/care/pg-care-repo.ts:77`, `api/care/inbox.ts:153`) | Khuôn chuỗi gộp mặt hàng của Kế toán | BUILD | Tự chạy | App khác đi theo tới khách cuối | S020-025 | 0 |
| F03-09 | Gợi ý "có thể cùng người" kèm lý do | Chỉ so tên (`api/care/inbox.ts:138-150`); không tìm thấy test API | — | ADAPT | Trùng số, email, MST, địa chỉ | Trùng mã đối tượng ở trụ | S020-025 | 20 |
| F03-10 | Mọi tin vào sổ một lần, sửa tin có dòng đảo | `ck/submit-touch.ts:23` | — | KEEP | Tự chạy | — | — | 60 · `care.pg.test.ts` |
| F03-11 | Gắn nhãn, giao người để lại dòng sổ | `ck/commands.ts:9-47` | — | KEEP | Tự chạy | — | — | 60 · `scenarios.ts:113`, `:125`; `scope.http.test.ts:60` |
| F03-12 | Đơn, ghi chú, việc để lại dòng tham chiếu trên trục | Chỉ có đơn từ cửa hàng cũ (`api/orders/pos-events.ts:66`), đi cửa phụ. Lưu nháp và gửi đơn chưa để dấu | `documentSpine` · `platform/core/document-spine` | ADAPT | Mỗi bước của đơn CRM lên trục | Trạng thái nhận, giữ, ghi sổ từ Kế toán lên cùng chuỗi | S020-001 | 40 · `orders.http.test.ts:148`; về 0 lúc gỡ Open POS cho tới khi S020-001 xong |
| F03-13 | Dựng lại trạng thái khách từ sổ | `ck/state.ts:20`; so ở `diagnose.ts:30` | — | ADAPT | Lệnh dựng lại | — | S020-014 | 40 · `diagnose.http.test.ts:32`; chưa có lệnh dựng |
| F03-14 | Hai tin cùng lúc không lỗi, không ghi đè trạng thái | Chỉ UNIQUE | — | BUILD | Tự chạy | — | S020-002 | 20 |
| F03-15 | Địa chỉ, nhu cầu, cỡ, ngày sinh có nguồn, người ghi, lịch sử | Khoá `birthday, gender, real_name, source, size` (`packages/contracts/src/flex/registry.ts:59-63`), không nơi ghi | Khuôn `entity_attributes` (Kế toán) | BUILD | Tự chạy | Bản chụp đi theo đơn | S020-006 | 0 |
| F03-16 | Ghi chú nội bộ về khách | Không | `logActivity` · `platform/entity/entity` | ADAPT | Tự chạy | — | S020-001 (dòng sổ); màn ở L3 | 0 |
| F03-17 | Khách đồng ý / từ chối nhận tin, theo kênh | Không | — | BUILD | Chặn gửi hàng loạt | Kiot, Kế toán không cần | S020-323 | 0 |
| F03-18 | Thu hồi tin hoặc xoá dữ liệu cá nhân ⇒ không còn bản nào | Chỉ xoá `messages.body` (`submit-touch.ts:158-165`) | `redactActivity` chưa có | BUILD + PROPOSE_CORE | Tự chạy | Không đòi trụ xoá chứng từ | S020-015 | 20 · `scenarios.ts:238` |
| F03-19 | Khách có mã đối tượng đúng quy tắc trụ | `customerOf` (`api/orders/service.ts:44-51`) | `partnerCodeSchema`, `partnerRefSchema` | ADAPT | Tính sẵn mã, chưa gửi | Dùng ngay khi ra đơn | S020-004 | 40 · `orders.http.test.ts:203`; hụt chuẩn hoá số |
| F03-20 | Một khách nối nhiều mã, nhiều app, có lịch sử | `contact_links`: một mã mỗi app, CSDL chỉ nhận `kind='partner'` (`0102_catalog.sql:146`) trong khi hợp đồng nhận cả `customer` (`contact-contract.ts:27`) | `entityLinks.link / resolveRemote / close / history` · `platform/core/master-data` (**có từ 0.9.7**) | REUSE | Bảng rỗng | Mã Kiot, mã Kế toán | S020-008 | 20 |
| F03-21 | App khác kéo thay đổi của khách, so khớp, theo được ghép và tách | Không | `defineAxis` · `platform/core/axes`; `tableAxisServe`, `mountSyncPull` · `platform/core/sync/pull`; `decideApply` · `@bizcity/contracts` | REUSE | Tắt | App bạn đổi liên kết, không đụng sổ tiền | S020-010, 017 | 0 |
| F03-22 | Khách tạo, ghép, đổi ⇒ sự kiện | 29 chỗ khai `emits`, không nơi nào phát | `emitEvent` · `platform/core/events` | REUSE | Quy trình của L5 nghe | Gửi app bạn qua `peer-delivery` | S005-6 | 20 |
| F03-23 | Khách trên đơn CRM tới đúng một đối tượng ở Kế toán; mơ hồ thì giữ trước khi ghi sổ | Không gửi chứng từ nào sang Kế toán. Phía nhận tự tạo đối tượng theo mã (§2.1) | `partnerRefSchema`, `contactRefSchema` · `@bizcity/contracts` | BUILD (CRM) + ADAPT (Kế toán) | Đơn vẫn chụp sẵn khối khách đúng khuôn | S1: CRM gửi khung khách. S2: Kiot gửi cùng khung | S020-021…024 | 0 |
| F03-24 | Mở hồ sơ: danh tính, nhãn, dòng thời gian mọi kênh | `api/care/inbox.ts:124-166` | `list` có con trỏ | ADAPT | Tự chạy | — | S007-5, S020-011 | 60 · `inbox.http.test.ts`, `scope.http.test.ts:78` |
| F03-25 | Thấy khách đã mua gì ở mọi nguồn | Không | — | BUILD | Đơn của CRM | S1: thêm trạng thái ghi sổ. S2: đọc thêm `kiot.customer.lookup` | S020-012 | 0 |
| F03-26 | Thấy công nợ | `api/orders/partner.ts:23-46` | — | KEEP + ADAPT | "Chưa nối kế toán" | Số Kế toán, ghi giờ | S010-3, S020-013 | 60 · `orders.http.test.ts:203` (Kế toán giả) |
| F03-27 | Che số, địa chỉ, tin, công nợ theo quyền | Che tin ngoài phạm vi; ai có `cake:contacts-xem` thấy mọi số | `maskFields` · `platform/core/field-mask` | REUSE | Tự chạy | — | S020-011 | 40 · `scope.http.test.ts:78` |
| F03-28 | Tự kiểm trục và đối soát với trụ | SC-CAKE-1…8 | `reconcileAxis` · `platform/core/sync/reconcile` | ADAPT | Kiểm nội bộ | So mã đối tượng | S020-014, 010 | 40 · `diagnose.http.test.ts:40` |
| F03-29 | Danh tính WhatsApp, Instagram, Telegram | Không có trong danh sách kênh (`0101:41`) | — | DEFER | — | — | — | — |

**Điểm:** 28 dòng không DEFER, tổng 820, trung bình **29 %**.

**Mỗi chức năng để lại gì trên trục:** F03-01…11 và 16 ghi `touch_ledger`. F03-04, 15, 17 ghi `contact_facts` cộng một dòng sổ không chứa giá trị. F03-12, 19, 20, 23 ghi tham chiếu. F03-21…28 chỉ đọc, không ghi sự thật mới.

## 6. Thiết kế

### 6.1 Sự thật nào ở đâu

Quy tắc chọn: **việc đã xảy ra** là dòng sổ. **Điều đang đúng về khách** là thuộc tính có hiệu lực. **Thứ app khác làm chủ** là tham chiếu.

| Thông tin | Chủ | Hình thức | Dòng sổ | Đọc ở 360 | App khác tham chiếu |
|---|---|---|---|---|---|
| Số điện thoại, email, MST | Cake | `contact_identities` (`phone`, `email`, `tax_code`) | `identity` | Kèm "đã xác nhận" hoặc "khách khai" | `partner.code`, hoặc `identity` có bằng chứng |
| Tên gọi khi chat, tên thật | Cake | `contact_facts` | `identity` | Tên hiện tại + lịch sử | Bản chụp trên chứng từ |
| Tên và MST của đối tượng | Kế toán | tham chiếu | — | Khối công nợ | — |
| Địa chỉ, ngày sinh, nhu cầu, cỡ | Cake | `contact_facts` | `note`, `dims.fact` = tên khoá | Giá trị + tin nguồn | Bản chụp địa chỉ trên đơn |
| Ghi chú | Cake | `logActivity` của lõi | `note` | Danh sách | Không |
| Nhãn, người phụ trách, giai đoạn | Cake | sổ ⇒ dẫn xuất ở `contact_state` | `tag`, `assign` (đã có), `stage` (CHECK đã có, chưa nơi ghi; S020-321) | Đầu hồ sơ | Không |
| Lịch hẹn, việc | Cake (L3) | `care_tasks` + việc của lõi | `task` | Việc kế tiếp | `cake.care-task:<id>` |
| Đồng thuận nhận tin | Cake | `contact_facts`, khoá theo kênh | `note`, `dims.fact = consent` | Dải cảnh báo | Không |
| Báo giá, đơn bán, giao hàng, trả hàng của CRM | Cake (L4) | chứng từ | `document`, mỗi bước một dòng | Danh sách đơn | `doc_ref`; Kế toán nhận chứng từ |
| Đơn bán, giao hàng, trả hàng của Kiot | Kiot | tham chiếu, đọc khi mở | — (không chép đơn Kiot vào sổ chạm) | Khối mua hàng | `doc_ref` của Kiot |
| Công nợ | Kế toán | tham chiếu, **không lưu số dư** | — | Khối công nợ, có giờ | `partner.code` |
| Đánh giá, khiếu nại từ kênh | Cake | tin hoặc bình luận | `comment` / `message` | Dòng thời gian | Không |
| Khiếu nại trên đơn | App làm chủ đơn | việc chăm sóc (đơn CRM) hoặc tham chiếu (đơn Kiot) | `task` hoặc — | Đơn liên quan | `doc_ref` |

**Trả lời các lane:** đồng thuận dùng chung `contact_facts`, không mở bảng `contact_consents` như L3 dự kiến; việc S020-323 giữ nguyên mã. Số người nhận hộ (`role = 'recipient'`) là thuộc tính `cake.contact.recipient`, không bao giờ thành danh tính. Tin quan trọng (S020-223) là dòng `note` mang `message_id`. Khách nhập từ tệp (S020-320) đi qua `resolveIdentity` với mức `asserted`.

**Không thêm loại dòng sổ mới.** CHECK ở `0101:125` đã đủ. Nếu thêm loại `fact`, mỗi lần gõ địa chỉ sẽ kéo theo thay đổi kernel mức cao mà không thêm khả năng nào.

### 6.2 Bảng `contact_facts` *(đề xuất; số migration do điều phối cấp)*

Khuôn lấy từ `entity_attributes` của Kế toán: chỉ thêm, có hiệu lực, giá trị hiện hành là ảnh chụp.

```sql
CREATE TABLE contact_facts (
  fact_id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id    bigint NOT NULL,
  contact_id   text   NOT NULL REFERENCES contacts(contact_id),
  key          text   NOT NULL,            -- cake.contact.address, …birthday, …need, …consent.<kênh>
  value        jsonb,                      -- NULL chỉ khi redacted_at khác NULL
  confidence   text   NOT NULL CHECK (confidence IN ('proven','asserted','guessed')),
  source       text   NOT NULL,            -- theo ngữ pháp nguồn ở §6.8
  source_ref   text,                       -- mã tin hoặc doc_ref nơi lấy
  event_id     text   NOT NULL REFERENCES touch_events(event_id),
  valid_from   timestamptz NOT NULL,
  valid_to     timestamptz,
  redacted_at  timestamptz,
  CHECK (valid_to IS NULL OR valid_to >= valid_from),
  CHECK ((value IS NULL) = (redacted_at IS NOT NULL))
);
CREATE UNIQUE INDEX contact_facts_live ON contact_facts (tenant_id, contact_id, key) WHERE valid_to IS NULL;
```

- Trigger chỉ cho hai kiểu UPDATE: đóng `valid_to` một lần; che giá trị (`value → NULL` và đặt `redacted_at`).
- Khoá, kiểu, độ dài và cờ dữ liệu cá nhân khai ở `packages/contracts/src/flex/registry.ts`; thêm `address`, `need`, `consent.<kênh>`.
- `entity_meta` giữ vai **ảnh chụp** cho bộ lọc ngày sinh và giới tính đang chạy. Chỉ kernel ghi các khoá `cake.contact.*`, cùng giao dịch. Như vậy vẫn có một nguồn sự thật.
- Khi ghép: thuộc tính của khách bị ghép ở lại đúng `contact_id` của nó. Phép đọc lấy cả họ khách; hai giá trị khác nhau thì ưu tiên khách giữ lại và hiện cả hai. Riêng đồng thuận: **từ chối thắng**, dù nằm ở khách nào. Vì không chép dòng, tách khách không phải dọn gì.

### 6.3 Hàm kernel

```ts
// packages/care-kernel — đề xuất, xuất ở cổng công khai index.ts
recordFacts(deps, { contactId, facts, sourceRef, actor }): Promise<{ touchId }>
confirmIdentity(deps, { contactId, channel, externalId, actor }): Promise<void>   // asserted ⇒ proven, proof human
recordRefTouch(deps, { contactId, kind: 'document'|'note'|'task', source, docKey, version, ref, verb, conversationId, actor, at })
rebuildState(deps, contactId): Promise<{ changed: boolean }>
contactFamily(repo, contactId): Promise<string[]>   // khách gốc + mọi khách đã ghép vào, mọi cấp
```

- `recordRefTouch` thay đoạn ghi thẳng ở `pos-events.ts` (đoạn đó bị L4 xoá). L3 gọi nó cho việc và ghi chú, L4 cho từng bước của đơn và cho trạng thái Kế toán báo về. Nó dùng cùng luật khoá và phiên bản với `submitTouchIn`, và kiểm nguồn được ghi loại nào: `app:ketoan` chỉ ghi `document`, `ref` phải mang tiền tố của nguồn, theo khuôn `ownDocument`.
- `tx` nhận khoá: `repo.tx(lockKeys, fn)` gọi `pg_advisory_xact_lock` theo `(tenant, source, doc_key)`, rồi theo `contact_id` sau khi biết khách. Khoá nhiều khách theo thứ tự chữ để hai lệnh ghép ngược chiều không chờ nhau mãi.
- `dims` không bao giờ chứa số điện thoại hay địa chỉ (R-CAKE-PII-1).

**Action** *(đề xuất)*: `cake.contact.fact-save` theo khuôn L3 đã viết ở [§4.2](30-LANE-3-CHAM-SOC-KHACH.md), quyền `cake:contacts-sua`; `cake.contact.identity-confirm`, cùng quyền; `cake.contact.redact`, quyền mới `cake:contacts-xoa-du-lieu`, rủi ro cao.

| Lỗi *(đề xuất)* | Khi nào | Người dùng làm gì |
|---|---|---|
| `CAKE_IDENTITY_TAKEN` | Số thuộc khách khác | Mở hai khách, ghép nếu đúng là một |
| `CAKE_PHONE_INVALID` | Không ra dạng `0` + chín số | Sửa số; số nước ngoài lưu như ghi chú (Q020-L0-6) |
| `CAKE_MERGE_PROOF_UNVERIFIED` | Chọn bằng chứng "số điện thoại" mà hệ thống không thấy trùng | Chọn "Tôi xác nhận" |
| `CAKE_UNMERGE_ORDER` | Tách A khi B, nơi chứa A, đã ghép tiếp vào C | Tách B trước |

### 6.4 Ghép và tách

- **Bằng chứng do máy chủ suy ra.** Hai khách không thể cùng giữ một số đang hiệu lực, vì `contact_identities_live` chặn. Do đó khi nhân viên lưu số đã thuộc khách khác, kernel ghi một sự việc `identity.conflict` cho cặp khách đó. Lệnh ghép với `proof.kind = phone` phải kèm mã sự việc ấy. Mọi lần khác chỉ nhận `human`. Hợp đồng bỏ hẳn `userId` khỏi thân; máy chủ lấy người từ phiên, và khoá máy không được ghép.
- **Danh tính giữ bằng chứng gốc.** Khi chuyển sang khách mới, dòng danh tính giữ `proof` cũ; lần ghép được ghi ở `dims` của dòng `merge` và ở mã sự việc.
- **Lần ghép cũ:** chưa lần nào có `identity.conflict`, nên SC-CAKE-16 sẽ liệt kê mọi lần ghép khai số hoặc email để người xem lại một lần. Không tự tách.
- **Chuỗi:** `contactFamily` dùng truy vấn đệ quy có chặn vòng. Bốn nơi dùng chung: tính trạng thái, dòng thời gian, tra cứu, thuộc tính.
- **Tách:** đóng dòng danh tính do lần ghép tạo thay vì xoá, mở dòng mới cho khách cũ, bằng chứng trỏ sự việc tách. Tách theo thứ tự ngược với ghép.
- **Khách của hội thoại nhóm** (L2 chờ chốt ở F02-18). Hôm nay nhóm mang `contact_id` của người nhắn đầu tiên. Chốt: mỗi **tin** thuộc `contact_id` của người gửi; hội thoại nhóm không được dùng làm khách của đơn, nhãn hay việc. Người lập đơn phải chọn một người trong nhóm.
- **Phạm vi danh tính Zalo cá nhân** (S020-232 của L2). Nếu đo thấy mã người dùng khác nhau theo từng số, đổi phạm vi sang `account:<id>` bằng cách đóng dòng cũ và mở dòng mới, giữ `contact_id`. Nếu mã chỉ duy nhất trong từng số thì có thể đã nhập nhằng hai người vào một khách; phải lập danh sách cho người tách, không sửa tự động.
- **Hội thoại mở sau khi ghép:** lưu `conversations.opened_by_identity_id` *(đề xuất)*. Lúc tách, hội thoại đi theo danh tính đã mở nó. Dòng sổ cũ không đổi; dòng thời gian ghi "phát sinh trong thời gian ghép".

### 6.5 Liên kết sang ba trụ

Dùng `entityLinks` của lõi, bỏ dần `contact_links`. Ghi chú đầu migration 0007 của lõi nói rõ bảng này sinh ra để thay cột `ext_*` của open-cake.

| Trường `entity_links` | Giá trị |
|---|---|
| `entity_type` | `contact_partner` — tên riêng vì đây là liên kết từ khách sang **đối tượng**, không phải hai ID của cùng một bản ghi |
| `local_id` | `contact_id` |
| `peer_instance` | mã bản cài của Kế toán hoặc Kiot |
| `remote_code` | `partner.code` |
| `link_kind` | `canonical`: mã dùng cho đơn mới, mỗi app một mã. `alias`: mã khác còn nợ hoặc còn lịch sử |
| `evidence_ref` | mã sự việc |

Hai điểm kernel phải tự kiểm. Lõi chỉ chặn trùng theo `remote_id`, còn ở đây dùng `remote_code`, nên một mã gắn hai khách phải bị chặn ở kernel, trừ `KHACH-LE`. Trạng thái đẩy (`push_status`) không thuộc bảng này: việc tạo đối tượng ở Kế toán theo dõi bằng việc giao của outbox.

**Khi Cake ghép A vào B:** liên kết của A đóng lại, mã của A gắn vào B dạng `alias`. Kiot và Kế toán không đổi gì. Khối công nợ của B hiện hai mã, hai số dư, và câu "Hai mã đối tượng, gộp ở Kế toán". Khi Kế toán có gộp đối tượng (S029-20), feed `partners` cho biết mã nào gộp vào mã nào và Cake đổi liên kết theo. Cake không bao giờ tự lập bút toán chuyển nợ.

**Khi đổi số điện thoại:** `partner.code` cũ giữ nguyên vì Kiot không cho đổi số của khách. Số mới là danh tính mới, mã cũ vẫn `canonical` nếu còn dùng.

### 6.6 App khác tra, nghe và mở Contact 360

| Nhu cầu | Đường | Trạng thái |
|---|---|---|
| Tra khách từ mã đối tượng | `GET /api/v1/contacts/lookup?app=&code=` *(đề xuất bổ sung cho BIZCITY-CONTACT)* ⇒ `{ contactId, mergedInto, status }` | S020-009 |
| Tra từ số, email, MST | Như BIZCITY-CONTACT §1, chỉ khớp `proven`, số được chuẩn hoá trước | S020-009 |
| Biết khách ghép / tách | Sự kiện, kèm feed của trục `contact` để bù khi lỡ | S005-6, S020-010 |
| Mở hồ sơ | `#/contacts/<contact_id>` đã chạy (`apps/web/src/main.tsx:51`). Mở bằng khách đã ghép phải chuyển sang khách còn hiệu lực; hôm nay `cake.contact.get` trả đúng khách cũ | S020-011 |
| Kiot, Kế toán lưu `contact_id` | Không cần. Trụ giữ `partner.code`, Cake giữ bảng nối. `contact_id` chỉ đi kèm chứng từ làm dấu vết (§6.9) | — |

Người dùng lõi (`sub`) là **nhân viên**, không phải khách. Không trộn hai trục: `actor` là `sub`, `contact_id` là khách.

**Trục `contact` cho đồng bộ:** `defineAxis({ axis: 'contact', module: 'cake', entityType: 'contact', eventPrefix: 'cake.contact.', serve: tableAxisServe({ table: 'contacts', id: 'contact_id', columns: ['kind','status','merged_into'] }) })`, kèm trigger từ `changelogTriggerDdl`. Cần thêm `contacts.updated_at`. Feed không mang tên và số. Lõi ghi "chưa có ADR về chủ khách khi nối nhiều app, viết ADR trước khi đồng bộ" (`docs/DINH-DANH-CHU-DU-LIEU.md` §4 mục 2), nên S020-018 đi trước S020-010.

### 6.7 Tên sự kiện (S005-6)

**Chốt: `cake.<đối tượng>.<việc đã xảy ra>`.** Lõi buộc sự kiện của action mang tiền tố module và giữ `bizcity.*` cho riêng nó (STD-EVT-3, `packages/platform/src/core/actions.ts:172`). Khuôn ở `events.ts:145` đòi ít nhất ba đoạn, chữ thường, gạch nối, không có `_`. Kernel Kế toán viết cùng luật: "Không module nào được phát `bizcity.*`" (`documents/kernel-events.ts`). Kiot đã phát `kiot.*`. Vì vậy Q020-L5-2 coi như đã trả lời.

| Sự kiện | `subject` | `data` (chỉ mã và số) |
|---|---|---|
| `cake.contact.created` | `cake.contact:<id>` | `{ contact_id, kind }` |
| `cake.contact.merged` | khách bị ghép | `{ from, into, proof_kind }` |
| `cake.contact.unmerged` | khách được tách | `{ contact_id, was_into }` |
| `cake.contact.identity-changed` | khách | `{ contact_id, channel, op, confidence }` |
| `cake.contact.fact-changed` | khách | `{ contact_id, key }` |
| `cake.contact.partner-linked` | khách | `{ contact_id, peer, partner_code_hash, link_kind }` |
| `cake.touch.recorded` | khách | `{ touch_id, contact_id, conversation_id, kind, direction, channel, backfill, by }` |
| `cake.message.requested` | hội thoại | `{ message_id, contact_id, conversation_id, channel, by }` |
| `cake.order.*` | `cake.order:<id>` | L4 đặt; phải có `contact_id`, không có tên hay số của khách |

- `partner.code` thường là số điện thoại nên chỉ gửi giá trị băm. Bên cần mã thật gọi tra cứu có quyền.
- Kernel gọi `repo.publish(event)`, hàm mới của cổng `CareRepo` mà L1 đề xuất ở S020-110. Bản PostgreSQL cài bằng `emitEvent` trong **cùng giao dịch** với dòng sổ, `dedupeKey = <event_id>@<version>`. Kernel vẫn không phụ thuộc lõi.
- Cờ `backfill` để L5 không chạy quy trình cho tin cũ.
- Phân việc: L1 làm đường phát (S020-110), L0 chốt tên và trường (S005-6). S020-501 của L5 trùng hai việc này nên bỏ.

**Ánh xạ 29 chỗ khai `emits` trong `packages/contracts/src`.** Chưa chỗ nào được phát, nên đổi tên không làm hỏng bên nghe nào.

| Khai ở | Tên cũ (bỏ `bizcity.cake.`) | Tên mới | Số chỗ |
|---|---|---|---|
| `cake/actions.ts:51` | `channel.members_changed` | `cake.channel.members-changed` | 1 |
| `cake/actions.ts:70`, `:82` | `message.requested` | `cake.message.requested`; `:82` là trả lời bình luận, dùng chung tên | 2 |
| `cake/actions.ts:88`, `:95` | `touch.recorded` | `cake.touch.recorded` | 2 |
| `cake/actions.ts:126` | `contact.created` | `cake.contact.created` | 1 |
| `cake/actions.ts:139` | `contact.merged` | `cake.contact.merged` | 1 |
| `cake/actions.ts:145` | `contact.unmerged` | `cake.contact.unmerged` | 1 |
| `cake/actions.ts:150`, `cake/partner.ts:38` | `contact.partner_linked`, `partner.linked` | `cake.contact.partner-linked` (gộp làm một) | 2 |
| `cake/apikeys.ts:24`, `:29` | `apikey.created`, `.revoked` | `cake.api-key.created`, `.revoked`; bỏ khi chuyển sang `core.api-key.*` của lõi | 2 |
| `cake/channel-link.ts:35` | `channel_link.saved` | `cake.channel-link.saved` | 1 |
| `cake/orders.ts:80`, `:85`, `:91` | `order_request.saved`, `.sent`, `.cancelled` | `cake.order.saved`, `cake.order.submitted`, `cake.order.cancelled`; L4 có thể thêm bước, không đổi tiền tố | 3 |
| `cake/orders.ts:105` | `pos_link.saved` | **Xoá** cùng đường Open POS | 1 |
| `cake/staff.ts:37`, `:42`, `:48` | `staff.invited`, `.changed` | `cake.staff.invited`, `cake.staff.changed`; bỏ khi dùng `core.users.*` | 3 |
| `cake/staff.ts:59`, `:64`, `:69` | `role.changed` | `cake.role.changed`; bỏ khi dùng `core.roles.*` | 3 |
| `catalog/actions.ts:42`, `:55` | `catalog_item.created`, `.updated` | `cake.catalog-item.created`, `.updated` | 2 |
| `catalog/actions.ts:70` | `catalog_price.changed` | `cake.catalog-price.changed` | 1 |
| `flex/records.ts:53`, `:59`, `:65` | `bizcity.core.record.created`, `.updated`, `.archived` | `cake.record.created`, `.updated`, `.archived`; Cake không được phát thay lõi | 3 |

Sửa cùng lúc: khuôn tên ở `contracts/src/base/event.ts` và BIZCITY-CONTACT §3.

### 6.8 Nguồn ghi: người, quy trình tự động, AI, app khác

Kernel hôm nay ghép `user:` vào mọi tác nhân (`commands.ts:21`, `:40`; `merge.ts:23`; `send.ts:21`). Nhưng `ctx.actor` đã là `user:<id>` (`apps/api/src/actions.ts:42-43`), nên dòng đang ghi là `user:user:<id>`, và lệnh do khoá máy gọi thành `user:apikey:<id>`. Quy trình tự động cũng sẽ bị ghi như người. Chốt ngữ pháp dưới đây; kernel nhận `source` đã dựng sẵn và chỉ kiểm khuôn.

| Ai ghi | `source` của sự việc và `dims.by` | Tác nhân gửi lõi (`EventActorKind`, `events.ts:51`) | Được làm gì trên trục |
|---|---|---|---|
| Người | `user:<id>` | `user` | Theo quyền |
| Quy trình tự động | `auto:<quy trình>@<phiên bản>` | `system`, id là chính chuỗi đó | Nhãn, giao người, việc, nháp. **Không** ghép, tách, xác nhận số, xoá dữ liệu |
| AI qua MCP | `mcp:<client>` | `ai`, kèm người đã giao quyền | Đề xuất. Việc ghi cần người duyệt; dòng sổ giữ cả hai: `by = mcp:<client>`, `approved_by = user:<id>` |
| App bạn | `app:ketoan`, `app:kiot` | `apikey` | Dòng `document` mang tiền tố của mình, liên kết của mình |
| Kênh | `cell:<id>` | `system` | Tin, bình luận, danh tính kênh |
| Nhập tệp | `import:<lô>` | người chạy lô | Khách và thuộc tính ở mức `asserted` |
| Việc nền | `system:<việc>` | `system` | Dựng lại, đối soát |

- `auto:` thiếu phiên bản thì bị từ chối: phải biết luật nào, bản nào đã gắn nhãn. Quy trình do người bấm chạy vẫn là `auto:`; người bấm nằm ở `dims.on_behalf_of`.
- `by` có trong sự kiện, nên quy trình của L5 bỏ qua được dòng do `auto:` ghi mà không cần đọc sổ.
- Dòng cũ `user:user:` không sửa vì sổ chỉ thêm. Phép đọc bỏ tiền tố lặp khi hiện tên.
- `kind` của lõi chưa có giá trị riêng cho quy trình tự động. Dùng `system` là đủ; không đề xuất đổi lõi.

### 6.9 Khung khách ở cửa nhận của Kế toán

Đơn CRM và đơn Kiot là hai nguồn song song, cùng đi qua một cửa nạp và một phễu Store Day. Khung này thêm **một lần cho mọi nguồn**, không viết riêng cho CRM. Mọi tên mới trong mục này là đề xuất.

**a. Khối khách trên chứng từ.** Giữ nguyên `partner` của `bizcity_ledger_intake@1`. Thêm `extra.customer`; cửa nạp vốn lưu nguyên `extra` nên khuôn lõi không đổi.

```json
{
  "docKey": "cake.order:01…",
  "partner": { "code": "0909123456", "name": "Chị Ví Dụ", "phone": "0909123456" },
  "extra": {
    "customer": { "v": 1, "basis": "phone_confirmed", "contact": { "id": "01…" }, "instance": "crm-1" }
  }
}
```

| `basis` | Nghĩa | Mã gửi | Nguồn |
|---|---|---|---|
| `phone_confirmed` | Người hoặc kênh đã xác nhận số là của khách | số chuẩn hoá | CRM |
| `phone_declared` | Khách đọc số, thu ngân gõ | số chuẩn hoá | Kiot. CRM khi chưa xác nhận **không** dùng số làm mã |
| `linked` | Mã lấy từ liên kết đã có với Kế toán | mã của Kế toán | CRM, Kiot |
| `local` | Có khách nhưng chưa có số chắc chắn | `CAKE-<contact_id>` | CRM |
| `walk_in` | Khách lẻ | bỏ `partner` | cả hai |

- `contact.id` chỉ là dấu vết để mở lại Contact 360. Kế toán không dùng nó làm khoá, không tạo bảng theo nó. Kiot không gửi trường này (R-KIOT-10).
- Số và địa chỉ chỉ nằm ở `partner`, không chép vào `extra.retail` (luật RS-5).
- Khối được chụp lúc chốt đơn. Hồ sơ khách đổi sau đó không sửa đơn cũ.
- `partner` tính vào dấu vân nội dung của chứng từ; `extra.customer` không tính, như `extra.retail` ở máy nộp của L1. Nhờ vậy ghép khách không sinh phiên bản chứng từ mới.
- Tiền tố trong ví dụ theo khuôn `<app>.<loại>:<id>` của `bizcity_retail_source@1` §3; L4 chốt tên cuối.

**b. Kế toán gắn vào `partners`.** Thay lời gọi `upsert` thẳng bằng một hàm quyết định thuần `decidePartner`, dùng chung cho tiền kiểm và cửa nạp. Xét từ trên xuống, dừng ở dòng khớp đầu tiên:

| # | Điều kiện | Kết quả | Mã phát hiện |
|---|---|---|---|
| 1 | `walk_in` hoặc không có `partner` | `KHACH-LE`. Đơn còn nợ thì từ chối | `IN-MD-006` khách lẻ không được ghi nợ |
| 2 | Người đã từng chọn cho cặp (nguồn, mã gửi) | Đối tượng đã chọn | — |
| 3 | Mã đang dùng, loại khách, số và MST không trái nhau | Gắn | — |
| 4 | Mã cũ, còn hiệu lực ở ngày chứng từ theo `entity_codes` | Gắn vào đối tượng hiện hành | gợi ý "mã đã đổi" |
| 5 | Mã có nhưng là nhà cung cấp, đã ngừng dùng, hoặc số / MST trái nhau | **Giữ** | `IN-MD-007` mã khách không dùng được |
| 6 | Mã chưa có; số hoặc MST trùng đúng **một** đối tượng khác | **Giữ**, đề xuất sẵn đối tượng đó | `IN-MD-008` có thể là khách đã có |
| 7 | Mã chưa có; số hoặc MST trùng **từ hai** đối tượng | **Giữ**, hiện các đối tượng | `IN-MD-009` khớp nhiều khách |
| 8 | Mã chưa có, không trùng gì | Tạo mới, ghi nguồn | — |

Trùng **tên** không bao giờ là lý do khớp hay giữ. Bước 8 giữ thói quen hiện nay, nên cửa hàng một nguồn hầu như không thấy khác. Bước 6 và 7 dùng hai chỉ mục sẵn có `partners_phone`, `partners_mobile`, sau khi chuẩn hoá số.

**c. Giữ ở đâu.** Chứng từ mơ hồ là chứng từ **đúng khuôn**, nên vẫn nhận vào `accounting_events` ở trạng thái chờ với mã `KH-HOLD`, giống cách Store Day dùng `SD-HOLD`. Không đẩy sang bể chờ `intake_inbox`: bể đó dành cho chứng từ bị từ chối và tự đóng khi nguồn gửi lại, còn ở đây người của Kế toán mới là người quyết. Hệ quả:

- nguồn nhận trả lời "đã nhận, chờ xác định khách"; hàng đợi của CRM và Kiot không gửi lại;
- số đơn và tiền trong ngày vẫn đủ để đối chiếu với bảng kê của nguồn;
- ngày còn chứng từ `KH-HOLD` thì **chưa đóng được**, lý do hiện rõ từng đơn;
- kiểm khách phải đứng **trước** cổng Store Day. Đơn ghi nợ, thu nợ và chứng từ tới muộn được ghi ngay (`store-day/gate.ts`, `postsNowByPolicy`), mà đó lại là các đơn sai khách thì hại nhất;
- chứng từ đang giữ không tạo và không sửa đối tượng nào.

**d. Người xử lý.** Kế toán viên có quyền sửa đối tượng chọn một trong ba: *đúng là khách này*, *khách mới*, *sai mã, trả về nguồn*. Lựa chọn được lưu cho cặp (nguồn, mã gửi) trong `entity_codes` loại `external:<nguồn>`, nên đơn sau của người đó tự qua. Lưu kèm người chọn và chứng từ gốc. Kernel Kế toán phát `bizcity.partner.resolved` với mã băm. CRM nhận rồi ghi liên kết `canonical` hoặc `alias` vào `entity_links`, và từ đó gửi `basis = linked`.

**e. Ai được sửa thông tin đối tượng.** Chứng từ chỉ được **điền chỗ trống**. Giá trị khác với giá trị đang có thì giữ nguyên và báo gợi ý. Hôm nay nguồn tới sau ghi đè nguồn tới trước, nên hai nguồn sẽ đổi qua đổi lại tên và địa chỉ của nhau.

**f. Khách ghép hoặc tách sau khi đơn đã ghi sổ.**

| Việc ở CRM | Đơn đã ghi | Đơn còn chờ | Liên kết |
|---|---|---|---|
| Ghép A vào B, cùng mã đối tượng | Không đổi | Không đổi | Trỏ về B |
| Ghép A vào B, hai mã | Không đổi; hai công nợ còn riêng | Giữ mã đã chụp | B có mã chính và mã `alias` |
| Tách A khỏi B | Không đổi | Giữ mã đã chụp | Mã theo khách được tách |
| Đơn gán nhầm người | CRM gửi **phiên bản mới** của chứng từ; kernel Kế toán đảo bút toán cũ và ghi lại | Phiên bản mới thay bản chờ | — |
| Muốn dồn hai công nợ | Kế toán lập chứng từ cấn trừ, hoặc gộp đối tượng khi có S029-20 | — | Đi theo mã còn lại |

CRM không bao giờ tự gửi phiên bản mới cho hàng loạt đơn chỉ vì hai khách được ghép. Sửa khách của một đơn là hành động có người bấm, có lý do, và chịu khoá kỳ của Kế toán.

**g. Cùng một người mua ở cả hai nguồn.** Kiot dùng số điện thoại làm mã. CRM ra cùng mã khi số đã được xác nhận và chuẩn hoá đúng dạng (S020-004). Khi đó: **một đối tượng, một công nợ, một Contact 360** có đơn của cả hai nguồn. Nếu CRM chỉ có `CAKE-…` thì tạm thời là hai đối tượng. Lúc nhân viên xác nhận số, CRM tra Kế toán, thấy mã đã có thì gắn mã đó làm `canonical` và để `CAKE-…` thành `alias`; đơn cũ không đổi. Tổng đã mua lấy từ sổ Kế toán theo đối tượng, không cộng hai danh sách đơn.

**Phải sửa trước khi viết mã:** `docs/framework/06-NGUON-BAN-HANG.md` §3.2 và `BIZCITY-RETAIL-SOURCE-v1.md` §7 đang ghi CRM không gửi chứng từ bán. L4 dẫn việc sửa và ADR ở open-cake (R-CAKE-SIB-2, H-CAKE-LEDGER-INTAKE). Đổi cửa nạp là đổi kernel kế toán, nên cần ADR ở open-ketoan (S020-021).

### 6.10 Contact 360 là một phép đọc

Action *(đề xuất)* `cake.contact.overview`, `GET /api/v1/contacts/:contactId/overview?blocks=…`. Màn gọi khối tại chỗ một lượt, rồi mỗi khối từ xa một lượt, để Kiot chậm không kéo cả trang.

```ts
{ contactId, redirectedFrom: string | null,
  blocks: { [key]: { source: { app: 'cake'|'kiot'|'ketoan', instance: string | null },
                     status: 'ok'|'stale'|'not_connected'|'not_linked'|'denied'|'error',
                     asOf: string | null, readAt: string, data: T | null, masked: string[],
                     error?: { code, message, hint }, openUrl?: string } } }
```

| Khối | Nguồn | Độ mới | Quyền | S0 |
|---|---|---|---|---|
| `identity` | danh tính, liên kết | tức thì | `cake:contacts-xem`; số và email che khi thiếu `cake:contacts-pii-xem` *(đề xuất)* | đủ |
| `facts` | `contact_facts` | tức thì | như trên | đủ |
| `owner_tags` | `contact_state`, hội thoại | tức thì | `cake:contacts-xem` | đủ |
| `next_task` | L3 | tức thì | quyền của L3 | đủ |
| `timeline` | `bizcity_read.touches_by_contact` theo cả họ khách | tức thì, con trỏ `(at, touch_id)` | nội dung tin theo phạm vi hội thoại | đủ |
| `orders` | đơn bán của CRM, kèm trạng thái Kế toán báo về | tức thì | `cake:don-xem` | đủ; trạng thái sổ là "chưa nối" |
| `purchases` | đơn ở nguồn khác: Kiot, `GET /api/v1/kiot/khach/:code/tra-cuu` | đệm ngắn | quyền người xem **và** quyền khoá máy | `not_connected` |
| `debt` | Kế toán, số dư theo đối tượng | đệm 5 phút như nay | quyền xem công nợ | `not_connected` |

- **Dựng lại được:** khối tại chỗ là hàm của sổ, danh tính, thuộc tính. Khối từ xa không lưu vào CSDL Cake; mất đệm thì đọc lại.
- `not_connected` khác `not_linked`. Cái đầu là chưa nối app, cái sau là đã nối nhưng khách chưa có mã. Không khối nào hiện số `0` thay cho "chưa biết".
- **Sửa kèm:** con trỏ của `cake.contact.timeline` đang bị bỏ qua và `docRef` luôn `null` (`api/care/inbox.ts:151-165`), dù `dims.doc_ref` có giá trị.
- **Kiot cần thêm:** `kiot.customer.lookup` đang đòi quyền lập đơn `kiot:ban-hang-lap` (`apps/api/src/actions/khach-tra-cuu.ts:20`). Khoá máy chỉ đọc cần một quyền hẹp hơn, đề xuất `kiot:khach-xem`.

**Hiệu năng.** `computeState` đọc lại toàn bộ sổ của khách sau mỗi tin (`state.ts:42-45`), nên khách càng thân càng chậm. Trước khi sửa phải đo: 1.000, 10.000, 100.000 dòng cho một khách. Hướng sửa là cộng dồn cho tin mới nhất và chỉ tính lại khi có dòng đảo, tin đến muộn, ghép hoặc tách. SC-CAKE-5 vẫn là trọng tài. Ngoài ra "chưa trả lời" phải tính theo từng hội thoại rồi gộp, để trả lời ở Facebook không xoá dấu chờ ở Zalo.

### 6.11 Dữ liệu cá nhân

`touch_events.payload` lưu cả nội dung tin và số điện thoại. Trigger cấm xoá, nên hôm nay không có cách làm theo yêu cầu xoá của khách. Đề xuất: payload trong sổ sự việc chỉ giữ mã, thời điểm và dấu băm nội dung; chữ và tệp chỉ nằm ở `messages`, nơi xoá được. Phiên bản cũ của tin chuyển sang cùng chỗ. Dữ liệu đã có cần một lần dọn qua lối riêng, có ghi bằng chứng. Đây là thay đổi kernel mức cao nhất, nên cần chủ duyệt (Q020-L0-3). Tin bị thu hồi thì theo cùng đường: chữ còn ẩn ở `messages` tới hạn chủ chọn rồi xoá thật, khớp đề xuất Q020-L2-4 của L2.

### 6.12 Tự kiểm và đối soát

| Mã *(đề xuất)* | Kiểm gì | Loại |
|---|---|---|
| SC-CAKE-9 | Chỉ `packages/care-kernel` và `PgCareRepo` ghi `touch_*`, `contacts`, `contact_identities`, `contact_facts` | quét mã, chặn |
| SC-CAKE-10 | Ngoài kernel chỉ import `@open-cake/care-kernel` ở cổng công khai | quét mã, chặn |
| SC-CAKE-11 | Trigger của trục có và đang bật trên CSDL đang chạy | chẩn đoán |
| SC-CAKE-12 | Chuỗi ghép không vòng; khách đã ghép không giữ danh tính hiệu lực | chẩn đoán |
| SC-CAKE-13 | Số điện thoại trong danh tính đúng dạng của trụ; một mã đối tượng không thuộc hai khách | chẩn đoán |
| SC-CAKE-14 | Mỗi thuộc tính đang hiệu lực khớp ảnh chụp `entity_meta` | chẩn đoán |
| SC-CAKE-15 | `source` và `dims.by` đúng ngữ pháp §6.8; `auto:` không có dòng ghép, tách | chẩn đoán |
| SC-CAKE-16 | Lần ghép khai số, email hoặc MST phải kèm sự việc `identity.conflict` của đúng cặp khách đó | chẩn đoán |
| RC-SPINE-partner | Mã đang liên kết còn sống ở Kế toán (so với digest `partners`) | đối soát, S1, S2 |
| RC-CAKE-khach | Đối tượng trên chứng từ đã ghi khớp mã CRM đã gửi hoặc lựa chọn của kế toán viên | đối soát, S1, S2 |

Mỗi phép kèm cách sửa và người xử lý, theo khuôn `remedy` của Kế toán. SC-CAKE-5 hiện chỉ kiểm 5.000 khách đầu; cần quay vòng để lần sau kiểm tiếp phần còn lại.

**Golden của lane:**

| Golden | Đã có | Phải thêm |
|---|---|---|
| G02 hai tài khoản Zalo, một người | `scenarios.ts:65`, `:80` | Ca hai `channel_accounts` cùng đơn vị; ca cùng mã ngoài ở hai đơn vị; ca lưu cùng số ⇒ báo trùng |
| G05 thiếu quyền, sai đơn vị | `scope.http.test.ts`, một phần | Ghép, tách, lưu thuộc tính, tra cứu, liên kết: mỗi lệnh một ca từ chối và đếm số dòng trước sau bằng nhau |
| G12 bản cũ đến sau bản mới | `scenarios.ts:86` | Bản cũ để lại một dòng ở sổ nhận; sự kiện cũ của Kế toán không lùi trạng thái đơn; ghép rồi mới nhận sự kiện của khách cũ |

## 7. Độc lập và kết nối

Bảng mức trong handoff (S1 = Kiot, S3 = CRM → Kiot → Kế toán) đã được thay theo quyết định của chủ ngày 01/01/2027.

| Mức | Trục có gì | Tắt kết nối thì còn gì |
|---|---|---|
| **S0** CRM một mình | Đủ danh tính, sổ, thuộc tính, ghép và tách, 360, đơn đủ vòng đời. Khối khách trên đơn đã đúng khuôn `partner` | — |
| **S1** CRM → Kế toán (đường chính) | Khối khách đi cùng chứng từ; đối tượng, công nợ, trạng thái ghi sổ đọc về | Đơn vẫn lập, chờ trong hàng đợi. Số dư cũ hiện kèm giờ đọc, sau đó thành "không nối" |
| **S2** CRM và Kiot song song vào Kế toán | Mỗi đơn đúng một nguồn. Cùng số điện thoại ⇒ cùng đối tượng. 360 có thêm khối mua ở Kiot | Kiot tắt: khối đó báo "không nối", công nợ vẫn đủ vì lấy từ Kế toán |
| *Tuỳ chọn, sau:* CRM chuyển đơn cho Kiot | Kiot là nguồn; CRM giữ tham chiếu | Đơn đã chuyển vẫn đọc được ảnh chụp |

**Nối sau thì dữ liệu cũ ra sao:** không đổi `contact_id` nào. Bước nối là một danh sách đề xuất: khách có số đã xác nhận trùng `partner.code` ⇒ đề xuất liên kết, người duyệt theo lô. Khách chưa có số chờ tới lần ra đơn. Không khớp theo tên. Đơn S0 đã hoàn tất không tự gửi lùi vào sổ; L4 định mốc ngày bắt đầu.

Ở S0, Cake **không** bật module `partner` của lõi. Hai danh sách khách trên cùng một màn sẽ làm nhân viên nhập hai lần. Trường của `contact_facts` đã cùng khuôn `cc_partners`, nên bật sau không phải sửa dữ liệu.

**Gỡ Open POS ảnh hưởng gì tới trục:** cửa ghi phụ biến mất. Dòng sổ `document` mà cửa hàng cũ đã ghi ở lại nguyên vẹn, vì sổ chỉ thêm. `contact_links` của app cũ được đóng khi chuyển sang `entityLinks`, không xoá.

## 8. Danh sách việc

Thứ tự là thứ tự làm. Việc đụng kernel ghi mức K theo RULE-KERNEL trong PR.

| Mã | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi | Golden |
|---|---|---|---|---|---|---|
| S020-005 | **Ghép theo bằng chứng thật:** máy chủ chỉ nhận số, email khi có sự việc `identity.conflict` của cặp khách (trước S020-006 chưa có sự việc này, nên mọi lần ghép tay là `human`); người xác nhận lấy từ phiên; giữ `proof` gốc của danh tính; báo cáo lần ghép cũ đáng ngờ | cake | `care-kernel/src/merge.ts`, `contracts/src/cake/{channel,actions}.ts`, `api/care/commands.ts`, `Contact360.tsx` | — | Khai "số điện thoại" cho hai khách không có sự việc trùng số ⇒ `CAKE_MERGE_PROOF_UNVERIFIED`, 0 dòng đổi; gửi `userId` người khác ⇒ bị bỏ qua, sổ ghi đúng người đăng nhập; `proof` cũ còn nguyên | G02, G05 |
| S020-002 | Khoá theo `doc_key` và theo khách | cake | `care-kernel/src/types.ts`, `api/care/pg-care-repo.ts` | — | 20 lần gửi song song cùng tin ⇒ 1 dòng, 19 `unchanged`; 20 tin khác nhau ⇒ trạng thái khớp dựng lại; ca này phải đỏ trước khi thêm khoá | G02 |
| S020-001 | `recordRefTouch`; ngữ pháp nguồn §6.8, hết `user:user:`; kiểm nguồn được ghi loại nào | cake | `care-kernel/src/{commands,merge,send,types}.ts` | — | Kịch bản chung chạy trên hai repo; người, quy trình, khoá máy ghi ra ba nguồn khác nhau; `auto:` ghép khách ⇒ từ chối | G11, G12 |
| S020-003 | Trigger cho `contacts`, `touch_events`, `contact_identities`; tách không xoá dòng | cake | migration mới, `merge.ts` | S020-104 (L1) | Phá thử từng bảng bị chặn; ghép rồi tách không mất dòng danh tính nào | G05, G21 |
| S020-025 | Chuỗi ghép nhiều chặng, thứ tự tách, khách của tin nhóm, gợi ý có lý do | cake | `merge.ts`, `state.ts`, `api/care/{pg-care-repo,inbox}.ts` | 002, 003, 005 | Ghép và tách ba khách theo mọi thứ tự: C thấy đủ lịch sử A, không mất dòng, dựng lại khớp | G02, G05 |
| S020-004 | `normalizeIdentity` cho số, email, MST theo dạng của trụ; dùng ở mọi cửa; nhánh `tax_code` | cake | `contracts/src/cake/channel.ts`, `identity.ts`, `orders/service.ts` | Q020-L0-6 | Vector chung với `normalizePhone` của Kiot; `+84 909…` và `0909…` ra một khách | G02, G13 |
| S020-006 | `contact_facts`, `recordFacts`, `confirmIdentity`, hai action; nền cho S020-309, 320, 321, 323 của L3 | cake | migration, `care-kernel/src/facts.ts`, `api/care/commands.ts` | 004 | Lưu, sửa, đọc lại lịch sử qua API; `dims` không có giá trị; số người nhận hộ không thành danh tính; hoàn tác được | G01, G05 |
| S020-021 | ADR và hợp đồng khung khách §6.9; sửa câu "CRM không gửi đơn bán" (chung với L4) | ketoan | `docs/adr`, `BIZCITY-RETAIL-SOURCE-v1.md` §7, `06-NGUON-BAN-HANG.md` §3.2 | Q020-L0-7 | Chủ duyệt; khuôn máy kiểm nhận mẫu của cả CRM và Kiot | — |
| S020-022 | `decidePartner` + phát hiện `IN-MD-006…009`, chung cho tiền kiểm và cửa nạp; chứng từ chỉ điền chỗ trống | ketoan | `packages/kernel/src/modules/documents`, `intake/preflight.ts`, `partner.repository.ts` | 021 | Tám ca của bảng §6.9b; bộ chứng từ `pos:`, `kiot.sale:` cũ ra đúng đối tượng như trước | G05, G13 |
| S020-023 | Giữ `KH-HOLD`, màn chọn khách, nhớ lựa chọn, chặn đóng ngày, báo về nguồn | ketoan | `store-day/gate.ts`, màn chứng từ chờ | 022; Store Day nhiều nguồn (L4) | Đơn ghi nợ mơ hồ không vào sổ; chọn xong thì ghi; đơn thứ hai cùng mã tự qua | G09, G15 |
| S020-024 | Hai nguồn gửi cùng `extra.customer` | cake, kiot | bộ dựng chứng từ của L4; `kiot/apps/api/src/ke-toan/chung-tu.ts` | 004, 021 | Cùng một số mua ở hai nguồn ⇒ một đối tượng; bộ vector chung | G08, G13 |
| S005-6 | Tên và trường sự kiện §6.7, đổi đủ 29 chỗ khai (đường phát là S020-110 của L1) | cake | `contracts/src/**`, `base/event.ts`, `api/care/*` | 001, S020-110 | Test đọc danh sách action: không tên nào còn `bizcity.` hoặc `_`. Huỷ giao dịch ⇒ 0 sự kiện; gửi lặp ⇒ 1; `data` không có số điện thoại | G11, G17 |
| S020-008 | Chuyển `contact_links` sang `entityLinks` | cake | `api/orders/partner.ts`, migration dữ liệu | Q020-L0-4 | Dữ liệu cũ sang đủ; một khách hai mã; một mã hai khách bị chặn | G08, G13 |
| S020-009 | Handler `lookup`, `resolve`, `link` | cake | `api/care/contact-api.ts` *(mới)* | 004, 008 | Test hợp đồng BIZCITY-CONTACT; chỉ khớp `proven`; khoá máy chỉ ghi liên kết của mình | G05, G08 |
| S020-011 | Hợp đồng đọc 360, view `bizcity_read`, chuyển hướng khách đã ghép, con trỏ, `docRef`, che trường | cake | `api/care/overview.ts` *(mới)*, `inbox.ts` | 005, 006 | Mỗi trạng thái khối một test; vai thiếu quyền nhận `masked` | G01, G05 |
| S020-013 | Khối công nợ theo khuôn mới, nhiều mã đối tượng (bổ sung S010-3) | cake | `api/orders/partner.ts` | 008, 011 | Hai mã ⇒ hai số dư, không cộng ngầm; Kế toán sập ⇒ `stale` có giờ | G09 |
| S020-014 | SC-CAKE-9…16, lệnh dựng lại, cách sửa, phiên bản kernel | cake | `selfcheck.mjs`, `diagnose.ts` | 001–006 | Làm hỏng từng thứ ⇒ đúng phép báo; dựng lại xong ⇒ xanh | G12, G19 |
| S020-016 | Đo và cộng dồn trạng thái; "chưa trả lời" theo hội thoại; mốc hiệu năng | cake | `state.ts`, tệp đo | 002, 014 | Có số trước và sau ở ba cỡ; SC-CAKE-5 xanh | — |
| S020-018 | ADR "chủ trục khách khi nối nhiều app" | open-backend | `docs/adr` | Q020-L0-5 | Chủ duyệt; ma trận DINH-DANH-CHU-DU-LIEU cập nhật | — |
| S020-010 | Trục `contact`: feed, digest, nhận thay đổi từ trụ qua sổ nhận | cake | `api/sync.ts` *(mới)*, migration trigger | 018, lõi 0.9.18 | Hai bản cài thử: ghép ở Cake thấy ở feed; bản cũ bị bỏ, lệch epoch bị cách ly | G12, G14 |
| S020-012 | Khối mua hàng: quyền đọc hẹp ở Kiot, đầu đọc ở Cake | kiot, cake | `khach-tra-cuu.ts`; `overview.ts` | 008, 011 | Kiot thật trên máy thử: đúng số đơn; Kiot tắt ⇒ `error`, trang vẫn mở | G08 |
| S020-020 | Kiot phát `kiot.customer.changed` (chỉ mã băm và phiên bản) | kiot | `actions/khach-sua.ts` | S005-6 làm mẫu | Sửa khách ⇒ một sự kiện, không có dữ liệu cá nhân | G11 |
| S020-017 | Theo đối tượng đã gộp ở Kế toán | ketoan (S029-20), cake | feed `partners`; `entityLinks` | S029-20 | Gộp đối tượng ⇒ Cake đổi liên kết, không đổi `contact_id` | G15 |
| S020-015 | Tách nội dung khỏi sổ sự việc, che dữ liệu cá nhân, dọn dữ liệu cũ | cake, open-backend (`redactActivity`) | migration, `submit-touch.ts` | Q020-L0-3 | Thu hồi hoặc xoá ⇒ quét toàn CSDL không còn chuỗi gốc; sổ và trạng thái không đổi | G06, G19 |
| S020-019 | Chuỗi vàng SC-SPINE-6 bản mới: khách → mã đối tượng → đơn CRM → chứng từ ở Kế toán → đóng ngày → bút toán → công nợ ở 360; chạy kèm một đơn Kiot của cùng khách | platform, cake, kiot, ketoan | test liên app | 009, 013, 023, 024 và L4 | Chạy trên app thật ở máy thử, xuất bằng chứng một dòng liền; hai đơn, một đối tượng | G10 |

## 9. Rủi ro và câu hỏi

**Rủi ro**

1. S020-003 và S020-015 siết CSDL trên bảng đang có dữ liệu. Phải chạy thử trên bản sao và có tệp lùi.
2. Chuẩn hoá số có thể làm hai danh tính đang khác nhau trùng nhau. Bước chuyển phải lập danh sách báo người, không tự ghép.
3. Tới khi Kế toán gộp được đối tượng, một khách có hai mã sẽ là chuyện thường. Màn phải nói thẳng điều đó.
4. Chưa có hệ thật nào nối Cake với Kế toán. Mức 60 ở F03-26 dựa trên Kế toán giả trong test.
5. Khung khách làm chứng từ dừng lại nhiều hơn hiện nay. Nên bật ở chế độ chỉ báo trước, đếm số đơn sẽ bị giữ trên dữ liệu thật, rồi mới chặn.
6. Nhiều lane sửa `care-kernel` cùng lúc (S020-202, 209, 215, 217, 228, 237 của L2; 321, 323 của L3; 110 của L1). Thứ tự: 005 → 002 cùng 228 → 001 → 003 → 025 → 006, rồi tới việc của các lane. S020-228 đổi khoá chống trùng, nên phải đi cùng việc khoá.

**Câu hỏi cho chủ**

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q020-L0-1 | Nhân viên bấm "Đây là số của khách" có đủ để coi số đã xác minh và làm mã đối tượng không? | Có, ghi bằng chứng `human` và tên người bấm. Nếu không, khách của Cake sẽ thành `CAKE-…` còn ở quầy là số điện thoại |
| Q020-L0-2 | *Đã chốt theo luật lõi, không cần hỏi:* sự kiện là `cake.*` | Trả lời luôn Q020-L5-2 |
| Q020-L0-3 | Tách nội dung tin khỏi sổ sự việc để xoá được khi khách yêu cầu? | Có. Sổ giữ dấu băm, chữ nằm ở `messages` |
| Q020-L0-4 | Thay `contact_links` bằng `entityLinks` của lõi? | Có, chuyển một lần khi dữ liệu còn ít |
| Q020-L0-5 | Khi nối đủ ba app, ai làm chủ `contact_id`? | Cake, như canon; ghi thành ADR ở lõi. Tiền và tên pháp lý theo chủ trục `partner` |
| Q020-L0-6 | Số nước ngoài, và MST 12–13 số mà lõi từ chối còn Kiot nhận? | Số nước ngoài lưu được nhưng không làm mã đối tượng. Mở rộng MST ở lõi theo Kiot, đề xuất tại open-backend |
| Q020-L0-7 | Đơn có khách mơ hồ: giữ và chặn đóng ngày, hay cho ghi rồi sửa sau? | Giữ. Ghi sai công nợ rồi đảo tốn hơn chọn một lần, và lựa chọn được nhớ. Chạy chế độ chỉ báo trước |
| Q020-L0-8 | Chứng từ có được sửa tên, địa chỉ, số của đối tượng đang có không? | Không, chỉ điền chỗ trống. Áp cho cả Kiot, POS và CRM |

**Chưa kiểm chứng:** không chạy test và không thử hai yêu cầu song song, nên lỗi khoá và lỗi chuỗi ghép là suy từ mã. Chưa biết ở dữ liệu thật có bao nhiêu đối tượng Kế toán trùng số, nên chưa biết bước 6 và 7 của §6.9b sẽ giữ bao nhiêu đơn. Mã `CAKE-<contact_id>` dài 31 ký tự, lọt khuôn 40 của lõi, nhưng chưa thử nộp thật. Mã `IN-MD-006…009` và `KH-HOLD` chọn theo số còn trống; Nhóm Lõi kế toán chốt. Quyền đọc số dư của Kế toán theo khoá máy chưa đo trên hệ thật.
