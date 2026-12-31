# PHASE-020 · Lane 4 — Đơn bán của Open CRM, nộp thẳng Open-Kế toán qua phễu Store Day
<!-- [2027-01-01 01:28 AM  Johnny Chu - Chu Hoàng Anh] PHASE-020 — lane 4: đơn bán độc lập của CRM, đường nộp Kế toán, phễu nhiều nguồn, gỡ đường Open POS -->

> **Trụ handoff:** C05 · **Mã chức năng:** `F05-nn` · **Việc mới:** `S020-401…449` · **Câu hỏi:** `Q020-L4-n`
> **Nối tiếp:** [PHASE-010](../PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) · [PHASE-017](../PHASE-017-DANH-MUC-DOC-LAP-SAN-ANH-XA/README.md) · [ADR-0004](../../adr/ADR-0004-doc-lap-truoc-san-anh-xa.md) · [20-DATA-SPINE](../../architecture/20-DATA-SPINE.md) · [Lane 0](05-LANE-0-TRUC-CONTACT-360.md) · [Lane 1](10-LANE-1-LOI-VA-TIN-CAY.md) · [Lane 2](20-LANE-2-KENH.md) · [Lane 3](30-LANE-3-CHAM-SOC-KHACH.md) · [Lane 5](50-LANE-5-TU-DONG-VAN-HANH.md)
> **Mốc mã đã đọc:** open-cake `a073c73` · Open Backend `v0.9.18` · open-kiot `5c8640e` · open-ketoan `50703aa` · bizcity-platform `50b4232`. Lane này chỉ đọc mã, không chạy test.

**Quyết định của chủ (2027-01-01), đứng trên handoff:** đơn của Open CRM là đơn bán thật, song song với Open Kiot, nối thẳng sang Open-Kế toán. Kế toán nhận qua phễu Store Day trước khi ghi sổ. Đường Open POS cũ bị gỡ hẳn. Ba trụ trung tâm vẫn là Open Backend, Open Kiot, Open-Kế toán; Open CRM / Cake là ứng dụng đứng trên ba trụ.

**Chế độ dùng trong tài liệu này** (thay S0–S3 của handoff, nơi S1 là "CRM + Kiot" và S3 là "CRM → Kiot → Kế toán"):

| Chế độ | Gồm | Nghĩa |
|---|---|---|
| **S0** | CRM một mình | đơn đi hết vòng đời, không cần app nào khác |
| **S1** | CRM → Kế toán | đường chính |
| **S2** | CRM + Kiot + Kế toán | hai nguồn đơn song song, mỗi đơn đúng một nguồn |
| Tuỳ chọn | CRM chuyển đơn cho Kiot thực hiện | Kiot thành nguồn của đơn đó; ưu tiên thấp |

Tên bảng, cột, action, mã lỗi chưa có trong mã được ghi "(đề xuất)".

## 1. Kết luận của lane

1. **Cake chưa có đơn bán.** Mã hiện tại chỉ có "yêu cầu" gửi sang Open POS và chờ nơi khác xác nhận. Phải làm mới loại `cake.order`, có giao hàng, phiếu thu, phiếu trả.
2. **Kế toán nhận được chứng từ này ngay về khuôn, nhưng chưa đưa nó qua phễu.** Phạm vi Store Day chỉ khai `pos:` và mới được đăng ký trong test.
3. **Điểm dễ bỏ sót nhất:** cổng Store Day cho *đơn chưa thu đủ* và *phiếu thu* ghi sổ ngay (`gate.ts`, `postsNowByPolicy`). Đơn CRM phần lớn là COD, nên nếu chỉ thêm tiền tố `cake.order:` thì gần như mọi đơn vẫn **đi vòng qua phễu**. Phải có luật giữ riêng theo nguồn (§4.6).
4. **Đơn CRM không có quầy và ca.** Đơn vị đối chiếu ngày là *kênh bán* cho đơn và *kênh × hình thức* cho tiền (§4.7), thống nhất với lane 5.
5. **Doanh thu tính ngày bàn giao hàng**, tiền tính ngày thu. Đây cũng là mốc chủ đã chốt ở Q-ORD-3.
6. **Gỡ Open POS trước**, vì đường đó không tìm thấy đầu nhận trong các repo đã đọc. Gỡ xong thì Cake ở đúng trạng thái S0.
7. **Việc đầu tiên vẫn là sửa một lỗi màn:** chuyển hội thoại không xoá giỏ, nháp và chữ đang gõ, nên đơn có thể gắn sai khách (§2.4, L1).
8. **Chưa được bật gửi thật** cho tới khi có ADR mới ở Cake, hợp đồng ở Kế toán được sửa và phễu nhận nhiều nguồn.

## 2. Hiện trạng đo được

### 2.1 Ba trụ đã có gì

**Open-Kế toán** — cửa nạp và phễu:

| Có | Dẫn chứng |
|---|---|
| Cửa nạp nhận `sale`, `sale_return`, `customer_payment` từ app ngoài; không nhận tài khoản Nợ / Có | [`bizcity_ledger_intake@1`](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/contracts/BIZCITY-LEDGER-INTAKE-v1.md) §2–§4 |
| Chống trùng theo `docKey` + `version`; bản mới thay bản cũ trên sổ; bản cũ hơn trả 409 | cùng tệp, §6–§7 |
| Một lần thu mang `collectionId` thì chỉ ghi tiền một lần, dù tới từ phiếu bán hay phiếu thu | cùng tệp, §4.2 |
| Phiếu thu trỏ tới đơn chưa ghi sổ thì để đó, đơn ghi sổ xong tự ghép | `packages/kernel/src/modules/debts/debt.service.ts` (`settleByInvoiceKeys`, `settleLinkedTo`) |
| Tự tạo / cập nhật đối tượng theo `partner.code` | cửa nạp §3 |
| Kho mặc định của chi nhánh khi dòng không nêu kho | `packages/kernel/src/modules/posting/account-resolver.ts:71` |
| Danh mục 14 kênh bán, đọc được từ ngoài bằng quyền `catalog:read` | `modules/pos/api/actions/channel-list.ts`, `GET /api/v1/m/pos/channels` |

| Chưa có cho CRM | Dẫn chứng |
|---|---|
| Phạm vi Store Day chỉ trả `pos:`; `registerStoreDayScope`, `registerStoreDaySource` chỉ gọi trong test | `apps/api/src/phan-he/ke-toan/dong-ngay/pham-vi.ts:22` |
| Lõi sổ giữ **một** hàm phạm vi, **một** nguồn; đăng ký sau đè trước | `store-day/gate.ts:29`, `dong-ngay/nguon.ts:9` |
| Cổng lọc theo tiền tố và chi nhánh, chưa theo loại chứng từ | `store-day/gate.ts` (`inScope`) |
| Ô kiểm nguồn khai cứng `quầy × ca × hình thức` | `dong-ngay/store-day.ts` (`SourceSlot`) |
| Đường `retail/facts`, bộ lọc **Nguồn**: chỉ có trong bản nháp | [`bizcity_retail_source@1`](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/contracts/BIZCITY-RETAIL-SOURCE-v1.md) §5–§6 |
| Hợp đồng nháp **cấm** CRM gửi `sale` | cùng tệp §7; `docs/framework/06-NGUON-BAN-HANG.md` §3.2 |

Kiot cũng chưa vào Store Day: nó gửi thẳng cửa nạp bằng khoá API thường. Vì vậy phải mở phễu một lần cho nhiều nguồn, không làm riêng cho CRM.

**Open Kiot** — mẫu mã để theo, ở `apps/api/src/ke-toan/`: ánh xạ đơn (`chung-tu.ts`), phiếu thu (`thu-tien.ts`), tiền ship thu hộ (`tien-ship.ts`), kiểm trước khi gửi (`kiem-truoc.ts`), bản kế tiếp (`ban-ke-tiep.ts`), huỷ (`huy.ts`), đối soát ngày (`doi-soat.ts`). Mới chạy với Kế toán **giả lập**. Khối `extra.retail` đã có (`ngu-canh.ts`), nhưng `origin` đang khai cứng là `null`.

**Open Backend 0.9.18** — `ingestDocumentSchema`, đầu phiếu phản chiếu, ảnh chụp phiên bản, liên kết chứng từ, `secretsFor`, `egressFetch`, `emitEvent`. Chưa có: máy nộp chứng từ (lane 1 lập gói `ledger-delivery`, S020-119…121) và hàm tách thuế từ giá gồm thuế (`priceLine` đang nằm ở gói riêng tư `@open-kiot/retail-kernel`, `money.ts:52`). Khoá app của lõi còn đòi `docKey` dạng `<app>:…` (`ownDocument`, `packages/platform/src/core/actions.ts:351`), nên `cake.order:…` phải dùng khoá thường như Kiot cho tới khi lõi nhận `<app>.<loại>:…`; chủ đã chốt sửa điểm này ngày 31/12.

### 2.2 Phần đơn của Cake hôm nay

| Phần | Mã | Bằng chứng (`apps/api/test/`) | Sau quyết định mới |
|---|---|---|---|
| Lưu nháp, máy chủ lấy giá công ty | `orders/service.ts:54`, `:199` | `orders.http.test.ts:110` | giữ cách làm, chuyển sang đơn bán |
| Gửi, gửi lại, đối chiếu với Open POS | `service.ts:113`, `:142`, `:157` | cùng tệp `:110`, `:137`, `:178` — **cửa hàng giả** | gỡ |
| Nhận trạng thái từ Open POS | `orders/pos-events.ts:28` | cùng tệp `:148` — sự kiện test tự ký | gỡ |
| Đọc tồn, công nợ | `orders/link.ts:24`, `partner.ts:45` | cùng tệp `:100`, `:203` — **Kế toán giả** | giữ, sửa đường và khoá |
| Đầu phiếu phản chiếu | `orders/document.ts:21` | cùng tệp `:165`–`174` | giữ cách làm |
| Danh mục, giá | `apps/api/src/catalog.ts` | `catalog.http.test.ts:32`, `:49`, `:58`, `:68` | giữ |

Trong `apps/api/src` chưa có báo giá, phiếu thu, phiếu trả hay bước giao do CRM bấm. `payment` chỉ là hình thức **dự định** (`cod` / `bank_transfer`, `db/migrations/0105_order_requests.sql:19`).

**Đầu nhận của đường cũ.** Cake gửi tới `/wp-json/open-pos/v1/order-requests` (`orders/clients.ts:41`). Không tìm thấy nơi nhận hay nơi phát `pos.order.*` trong open-kiot, open-ketoan và bản tham chiếu open-pos / open-pos-backend cục bộ. Bản cục bộ có thể cũ, nên không kết luận là "không tồn tại".

### 2.3 Quyết định cũ sinh ra guard

`CAKE_KETOAN_REQUIRED` đến từ **Q-ORD-6** (2026-11-25), ghi ở [PHASE-001 nền tảng](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/phases/PHASE-001-LUONG-DON-CRM-POS-KE-TOAN/README.md) và [BIZCITY-ORDER-FLOW-v1 §8](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/BIZCITY-ORDER-FLOW-v1.md). Q-ORD-1, -5, -6, -7, -8 dựa trên việc POS nhận đơn, nên hết hiệu lực với Cake. **Q-ORD-3** (ghi nhận lúc bàn giao vận chuyển), **Q-ORD-4** (nhập tay hãng và mã vận đơn) và luật giao nhiều lần (R-STD-ORD-16) vẫn dùng.

### 2.4 Lỗi còn phải sửa

Suy ra từ đọc mã, chưa tái hiện trên máy. Viết test đỏ trước khi sửa.

| # | Lỗi | Dẫn chứng | Hậu quả |
|---|---|---|---|
| **L1** | `InboxChat` không có `key`; `cart`, `text`, `draft`, `ship` là `useState`, không nơi nào đặt lại khi đổi khách | `apps/web/src/screens/Inbox.tsx:101`; `InboxChat.tsx:78`, `:82`, `:145`; `orders/OrderSheet.tsx:22`–`26` | chữ gõ cho khách A gửi được cho khách B; nháp của A bị ghi `contactId` của B vì máy chủ chấp nhận đổi khách (`service.ts:208`, `:211`) |
| **L2** | Danh sách đơn lọc đúng một `contact_id`, không gồm khách đã ghép vào | `service.ts:195`; dòng thời gian thì có gộp, `care/inbox.ts:153` | ghép khách xong, đơn cũ biến mất khỏi Contact 360 |
| L3 | Ghi đơn không khoá dòng, không kiểm bản đang sửa | `service.ts:20` | hai người cùng sửa thì đè nhau |
| L4 | Khoá Kế toán là một biến môi trường cho cả máy chủ | `clients.ts:56`, `:71`, `:83` | mọi đơn vị dùng chung khoá; không được dùng để nộp chứng từ |
| L5 | Action khai `emits` nhưng `apps/api/src` không gọi `emitEvent` | `contracts/src/cake/orders.ts` | lane 5 không có sự kiện để chạy quy trình |

Bốn lỗi khác tôi tìm được (gọi mạng trong giao dịch, cùng khoá khác thân, sự kiện cũ ghi đè tổng, không huỷ được khi cửa hàng tắt) nằm trọn trong đường Open POS. Chúng mất theo khi gỡ, không cần sửa riêng.

## 3. Ma trận chức năng

`P/` = `@bizcity/platform/core/`. Mức 60 nghĩa là API và CSDL thật, đầu bên kia vẫn giả. Phần đã có mà thuộc đường Open POS không được tính mức. Giao diện do lane 3 làm (S020-326…329); lane này giữ dữ liệu và luật.

| Mã | Chức năng (hành vi) | Hiện có ở Cake | Lõi 0.9.18 dùng được | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S2 / Hub) thêm gì | Việc | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| | **Lập và chốt đơn** | | | | | | | |
| F05-01 | Tìm hàng theo mã, tên ngay trong hội thoại | `cake.catalog-item.list` | `@bizcity/catalog` | ADAPT | danh mục Cake | danh mục Kế toán khi đổi nguồn | S017-7 (xong) | 60 · `catalog.http.test.ts:58` |
| F05-02 | Chèn câu báo giá vào ô soạn | `composer-panels.tsx` | — | KEEP | giá công ty | không đổi | S017-7 (xong) | 40 · phần giá: `catalog.http.test.ts:58`; phần màn chưa có test |
| F05-03 | Giỏ và nháp bám đúng hội thoại, còn sau F5 | `useState` (L1) | — | ADAPT | có | không đổi | S020-427, -416 | 0 |
| F05-04 | Điền sẵn người nhận, số máy, địa chỉ từ đơn trước | không, luôn trống (`OrderSheet.tsx:23`) | — | BUILD | có | không đổi | S020-416 | 0 |
| F05-05 | Lưu đơn nháp, máy chủ tính giá | `cake.order-request.save` | `P/document-spine` `mirror` | ADAPT | có | không đổi | S020-413 | 40 · `orders.http.test.ts:110` (trên yêu cầu, chưa là đơn bán) |
| F05-06 | Dòng hàng đủ khuôn Kế toán: khoá dòng, ĐVT, tỉ lệ, thuế | giá, ĐVT; thiếu khoá dòng, tỉ lệ, thuế (`service.ts:67`) | `ingestDocumentSchema`, `roundMoney` · `@bizcity/contracts` | ADAPT | có | nộp được, không sửa lại | S020-412 | 20 |
| F05-07 | Tách thuế từ giá gồm thuế | không | thiếu ở lõi; có ở nhân bán lẻ Kiot | PROPOSE_CORE | có | cùng phép với Kiot | S020-412 | 0 |
| F05-08 | Khách chốt, đóng băng nội dung | không | `P/document-spine` `saveVersion` | BUILD | có | không đổi | S020-410, -413 | 0 |
| F05-09 | Chụp mã kênh bán lúc chốt | không | — | BUILD | 14 mã sẵn | vào `extra.retail.channel` | S020-238, -413 | 0 |
| F05-10 | Lập đơn mới từ đơn cũ | không | — | BUILD | có, giá hiện hành | không đổi | S020-416 | 0 |
| | **Báo giá** | | | | | | | |
| F05-11 | Báo giá nhiều dòng, có hạn, gửi vào chat | không | `mirror`, `saveVersion` | BUILD | có | không cần Kế toán | S020-417 | 0 |
| F05-12 | Báo giá thành đơn, giữ giá đã báo | không | `documents.link` | BUILD | có | không đổi | S020-418 | 0 |
| | **Giao hàng, tiền, trả hàng** | | | | | | | |
| F05-13 | Bàn giao: hãng, mã vận đơn, ngày bán | trạng thái chỉ đổi khi Open POS báo | `P/workflow` | BUILD | nhập tay | nộp phiếu bán | S020-413 | 0 |
| F05-14 | Đã giao, giao hỏng | như trên | `P/workflow` | BUILD | bấm tay | giao hỏng ra phiếu trả | S020-413, -415 | 0 |
| F05-15 | Phiếu thu: tiền mặt, chuyển khoản, nhiều lần, thu trước | không | — | BUILD | có | nộp phiếu thu | S020-414 | 0 |
| F05-16 | COD: hãng giữ tiền tới khi đối soát | chỉ là hình thức dự định | — | BUILD | danh sách COD chưa về | phiếu thu ngày tiền về | S020-414 | 0 |
| F05-17 | Khách báo đã chuyển khoản, đính ảnh | không | `documents.attach` | BUILD | lời báo, chưa là tiền | không nộp | S020-414 | 0 |
| F05-18 | Trả một phần, trả hết, hoàn tiền | không | `documents.link` | BUILD | có | nộp phiếu trả | S020-415 | 0 |
| F05-19 | Huỷ trước và sau khi nộp | huỷ yêu cầu `service.ts:225` | `P/workflow` | ADAPT | có | §4.8 | S020-413, -443 | 40 · `orders.http.test.ts:233` (trên yêu cầu) |
| F05-20 | Phí giao hàng khách trả | không | — | BUILD | thành một khoản riêng | theo cách Kiot | S020-414, Q020-L4-6 | 0 |
| F05-21 | Tồn kho khi bán | `cake.stock.read` (`link.ts:24`) | `P/egress` | ADAPT | "Không theo dõi tồn", không chặn bán | đọc Kế toán, có giờ | S020-445 | 60 · `orders.http.test.ts:100` |
| | **Nộp Kế toán** | | | | | | | |
| F05-22 | Cổng quyết định có được nộp không | guard `service.ts:220` sẽ gỡ | — | BUILD | "Chưa nối Kế toán" | §4.5 | S020-440 | 0 |
| F05-23 | Đổi đơn, phiếu trả, phiếu thu sang chứng từ Kế toán | không | `ingestDocumentSchema` | BUILD | không áp dụng | ba loại | S020-441 | 0 |
| F05-24 | Hàng đợi, gửi, gửi lại, tra kết quả | không | gói `ledger-delivery` của lane 1 | PROPOSE_CORE | không áp dụng | dùng thẳng | S020-120, -443 | 0 |
| F05-25 | Sửa đơn sau khi nộp thành bản mới | không | như trên | BUILD | sửa tại chỗ, có phiên bản | bản `n+1` cùng mã | S020-443 | 0 |
| F05-26 | Khách trên đơn thành đối tượng Kế toán | `customerOf` `service.ts:44`; `partner.ts:45` | `P/master-data` `entityLinks` | ADAPT | mã và `basis` tính sẵn | `partner` + `extra.customer`; mơ hồ thì `KH-HOLD` | S020-444, -004, -024 | 60 · `orders.http.test.ts:203` |
| F05-27 | Hàng chưa có ở Kế toán: chặn đúng đơn đó | không | `entityLinks` | BUILD | đơn vẫn chạy | nêu dòng thiếu | S020-441 | 0 |
| F05-28 | Nối Kế toán sau nhiều tháng chạy một mình | không | — | BUILD | mã không đổi | mốc cắt chuyển, không gửi bù | S020-440, -442 | 0 |
| F05-29 | Khai báo, thử, tạm dừng kết nối | `cake.pos-link.*` sẽ gỡ | `P/secrets` `secretsFor` | BUILD | màn nói chưa nối | khoá theo từng đơn vị | S020-442, -329 | 0 |
| F05-30 | Đối soát từng đơn và từng ngày | không | gói `ledger-delivery` | PROPOSE_CORE | không áp dụng | theo `docKey` | S020-121, -518 | 0 |
| | **Phễu Store Day (ở Kế toán)** | | | | | | | |
| F05-31 | Nhiều nguồn cùng khai phạm vi | — | — | BLOCKED | không áp dụng | chờ open-ketoan | S020-433 | 0 |
| F05-32 | Giữ cả đơn COD và phiếu thu của CRM tới khi đóng ngày | — | — | BLOCKED | không áp dụng | chờ open-ketoan | S020-433 | 0 |
| F05-33 | Bảng kê ngày theo kênh × hình thức | — | — | BLOCKED | CRM khoá được bảng kê | chờ đường nhận | S020-435, -517 | 0 |
| F05-34 | Màn Store Day có bộ lọc Nguồn, thấy đơn thiếu | — | — | BLOCKED | không áp dụng | chờ open-ketoan | S020-436 | 0 |
| | **Khách, 360, an toàn** | | | | | | | |
| F05-35 | Đầu phiếu trên sổ chứng từ chung | `document.ts:21` cho yêu cầu | `P/document-spine` `mirror` | ADAPT | thêm bốn loại | không đổi | S020-411 | 40 · `orders.http.test.ts:165` |
| F05-36 | Dấu đơn trên trục `contact_id` | dấu `kind=document` chỉ từ Open POS (`pos-events.ts:64`) | — | ADAPT | mỗi mốc một dấu | không đổi | S020-413 | 20 |
| F05-37 | Đơn đi theo khách khi ghép, tách | không (L2) | — | ADAPT | có | mã đối tượng không đổi | S020-429 | 0 |
| F05-38 | Xem trọn vòng đời một đơn | bốn bước của Open POS (`ContactOrders.tsx`) | `documents.links` | BUILD | báo giá, đơn, giao, thu, trả | thêm dấu Kế toán | S020-419, -328 | 0 |
| F05-39 | Công nợ theo Kế toán | `partner.ts:45` | `P/secrets` | ADAPT | "Chưa kết nối" | khoá theo đơn vị | S010-3, S020-442 | 60 · `orders.http.test.ts:203` |
| F05-40 | Mỗi đơn đúng một nguồn ghi sổ | Cake chưa nộp gì | — | BUILD | không áp dụng | khoá nguồn trên đơn | S020-440, -447 | 0 |
| F05-41 | Quyền lập, giao, thu, trả, huỷ tách riêng | hai quyền (`orders.ts:69`, `:79`) | `P/actions` | ADAPT | có | không đổi | S020-413 | 20 |
| F05-42 | Trợ lý tra đơn, đề xuất nháp | MCP `read` / `propose` (`orders.ts:64`–`81`) | MCP của lõi | KEEP | có | thu, trả, huỷ không mở cho trợ lý | lane 5 | 20 |
| F05-43 | Sự kiện đơn cho quy trình chăm sóc | chỉ khai, không phát (L5) | `P/events` `emitEvent` | ADAPT | có | không đổi | S020-413 | 20 |
| | **Hoãn** | | | | | | | |
| F05-44 | Chuyển đơn cho Kiot thực hiện | không | — | DEFER | — | §4.10 | S020-448 | 0 |
| F05-45 | Tự khớp sao kê ngân hàng, tạo vận đơn với hãng, phần mềm bán hàng ngoài hệ | không | — | DEFER | — | Kiot đã có chỗ cắm `registerBankGateway`; khi làm thì là thư viện chung, không viết riêng ở Cake | — | 0 |
| F05-46 | Ra đơn trên WhatsApp, Instagram, Telegram | không | — | DEFER | — | dùng lại toàn bộ khi có kênh | — | 0 |

**Điểm:** 43 dòng không DEFER, tổng 500 điểm, trung bình **12 %**. Handoff ghi C05 40 %. Con số thấp hơn vì phần handoff tính điểm nhiều nhất (gửi, nhận, đối chiếu Open POS) bị gỡ, còn đơn bán thật chưa có mã.

## 4. Thiết kế

### 4.1 `cake.order` là loại mới, không nâng `cake.order_request` lên

| | Nâng `order_requests` thành đơn bán | **Loại mới `cake.order` (đề xuất)** |
|---|---|---|
| Đơn cũ | bản ghi cũ bỗng thành "đơn bán", lọt vào doanh số dù chưa từng bán | đơn cũ vẫn là yêu cầu, chỉ đọc |
| Trạng thái | phải nhồi thêm giao, thu, trả vào bộ trạng thái do Open POS áp | bộ trạng thái sạch |
| Mã chứng từ | `cake.order_request` có dấu gạch dưới, khuôn workflow của lõi không nhận (`packages/platform/src/core/workflow.ts:64`) | `cake.order:<ULID>`, khuôn `<app>.<loại>:<id>` như `kiot.sale:` |
| Giá phải trả | ít bảng mới | thêm bảng, màn hiện hai loại một thời gian |

**Một đối tượng, một tên.** Lane 0 đặt sự kiện đơn là `cake.order.<việc>` với `subject = cake.order:<id>` ([§6.7](05-LANE-0-TRUC-CONTACT-360.md)). Vì vậy tiền tố chứng từ cũng là `cake.order:`, không dùng thêm từ `sale`; Kiot cũng dùng một từ cho cả hai (`kiot.sale:`, `kiot.sale.confirmed`). Loại chứng từ **ở Kế toán** vẫn là `sale`.

**Bốn loại chứng từ, một mã dùng từ S0 tới sổ kế toán** (đều phản chiếu đầu phiếu lên lõi, như Kiot làm với `kiot.sale`):

| `doc_ref` ở Cake = `docKey` ở Kế toán | Khi nào có | Loại ở Kế toán | Ngày chứng từ |
|---|---|---|---|
| `cake.quote:<ULID>` | báo giá | không gửi | — |
| `cake.order:<ULID>` | lập nháp; nộp khi **bàn giao** | `sale` | ngày bàn giao |
| `cake.receipt:<ULID>` | mỗi lần tiền thật về | `customer_payment` | ngày thu |
| `cake.return:<ULID>` | nhận lại hàng | `sale_return` | ngày nhận lại hàng |

Đợt đầu một đơn giao một lần. Khi cần giao nhiều lần, lần thứ hai mang mã `cake.order:<ULID>:g2` (R-STD-ORD-16), cách Kiot đang dùng hậu tố `:s2`.

**Bảng (đề xuất), đều có `tenant_id`, RLS ENABLE + FORCE:** `sales_orders`, `sales_order_lines`, `sales_receipts`, `sales_returns`, `sales_return_lines`, `quotes`, `quote_lines`.

**Khuôn dòng** theo `kiot_sale_line` và `documentLineSchema`, để ngày nối không phải sửa:

| Trường (đề xuất) | Hôm nay | Luật |
|---|---|---|
| `line_key` | `line` = số thứ tự | máy chủ cấp, không đổi khi sửa số lượng hay đổi thứ tự; dòng xoá thì không dùng lại |
| `item_id`, `sku`, `name` | có | chụp lúc chốt |
| `unit`, `unit_qty`, `unit_ratio`, `qty_base` | `uom`, `qty` | số thập phân đi dạng chuỗi |
| `unit_price_gross`, `discount_gross`, `gross` | `price`, `amount` | giá gồm thuế |
| `tax_code`, `net`, `tax` | không trên dòng (danh mục có, `0102_catalog.sql:43`) | tách lúc chốt; `net + tax = gross` tới xu |

Cửa nạp **bắt buộc** `amountBeforeTax` và `taxCode`, nên Cake phải tách thuế. Đề nghị đưa `priceLine` của Kiot lên lõi, để hai nguồn làm tròn giống nhau. Trong lúc chờ, Cake viết hàm cùng chữ ký và chạy chung bộ ca kiểm với Kiot.

### 4.2 Ba trục trạng thái tách riêng

**Trục 1 — đơn** (`status`, người của CRM bấm):

| Từ | Lệnh | Tới | Điều kiện và hệ quả |
|---|---|---|---|
| — | lưu | `draft` | mỗi cặp (khách, hội thoại) một nháp đang mở |
| `draft` | chốt | `confirmed` | đủ giá, kênh bán, người nhận nếu có giao; đóng băng phiên bản 1 |
| `confirmed` | sửa lại | `draft` | phiên bản kế tiếp |
| `draft`, `confirmed` | huỷ | `cancelled` | bắt buộc lý do; tiền thu trước phải hoàn hoặc để thành số dư của khách |
| `confirmed` | **bàn giao** | `shipping` | ghi ngày bán; được nộp |
| `confirmed` | khách lấy tại chỗ | `delivered` | bàn giao và giao xong cùng lúc |
| `shipping` | đã giao | `delivered` | |
| `shipping` | giao hỏng, hàng về | `returned` | tự lập phiếu trả toàn bộ, có lý do |
| `delivered` | trả hết | `returned` | qua phiếu trả; trả một phần thì vẫn `delivered` |

Hàm thuần `nextOrderStatus` (đề xuất) giữ bảng này; tổ hợp không có trong bảng là lỗi. Máy chủ trả `allowed[]` cho màn, đúng nhu cầu của lane 3.

**Sự kiện** (đề xuất, theo mẫu của lane 0, luôn có `contact_id`, không có tên hay số máy): `cake.order.saved`, `.confirmed`, `.handed-over`, `.delivered`, `.returned`, `.cancelled`, `.submitted` (đã đưa vào hàng gửi Kế toán); `cake.receipt.recorded`, `.voided`; `cake.return.created`; `cake.quote.sent`, `.accepted`. Phát cùng giao dịch với việc ghi, qua đường phát của lane 1 (S020-110); tên và trường ghi vào danh mục S005-6.

**Trục 2 — tiền** (không lưu, luôn tính từ phiếu): `chưa thu` · `thu một phần` · `đã thu đủ` · `thu dư`. "Hoàn tất" cũng là nhãn tính ra: đã giao và đã thu đủ. Không lưu thành trạng thái, để không có hai nơi nói khác nhau về cùng số tiền.

**Trục 3 — giao chứng từ** (`DeliveryStatus` của gói `ledger-delivery`, mười giá trị như Kiot): thuộc từng chứng từ, không thuộc đơn. Một đơn có thể đã ghi sổ phần bán trong khi phiếu thu còn chờ. S0 là `not_configured`, không phải lỗi.

**Nhóm trên sổ chứng từ của lõi:** `draft` → `draft`; `confirmed` → `approved`; `shipping` → `in_progress`; `delivered`, `returned` → `done`; `cancelled` → `cancelled`.

**Phiên bản.** `version` tăng khi nội dung đã đóng băng bị sửa, khớp bộ đếm `saveVersion` của lõi. `rev` (đề xuất) tăng mỗi lần ghi; màn gửi `expectedRev`, khác thì `CAKE_ORDER_STALE` (đề xuất), cùng `forUpdate` chữa L3. Số bản **gửi Kế toán** do gói giao chứng từ đếm riêng; mã vận đơn hay ghi chú đổi thì không sinh bản gửi mới.

**Action** (đề xuất): `cake.order.list / get / save / confirm / reopen / hand-over / deliver / fail-delivery / cancel`, `cake.receipt.record / void`, `cake.return.create`. Quyền tách: `cake:don-xem`, `cake:don-lap` (đang có), thêm `cake:don-giao`, `cake:don-thu`, `cake:don-tra`. Mỗi lệnh ghi đòi khoá chống lặp.

### 4.3 Tồn kho

CRM **không giữ kho** và không có bảng tồn.

- **S0:** không theo dõi tồn. Màn ghi "Chưa biết tồn", không hiện số 0, không chặn bán. Shop cần quản kho thì nối Kế toán hoặc dùng Kiot.
- **S1:** Kế toán trừ kho khi **ghi sổ** phiếu bán, từ kho mặc định của chi nhánh. Chứng từ bị giữ chờ đóng ngày thì chưa có dòng kho: ở `document.service.ts`, cổng (dòng 578) trả về trước đoạn ghi kho (dòng 642). Vậy tồn đọc trong ngày **chưa trừ** hàng CRM vừa giao. Màn phải trừ thêm phần đã chốt và đã giao nhưng chưa ghi sổ, và gọi đó là "còn bán được (ước tính)".
- **S2:** Kiot có tồn riêng và không biết hàng CRM vừa bán. Hai app cùng bán một kho thì cả hai đều có thể bán hụt. Đề xuất CRM xuất từ **chi nhánh hoặc kho riêng**, chuyển hàng qua lại bằng phiếu chuyển kho (Q020-L4-4).

### 4.4 Đổi sang chứng từ Kế toán

**Mã nguồn chốt là `cake`**: `sourceSystem = "cake"`, tiền tố `cake.order:`, `cake.receipt:`, `cake.return:`; nhãn hiện cho người là "Open CRM". Lý do: chứng từ và module của Cake đã mang tên này; lõi đòi chủ chứng từ trùng tên module; `crm` dễ lẫn với sản phẩm khác đang dùng `ocrm.` ở chuẩn nền tảng. Sự kiện dùng cùng tiền tố (§4.1).

| Trường | `sale` | `customer_payment` | `sale_return` |
|---|---|---|---|
| `docKey` | `cake.order:<ULID>` | `cake.receipt:<ULID>` | `cake.return:<ULID>` |
| `docDate` | ngày bàn giao | ngày tiền về | ngày nhận lại hàng |
| `branchCode` | chi nhánh xuất hàng | chi nhánh của đơn | chi nhánh của đơn |
| `partner`, `extra.customer` | luôn có, chụp lúc chốt đơn | như đơn | như đơn |
| Dòng | từ §4.1, `qty` theo đơn vị gốc | mỗi đơn một dòng, `invoiceDocKey` = mã đơn | `lineKey` của đơn gốc |
| Tiền | `payments` **để trống** | `methodCode` `TM` hoặc `CK`; `collectionId` = ULID phiếu thu | `payments` = tiền hoàn thật |
| Riêng | `extra.retail` | `extra.retail` | `originalDocKey`, `extra.retail` |

**Vì sao `payments` của phiếu bán luôn trống.** Đơn CRM thường giao trước, thu sau, có khi thu trước nhiều ngày. Để mỗi khoản tiền đi đúng một cửa thì không bao giờ có hai chứng từ kể cùng một khoản, và ngày tiền luôn đúng. Phiếu thu tới trước phiếu bán vẫn an toàn: Kế toán bỏ qua phần ghép khi đơn chưa ghi sổ, rồi tự ghép lại sau (§2.1).

```json
{ "docType": "sale", "docKey": "cake.order:01JH…", "version": 1, "sourceSystem": "cake",
  "branchCode": "ONLINE", "docNo": "DH-7K2M9Q", "docDate": "2027-01-05",
  "partner": { "code": "0909123456", "name": "Chị Ví Dụ", "phone": "0909123456" }, "payments": [],
  "extra": {
    "customer": { "v": 1, "basis": "phone_confirmed", "contact": { "id": "01…" }, "instance": "crm-1" },
    "retail": { "v": 1, "counter": null, "shift": null, "cashier": null,
    "channel": { "code": "ZALO", "name": "Zalo" }, "soldAt": "2027-01-05T10:12:00+07:00", "origin": null } } }
```

**Khách trên chứng từ** theo khung chung cho mọi nguồn ở [lane 0 §6.9](05-LANE-0-TRUC-CONTACT-360.md); lane này chỉ dùng:

- **Khoá chung của ba trụ là `partner.code`.** `contact.id` trong `extra.customer` chỉ là dấu vết để mở lại Contact 360, Kế toán không dùng làm khoá.
- **`basis` nói mã đó chắc tới đâu.** Số đã xác nhận thì `phone_confirmed`; đã nối đối tượng thì `linked`; chưa chắc thì `local` với mã `CAKE-<contact_id>`. Số chưa xác nhận không được dùng làm mã (R-CAKE-MASTER-5).
- **Đơn CRM luôn có khách,** nên không dùng `walk_in`: đơn COD là công nợ, phải biết của ai. Người nhận khác người mua chỉ nằm trong địa chỉ giao ở CRM.
- **Khách mơ hồ do Kế toán giữ** ở `KH-HOLD`, đứng **trước** cổng Store Day (S020-022, -023). CRM hiện "Kế toán đang chờ xác định khách" và không gửi lại. Người của Kế toán chọn, lựa chọn được nhớ.
- **Ghép hoặc tách khách sau đó** không đổi mã đã chụp, không sinh phiên bản, không đổi bút toán. Đơn gán nhầm người là việc khác: có người bấm, có lý do, gửi bản `n+1`.

`extra.retail` không chứa số máy hay địa chỉ (RS-5). `extra.retail` và `extra.customer` không tính vào dấu vân nội dung; `partner` thì có.

### 4.5 Cổng quyết định nộp, thay guard cũ

Guard cũ hỏi "đơn vị có dùng danh mục Kế toán không" và chặn cả việc chốt đơn. Cổng mới chỉ hỏi "chứng từ này có được **nộp** không"; đơn luôn chạy tiếp. Hàm thuần (đề xuất) ở `packages/contracts/src/cake/ledger-submit.ts`, được `mayPost` và `load` của gói lane 1 gọi:

```ts
export type SubmitDecision =
  | { act: 'not-yet' }                                   // chưa bàn giao
  | { act: 'hold'; code: string }                        // không gửi, không phải lỗi
  | { act: 'blocked'; reasons: { code: string; lineKey?: string }[] } // cần người sửa
  | { act: 'enqueue' };
export function decideLedgerSubmit(i: {
  docType: 'sale' | 'customer_payment' | 'sale_return';
  handedOver: boolean; fulfilledBy: 'cake' | 'kiot';
  link: null | { state: 'active' | 'paused'; tenantMatched: boolean; cutoverDate: string; funnelReady: boolean };
  businessDate: string; branchCode: string | null; channelCode: string | null;
  saleFate: 'enqueue' | 'hold' | 'blocked' | null;       // số phận của đơn gốc, cho phiếu thu và phiếu trả
  mapping: { lineKey: string; code: 'ITEM_UNMAPPED' | 'UNIT_UNMAPPED' | 'TAX_MISSING' }[];
}): SubmitDecision;
```

Xét từ trên xuống, dòng khớp đầu tiên thắng:

| # | Điều kiện | Kết quả | Vì sao |
|---|---|---|---|
| 1 | `fulfilledBy = kiot` | `hold SOURCE_IS_KIOT` | Kiot là nguồn của đơn đó |
| 2 | `sale` chưa bàn giao | `not-yet` | chưa có gì để ghi nhận |
| 3 | chưa nối | `hold NOT_CONFIGURED` | S0 hợp lệ |
| 4 | khác đơn vị | `blocked TENANT_MISMATCH` | lỗi an toàn |
| 5 | ngày chứng từ trước mốc cắt chuyển | `hold BEFORE_CUTOVER` | không gửi bù dữ liệu S0 |
| 6 | phễu Kế toán chưa sẵn cho `cake` | `hold FUNNEL_NOT_READY` | gửi lúc này là ghi sổ thẳng, trái yêu cầu của chủ |
| 7 | phiếu thu / trả, đơn gốc `hold` hoặc `blocked` | cùng số phận đơn gốc | không gửi tiền của đơn mà sổ không có |
| 8 | thiếu chi nhánh hoặc kênh | `blocked` | cửa nạp và phễu cần cả hai |
| 9 | `mapping` không rỗng | `blocked`, nêu từng dòng | cách ly đúng đơn đó |
| 10 | còn lại | `enqueue` | đang tạm dừng thì vẫn xếp hàng, máy gửi không gọi mạng |

Phiếu thu trước khi bàn giao (đơn gốc `not-yet`, `saleFate = null`) đi theo dòng 8–10: tiền đã về là việc thật, không chờ hàng đi. Thiếu quyền bị chặn ở lớp action, trước cổng này.

**Test đỏ trước:** (1) vectors đủ mười dòng, cộng ca hai điều kiện cùng sai; (2) S0 đi hết vòng đời khi chặn mạng ra ngoài; (3) danh mục `local` mà đủ ánh xạ thì nộp được (hôm nay `CAKE_KETOAN_REQUIRED`); (4) thiếu ánh xạ một dòng thì chỉ đơn đó bị chặn; (5) đơn trước mốc cắt không bao giờ vào hàng; (6) phễu chưa sẵn thì không có cuộc gọi mạng; (7) phiếu thu theo số phận đơn gốc; (8) thiếu quyền hoặc sai đơn vị thì từ chối, không ghi.

**Nơi lưu.** Bảng kết nối của gói `ledger-delivery` (mẫu `kiot_accounting_shop`) giữ địa chỉ, đơn vị đầu kia, mốc nối, tạm dừng. Khoá nằm ở kho bí mật của lõi. `tenant_links` tiếp tục giữ nguồn danh mục. **Hai việc bật tắt độc lập:** một shop dùng danh mục riêng vẫn nộp được sổ nếu mã hàng hai bên khớp.

**Nối S1 sau thời gian chạy S0.** Người bật chọn mốc cắt, mặc định ngày mai. Đơn trước mốc không gửi; công nợ tồn được kế toán nhập số dư đầu. Phiếu thu cho đơn trước mốc cũng không gửi (dòng 7), màn liệt kê để kế toán xử lý. Ngắt rồi nối lại: hàng đợi đứng yên; nối lại thì tra kết quả các bản chưa rõ trước, rồi mới gửi tiếp cùng `docKey` và phiên bản.

### 4.6 Phễu Store Day nhận nhiều nguồn

**Việc phải làm ở open-ketoan**, làm một lần cho POS, Kiot và CRM:

| # | Đổi | Hiện tại |
|---|---|---|
| KT-1 | Phạm vi là **danh sách theo nguồn**: `{ source, prefixes, docTypes, exceptBranches, holdReceivable, holdReceipts }`, mỗi nguồn có cờ bật riêng theo đơn vị | một hàm, chỉ `pos:` |
| KT-2 | Lọc theo **loại chứng từ**: `sale`, `sale_return`, và `customer_payment` khi nguồn khai | chỉ theo tiền tố |
| KT-3 | **Luật giữ theo nguồn** cho đơn chưa thu đủ và phiếu thu | luôn ghi ngay |
| KT-4 | Cổng nguồn dữ liệu thành danh sách, gộp theo chi nhánh × ngày; một nguồn lỗi thì ngày đó "chưa đủ nguồn" | một biến, sau đè trước |
| KT-5 | Ô kiểm trung tính `{ source, group, sub, method }`; quầy và ca là trường hợp riêng của `group`, `sub` | khai cứng quầy × ca × hình thức |
| KT-6 | Nhận bảng kê và biên bản qua `retail/facts` | chỉ có trong bản nháp |
| KT-7 | BH31 có cột và bộ lọc **Nguồn**; nêu đúng mã đơn thiếu | chỉ đọc POS |
| KT-8 | Mốc dữ liệu của ngày (`dayWatermark`) tính trên mọi nguồn trong phạm vi | dùng cùng một phạm vi |

Phần khách ở cùng cửa nhận (quyết định đối tượng, `KH-HOLD`, màn chọn khách) là việc S020-021…024 của lane 0. Hai phần gặp nhau ở `store-day/gate.ts`: **kiểm khách trước, giữ theo ngày sau**; ngày còn chứng từ `KH-HOLD` thì chưa đóng được.

**KT-3 là điểm quyết định.** Luật "đơn ghi nợ, thu nợ ghi sổ ngay" được chốt ngày 24/12 cho quầy, để công nợ 131 đúng tức thời ([STORE-DAY §7](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/dac-ta-nghiep-vu/van-hanh-chuoi/STORE-DAY.md) dòng 3). Với CRM:

| | Giữ nguyên luật quầy | **Giữ tới khi đóng ngày (đề xuất)** |
|---|---|---|
| Đơn COD, đơn thu sau | vào sổ ngay khi nhận | chờ người đóng ngày |
| Đúng ý chủ "qua phễu trước khi ghi sổ" | không, vì gần như mọi đơn CRM thuộc loại này | có |
| Công nợ 131 | đúng trong ngày | trễ tới lúc đóng ngày |
| Bù cho phần trễ | — | Contact 360 hiện "còn thiếu theo đơn CRM", tách khỏi công nợ Kế toán |

Luật quầy của Kiot và POS không đổi. Khi đã chọn giữ thì phải giữ **cả đơn lẫn phiếu thu**; nếu chỉ giữ đơn, sổ sẽ có tiền thu mà chưa có khoản phải thu.

**Mức tham gia.** CRM đăng ký **mức 3** với năng lực `["channel", "day_manifest"]`, không khai `counter`, `shift`. Bản nháp đang ghép mức 3 với quầy và ghi bán online "chỉ theo dõi" (§5.1 tài liệu 06). Đề nghị sửa: mức 3 là *đủ để đóng ngày*, bằng quầy **hoặc** bằng bảng kê theo kênh.

**Ai đóng ngày.** Người có `pos:close-day` tại chi nhánh đó ở Kế toán, không phải ở CRM. Bảng `store_days` chỉ có một dòng cho mỗi chi nhánh × ngày, nên CRM và Kiot chung chi nhánh thì **ký chung một lần**, và nguồn này thiếu thì nguồn kia cũng chờ. Đây là lý do thứ hai để CRM có chi nhánh riêng ở S2.

### 4.7 Ngày kinh doanh, tiền và bảng kê ngày — trả lời lane 5

**Một mốc chung cho cả hai lane.** Ngày bán là **ngày bàn giao**: hãng nhận hàng, hoặc khách cầm hàng tại chỗ. Ba nguồn cùng chỉ về mốc này: Q-ORD-3; Kế toán lấy `docDate` làm ngày hạch toán; Kiot lấy ngày lập hoá đơn (`ban-hang/lap-don.ts:126`), với đơn online là lúc cửa hàng lập hoá đơn. Mốc cắt 00:00 giờ Việt Nam, hoặc theo chi nhánh ở Kế toán nếu đã đặt khác. Q020-L4-3 dưới đây **thay cho** Q020-L5-8 và Q020-L5-9, để chủ chỉ trả lời một lần.

**Tiền đã thu thật** — `sales_receipts` (đề xuất):

| Cột | Nghĩa |
|---|---|
| `receipt_id` | ULID, cũng là `collectionId` |
| `contact_id`, `order_id` | đơn được trả; thu trước khi giao vẫn gắn đơn |
| `method` | `TM` · `CK` — tiền vào quỹ hay ngân hàng |
| `collected_via` | `direct` (khách trả shop) · `carrier` (hãng nộp COD) |
| `amount`, `received_at`, `business_date` | ngày tiền tới shop |
| `received_by`, `reference` | người ghi; mã giao dịch hoặc mã bảng kê của hãng |
| `voided_at`, `void_reason` | bỏ phiếu ghi nhầm, không xoá dòng |

- **COD:** giao xong chưa phải là đã thu. Khoản đó nằm ở "COD hãng đang giữ" (đơn COD đã bàn giao, chưa có phiếu thu). Khi hãng chuyển khoản một cục, người ghi chọn các đơn trong bảng kê; mỗi đơn ra một phiếu thu, cùng `reference`.
- **Phí hãng trừ thẳng:** phiếu thu ghi **đủ** số COD của đơn; phần phí là chi phí của shop, kế toán nhập. CRM ghi lại phí để đối chiếu, không nộp.
- **Khách báo đã chuyển** chỉ là lời báo kèm ảnh. Nó không vào số đã thu cho tới khi có người xác nhận tiền về.

**Bảng kê ngày.** Tôi đồng ý với [§4.11 của lane 5](50-LANE-5-TU-DONG-VAN-HANH.md): một truy vấn dùng chung, phiên bản khoá, đơn muộn sinh bản mới. Bổ sung một điểm mà lane 5 đang để ngỏ: `byMethod` **không** được nằm trong nhóm đơn bán, vì tiền thu hôm nay thường của đơn hôm trước. Đề nghị khuôn chung tách hai danh sách:

```json
{ "kind": "day_manifest", "factKey": "cake.day:ONLINE-2027-01-05", "version": 1,
  "branchCode": "ONLINE", "businessDate": "2027-01-05",
  "data": {
    "groups": [ { "by": "channel", "code": "ZALO",
      "sales":   { "count": 2, "total": 565000, "docKeys": ["cake.order:A", "cake.order:B"] },
      "returns": { "count": 0, "total": 0, "docKeys": [] } } ],
    "receipts": [ { "channel": "ZALO", "method": "CK", "via": "carrier",
      "count": 1, "total": 320000, "docKeys": ["cake.receipt:C"] } ],
    "openCod": { "count": 2, "total": 565000 } } }
```

`counters` của Kiot là `groups` với `by = "counter"`. `openCod` chỉ để đọc, không chặn đóng ngày. Kênh của phiếu thu lấy theo đơn. Ngày không bán vẫn gửi bảng kê kèm `noSaleReason`. CRM khai **một ô bắt buộc** mỗi ngày là "đã nhận bảng kê"; phần đủ hay thiếu so bằng `docKeys`. Nếu khai mỗi kênh một ô, ngày kênh đó không có đơn sẽ bị coi là thiếu.

### 4.8 Sửa, trả, huỷ sau khi đã nộp

| Việc | Chưa bàn giao | Đã bàn giao, chưa gửi | Đã gửi, ngày chưa đóng | Ngày đã đóng / đã ghi sổ |
|---|---|---|---|---|
| Sửa giá, số lượng, khách | sửa đơn | dựng nội dung mới lúc gửi | bản `n+1` cùng mã | bản `n+1`: Kế toán đảo và ghi lại, ngày bị đánh dấu **phải kiểm lại**. Cần quyền quản lý và lý do |
| Bớt tiền sau khi bán | sửa đơn | như trên | bản `n+1` | bản `n+1`; kỳ đã khoá thì kế toán lập điều chỉnh, CRM không tự làm |
| Khách trả hàng | không có | phiếu trả | phiếu trả, nhận sau đơn gốc | phiếu trả theo **ngày nhận lại hàng**, không sửa ngày cũ |
| Giao hỏng | huỷ đơn | phiếu trả toàn bộ | phiếu trả toàn bộ | phiếu trả toàn bộ |
| Lập nhầm, hàng chưa rời kho | huỷ đơn | rút khỏi hàng | báo huỷ cùng `docKey` | báo huỷ; Kế toán đảo hoặc chờ duyệt |
| Phiếu thu ghi nhầm | bỏ phiếu | bỏ phiếu | báo huỷ phiếu thu | báo huỷ phiếu thu |

Luật chọn: **hàng đã rời kho thì dùng phiếu trả, không dùng huỷ.** Trước khi báo huỷ, trạng thái đổi sang "chưa rõ" rồi mới gọi mạng, theo mẫu `huy.ts` của Kiot. CRM chỉ hiện "đã huỷ ở Kế toán" khi Kế toán nói vậy.

**Các ca đồng bộ còn lại**, do gói `ledger-delivery` xử lý, lane này chỉ khai ca kiểm:

| Ca | Kết quả đúng | Golden |
|---|---|---|
| Mất trả lời | tra theo `docKey`, rồi gửi lại cùng bản; một chứng từ | G11 |
| Bản cũ tới sau bản mới | Kế toán trả 409; giữ bản mới | G12 |
| Đổi nguồn danh mục | ảnh chụp trên đơn không đổi; đơn chưa gửi thì ánh xạ lại | G13, G14 |
| Đơn tới sau khi đóng ngày | Kế toán ghi ngay, bắt kiểm lại ngày; bảng kê thêm bản mới | G12 |
| Trả hàng, huỷ | bảng trên | G15 |

### 4.9 Gỡ đường Open POS

**Danh sách đầy đủ** (đã tìm `pos-link`, `open pos`, `opb_`, `POS_PATH`, `posCall`, `pos_ref`, `pos-events`, `KETOAN_REQUIRED`, `POS_NOT_LINKED`, `send_state`, hai vòng nền, trong `apps`, `packages`, `db`, `tests`, `tools`):

| Nhóm | Gỡ | Giữ lại và chuyển chỗ |
|---|---|---|
| Máy chủ | `orders/pos-events.ts` cả tệp; `orders/clients.ts` phần `POS_PATH`, `posCall`, `PosTarget`, `PosReply`; `orders/service.ts` phần `posTarget`, `payloadOf`, `deliver`, `retryQueuedOrders`, `reconcileSentOrders`, action gửi, nhánh huỷ gọi mạng; `orders/link.ts` ba action `cake.pos-link.*`, `EVENTS_PATH` | `seal`, `open`, `signBody`, `verifyBody` (dùng ở `care/channel-link.ts:10`, `care/send.ts:15`, `connector-link.ts:13`); `ketoanStock`, `ketoanBalances`; action `cake.stock.read` |
| Khởi động | `routes.ts:16` và lời gọi `registerPosEvents`; `loops.ts:7`, `:22`, `:26` | vòng lệnh kênh |
| Khai báo | `apps/api/module/bizcity.module.json:59`, `:62`–`64`; `db-types.ts:54`–`61`, `:88` | — |
| Hợp đồng | `contracts/src/cake/orders.ts` ba spec `posLink*`, `PosLinkSchema`, `orderRequestSend`; `legacy-action-ids.ts:33`–`36`; `base/errors.ts` mã `CAKE_POS_NOT_LINKED`, sửa câu của `CAKE_ORDER_LOCKED` | đọc yêu cầu cũ. **Mã `CAKE_KETOAN_REQUIRED` giữ lại**, vì tạo đối tượng ở Kế toán (`partner.ts:49`) vẫn cần nó; bỏ khỏi mọi action đơn và sửa câu "Gửi đơn sang cửa hàng…" (`errors.ts:52`) |
| Màn | `screens/orders/PosLinkSettings.tsx`; `Settings.tsx:10`, `:20`; `i18n/vi/orders.ts` khối `link`; bốn bước Open POS ở `ContactOrders.tsx`; nút Gửi ở `OrderSheet.tsx` | — |
| Bộ giả lập | `packages/action-client/src/mock/handlers-orders.ts` phần `posLink` và gửi | giả lập tồn, công nợ |
| Test | `orders.http.test.ts` ca `:137`, `:148`, `:178` và phần gửi của `:110`, `:233`; `pos-events-rls.http.test.ts` cả tệp; `runner.http.test.ts` tên hai vòng; `tests/ui/luong-don.mjs` | **bộ dựng RLS đóng** (S020-101 chuyển trước) |
| Sổ nợ mã | `tools/lean-code/no.json` các mục trỏ tới tệp đã xoá | — |
| Tài liệu | `00-CANON.md`, `10-ARCHITECTURE`, `15-CAPABILITIES-AND-FLEX-DATA`, `20-DATA-SPINE`, PHASE-010, `DETAILS.en.md`, `GIOI-THIEU-CHI-TIET.md` | mục cũ của `CHANGELOG.md` |

**Một chỗ dễ hỏng:** chi nhánh đang được lấy từ `pos_links` trước, `tenant_links` sau (`service.ts:206`, `link.ts:28`). Gỡ thẳng thì đọc tồn đổi chi nhánh, hoặc mất chi nhánh, mà không báo gì. Phải chép `pos_links.branch_code` sang `tenant_links.branch_code` trước; hai nơi khác nhau thì giữ giá trị đang có hiệu lực và ghi nhật ký.

**Đơn cũ.** Không đổi `status` cũ, vì đó là lịch sử. Migration thêm cột `legacy_closed_at`, và một dòng `order_request_events` loại `cake.legacy-closed` chép lại `pos_ref`, `order_ref`, `send_state`, lỗi cuối. Sau bước đó mới được bỏ cột.

| Trạng thái cũ | Nghĩa thật | Xử lý |
|---|---|---|
| `draft` / `none` | chưa gửi | nút "Lập đơn bán từ yêu cầu này": chép khách, hàng, lấy giá hiện hành; bản cũ đóng lại |
| `pending` / `queued` | đã gọi, **không biết** cửa hàng nhận chưa | người xử lý trước khi gỡ: hỏi cửa hàng, rồi đóng hoặc lập đơn mới. Không tự tạo đơn |
| `pending` / `sent` | có `pos_ref`, chưa có kết quả | như trên; hiện `pos_ref` để tra |
| `confirmed`, `shipped` | cửa hàng đã làm | chỉ đọc, ghi "theo dõi ở cửa hàng"; không vào doanh số CRM |
| `delivered`, `returned` | đã xong ở nơi khác | chỉ đọc; **không nộp Kế toán**, vì nơi bán có thể đã ghi |
| `rejected`, `expired`, `cancelled` | đã kết thúc | chỉ đọc |

Mã `cake.order_request:…` trên sổ chứng từ và sổ chạm khách giữ nguyên, nên Contact 360 vẫn mở được. Yêu cầu cũ và đơn bán hiện chung một danh sách, hai nhãn.

**Gỡ trước hay có đường Kế toán trước?** Gỡ trước. Không tìm thấy đầu nhận của đường cũ, nên bỏ nó không làm mất năng lực nào đã chứng minh; còn đường Kế toán phải chờ phễu. Gỡ trước cũng tránh sửa hai vòng nền cho lõi mới (lane 1 §4.3). Giữa hai mốc, người dùng vẫn lưu nháp được, nút Gửi biến mất.

**Thứ tự PR:**

1. S020-427, -429 (hai lỗi gắn khách), không phụ thuộc gì.
2. S020-101 (lane 1): chuyển bộ dựng RLS đóng khỏi `pos-events-rls.http.test.ts`.
3. S020-237 (lane 2), **chỉ phần dời hàm ký và niêm phong** ra khỏi `orders/clients.ts`, không đổi hành vi. S020-111 (lane 1) chuyển bí mật sang kho của lõi làm **sau** khi lên 0.9.18, và lấy đúng tệp mà S020-237 đã tách. Hai việc không làm song song.
4. S020-401: chép chi nhánh, thêm cột đóng, màn liệt kê đơn dở. Người vận hành xử lý hết `pending`.
5. S020-402: gỡ mã, một PR gồm hợp đồng, máy chủ, màn, giả lập, test, vì hợp đồng dùng chung nên tách ra là hỏng kiểu. **Không xoá bảng.** Huỷ khoá `opb_…` ở phía cửa hàng cùng lúc.
6. S020-105 (lane 1): lên lõi 0.9.18.
7. S020-403: sau bản sao lưu và một lần diễn tập, migration riêng bỏ `pos_links`, các cột gửi, chỉ mục `order_requests_queue`.

**Test chứng minh hết dấu vết:** một test tìm chuỗi trong `apps/`, `packages/`, `tests/` cho danh sách từ khoá trên, trừ `db/migrations/` và phần đọc lịch sử `pos_ref`, kết quả phải là 0; `CAKE_KETOAN_REQUIRED` chỉ còn ở `cake.partner.create`; `POST /ingress/v1/pos-events` và `/api/v1/pos-link` trả 404; danh sách vòng nền không còn hai tên cũ; kênh chat gửi và nhận vẫn xanh; đơn cũ ở mọi trạng thái vẫn mở được, đủ `pos_ref` trong lịch sử.

**PHASE-010** (đề xuất đổi trạng thái, không tự sửa tệp đó):

| Việc | Trạng thái đề xuất |
|---|---|
| S010-1 | đóng phần yêu cầu; báo giá sang S020-417 |
| S010-2, S010-3 | giữ ◐, hoàn tất ở S020-442, -444 |
| S010-4 | không còn là phụ thuộc của Cake |
| S010-5 | **thay thế**: trạng thái do CRM tự ghi (S020-413) |
| S010-6 | **thay thế** bởi S020-121 và S020-518 |
| S010-7 | giữ ◐, sửa đường đọc ở S020-445 |
| S010-8 | **bỏ**, thay bởi S020-440…443 |

### 4.10 Chống ghi kép

- **Một đơn, một nguồn, khoá từ lúc bàn giao.** Cột `fulfilled_by` (`cake` mặc định, hoặc `kiot`) chỉ đổi được khi đơn còn `confirmed` và chưa có gì vào hàng gửi.
- **Tiền tố phân biệt nguồn.** Cake chỉ dựng được mã `cake.`; Kế toán từ chối nguồn gửi tiền tố của nguồn khác.
- **Chuyển cho Kiot (tuỳ chọn, ưu tiên thấp).** Cake gọi cửa đơn online của Kiot (`kiot.online-bot.create`), hỏi trạng thái bằng `kiot.online-bot.updates`. Kiot nộp `kiot.sale:` với `origin: { "app": "cake", "ref": "cake.order:…" }`. Cake không nộp gì cho đơn đó, kể cả phiếu thu. Kiot phải sửa kiểu `origin: null` (`ngu-canh.ts`) trước.
- **Lưới cuối ở Kế toán (RS-12):** hai phiếu bán còn hiệu lực cùng `origin`, hoặc một phiếu `cake.order:X` cùng tồn tại với phiếu mang `origin = cake.order:X`, thì báo "nghi ghi trùng", không tự huỷ.
- **Khách mua ở cả hai nơi** không phải ghi kép: hai đơn khác nhau, gặp nhau ở cùng đối tượng trong Kế toán. Contact 360 hiện hai nhãn nguồn, không cộng đôi.

Để 360 hiện đơn Kiot, Cake cần một đường **chỉ đọc** cho khoá máy. `GET /api/v1/kiot/khach/:code/don` hiện đòi quyền bán tại quầy, quá rộng (S020-449, đề nghị ở open-kiot).

### 4.11 ADR và hợp đồng phải sửa trước khi viết mã nộp

**ADR mới ở open-cake** (đề xuất; số lấy bằng `scripts/so-tiep-theo.mjs`): *"Đơn bán của Open CRM là một nguồn bán, nộp Open-Kế toán qua phễu ngày"*.

| Thay | Câu mới (đề xuất) | Giữ nguyên |
|---|---|---|
| R-CAKE-SIB-2 | Cake được nộp `sale`, `sale_return`, `customer_payment` **của chính mình** qua cửa nạp, chỉ khi phễu ngày đang áp cho nguồn `cake` | không gửi tài khoản Nợ / Có, không gửi loại khác |
| H-CAKE-LEDGER-INTAKE (`AGENTS.md:65`) | cấm nộp ngoài gói giao chứng từ và ngoài ba loại trên | vẫn là vi phạm khi gọi thẳng cửa nạp |
| ADR-0004 mục 7 | tiền và đơn của CRM do CRM ghi nhận; sổ do Kế toán ghi | độc lập trước, sẵn ánh xạ |
| Câu 4 ở `AGENTS.md` và 00-CANON | "không **ghi** sổ kế toán, không định khoản, không đóng ngày" | không cookie, không token kênh, không gọi LLM |
| 20-DATA-SPINE phần luồng đơn | thêm `cake.order`, `cake.receipt`, `cake.return` | `contact_id` là trục |

| Repo | Tài liệu | Sửa gì |
|---|---|---|
| open-ketoan | `docs/contracts/BIZCITY-RETAIL-SOURCE-v1.md` | bỏ cấm ở §7; mức 3 không cần quầy; `groups` và `receipts` thay `counters`; luật giữ theo nguồn; ví dụ `origin` dùng `cake.order:` |
| open-ketoan | `docs/framework/06-NGUON-BAN-HANG.md` | dòng CRM ở §3.2, chế độ của bán online ở §5.1 |
| open-ketoan | `docs/dac-ta-nghiep-vu/van-hanh-chuoi/STORE-DAY.md` | §7 dòng 3: luật ghi ngay áp cho nguồn có quầy |
| bizcity-platform | `docs/standard/BIZCITY-ORDER-FLOW-v1.md`, `schema/order/` | bảng chủ sở hữu ở §1; §3, §5, §6 thôi áp cho Cake; Q-ORD-1, -5, -6, -7, -8 ghi "thay ngày 2027-01-01"; giữ Q-ORD-3, -4 |
| open-kiot | `apps/api/src/ke-toan/ngu-canh.ts` | `origin` nhận tham chiếu (chỉ khi làm nhánh tuỳ chọn) |

## 5. Độc lập ↔ kết nối

| Thao tác | S0 | S1 | S2 |
|---|---|---|---|
| Lập, chốt, báo giá | đủ | như S0 | như S0 |
| Giao, thu, trả, huỷ | đủ | như S0, kèm dấu Kế toán | như S1 |
| Doanh số, cuối ngày | tính từ đơn CRM | như S0, thêm đối soát | chỉ đơn CRM; tổng hai nguồn xem ở Kế toán |
| Tồn | "Chưa biết tồn" | Kế toán, trừ phần chưa ghi sổ | như S1, kho riêng |
| Công nợ | "Còn thiếu theo đơn CRM" | thêm số của Kế toán, không cộng vào nhau | như S1 |
| Đóng ngày, ghi sổ | không có | người của Kế toán | người của Kế toán |

- **Chỗ cắm:** một, là kết nối Kế toán của gói `ledger-delivery`. Kiot không phải là chỗ cắm bắt buộc.
- **Tắt Kế toán:** đơn chạy tiếp; chứng từ nằm "Chờ gửi"; công nợ và tồn hiện lần đọc gần nhất kèm giờ.
- **Nối sau:** không đổi mã nào, không sửa dòng nào; mốc cắt chuyển quyết định gửi từ đâu.
- **Khởi động:** thiếu Kế toán không làm API Cake lỗi. Test S0 chạy khi mạng ra ngoài bị chặn (`installEgressGuard`).

**Golden đổi nghĩa theo chế độ mới:** G08 là S0 → S1; G09 là S1 nhận chứng từ mà **chưa ghi sổ** trước khi đóng ngày; G10 là S2 mỗi đơn chỉ một nguồn ghi sổ. G11–G15 giữ nghĩa cũ.

## 6. Danh sách việc

Đợt A, B, C không cần sửa trụ nào. `orders/` là `apps/api/src/orders/`; `sales/` là `apps/api/src/sales/` (mới).

| Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi | Golden |
|---|---|---|---|---|---|---|
| **A — sửa lỗi gắn khách** | | | | | | |
| S020-427 | Đổi hội thoại là đổi trạng thái màn; máy chủ từ chối đổi khách của đơn có sẵn | open-cake | `screens/Inbox.tsx`, `InboxChat.tsx`, `orders/service.ts` | — (cùng lane 3) | gõ và thêm hàng ở A, sang B thì trống, về A còn nguyên; API trả lỗi khi đổi `contactId` | G05 |
| S020-429 | Đơn, công nợ gồm khách đã ghép | open-cake | `orders/service.ts`, `partner.ts` | S020-025 (nhiều chặng) | ghép rồi thấy đủ đơn; tách thì đơn về đúng khách | G01 |
| **B — gỡ Open POS** | | | | | | |
| S020-401 | Chép chi nhánh, đóng yêu cầu dở, màn liệt kê | open-cake | `db/migrations/`, `screens/orders/` | S020-101, S020-237 (phần dời hàm) | mọi trạng thái cũ ở §4.9 có ca kiểm; chi nhánh hiệu lực không đổi | G01 |
| S020-402 | Gỡ mã theo bảng §4.9, không xoá bảng | open-cake | nhiều, một PR | 401 | năm phép kiểm "hết dấu vết" đạt | G05 |
| S020-403 | Bỏ `pos_links`, cột gửi, chỉ mục | open-cake | `db/migrations/` | 402, S020-105, bản sao lưu | khôi phục từ bản sao chạy được; `pos_ref` còn trong lịch sử | G01 |
| S020-404 | Cập nhật tài liệu và trạng thái PHASE-010 | open-cake | `docs/` | 402 | tìm "Open POS" chỉ còn ở mục lịch sử | — |
| **C — đơn bán chạy một mình** | | | | | | |
| S020-410 | Hàm thuần `nextOrderStatus`, `allowed[]`, vectors | open-cake | `packages/contracts/src/cake/order-state.ts` | — | mọi cặp trạng thái × lệnh có vector | G15 |
| S020-411 | Bảng, bốn loại chứng từ phản chiếu | open-cake | `db/migrations/`, `sales/document.ts` | 410 | RLS đóng khi thiếu đơn vị; trạng thái vào đúng nhóm | G05 |
| S020-412 | Dòng hàng đủ khuôn, tách thuế; đề nghị `priceLine` cho lõi | open-cake, open-backend | `sales/lines.ts` | 411 | cùng bộ ca với Kiot, không lệch một xu | G07 |
| S020-413 | Lưu, chốt, bàn giao, giao, huỷ; mã kênh; dấu chạm; phát sự kiện | open-cake | `sales/service.ts`, `contracts/src/cake/sales.ts` | 411, 412, S020-238, S005-6, S020-110 | hết vòng đời khi chặn mạng; đổi giá sau khi chốt, đơn không đổi; hai người cùng sửa, một người bị báo | G01, G05, G07 |
| S020-414 | Phiếu thu, COD, lời khách báo, phí giao | open-cake | `sales/receipts.ts` | 413 | COD chưa về không tính đã thu; bấm hai lần không thu hai lần | G01 |
| S020-415 | Phiếu trả, giao hỏng, hoàn tiền | open-cake | `sales/returns.ts` | 413, 414 | trả quá số đã bán bị từ chối; giao hỏng ra phiếu trả đủ | G15 |
| S020-416 | Nháp ở máy chủ, điền sẵn, lập lại từ đơn cũ | open-cake | `sales/service.ts`; màn của lane 3 | 413, 427 | khách cũ một mặt hàng: tối đa bốn lần chạm; F5 còn nguyên | G01 |
| S020-417 | Báo giá | open-cake | `sales/quotes.ts` | 412 | lập, gửi bằng người bấm, đồng ý, hết hạn | G01, G07 |
| S020-418 | Báo giá thành đơn, liên kết `source` | open-cake | như trên | 417, 413 | giữ giá đã báo; bấm hai lần ra một đơn | G07 |
| S020-419 | Đọc vòng đời cho Contact 360 | open-cake | `sales/journey.ts` | 414, 415 | số trên thẻ bằng tổng phiếu | G01 |
| **D — quyết định và hợp đồng** | | | | | | |
| S020-430 | ADR mới, sửa canon | open-cake | `docs/adr/`, `docs/00-CANON.md`, `AGENTS.md` | Q020-L4-1 | chủ duyệt; bộ kiểm luật nhận câu mới | — |
| S020-431 | Sửa hợp đồng nguồn bán (kênh, ngày, luật giữ), tài liệu 06, STORE-DAY §7 | open-ketoan | §4.11 | Q020-L4-1, -2; **chung một PR** với S020-021 (phần khách) | khuôn máy kiểm nhận bảng kê theo kênh | G09 |
| S020-432 | Sửa ORDER-FLOW và schema | bizcity-platform | §4.11 | 430 | `order-flow-check` đạt | — |
| **E — phễu nhiều nguồn** | | | | | | |
| S020-433 | KT-1, -2, -3, -8: phạm vi theo nguồn, loại, luật giữ | open-ketoan | `store-day/gate.ts`, `day.ts`, `pham-vi.ts` | 431 | đơn COD của `cake` bị giữ; đơn nợ của `pos` vẫn ghi ngay; phiếu kho không bị giữ | G09 |
| S020-434 | KT-4, -5: nhiều cổng nguồn, ô trung tính | open-ketoan | `dong-ngay/nguon.ts`, `store-day.ts` | 433 | một nguồn lỗi thì ngày chưa đủ, nguồn kia vẫn hiện | G09, G10 |
| S020-435 | KT-6: nhận bảng kê | open-ketoan | đường `retail/facts` | 431 | lặp không đổi; khác nội dung 409; thiếu một đơn nêu đúng mã | G11, G12 |
| S020-436 | KT-7: BH31 lọc Nguồn | open-ketoan | màn Store Day | 434 | thấy riêng CRM, Kiot, POS | G09 |
| **F — nộp Kế toán** | | | | | | |
| S020-440 | `decideLedgerSubmit` và vectors | open-cake | `packages/contracts/src/cake/ledger-submit.ts` | 413 | tám test ở §4.5 | G05, G08, G13 |
| S020-441 | Đổi ba loại chứng từ, kiểm trước khi gửi | open-cake | `sales/ledger-map.ts` | 412, 414, 415, 430 | qua `ingestDocumentSchema`; tổng khớp tới xu; thiếu mã nêu đúng dòng | G08, G13 |
| S020-442 | Kết nối theo đơn vị, mốc cắt chuyển, thay khoá môi trường | open-cake | `sales/ledger-link.ts`; màn S020-329 | S020-111, S020-120 | hai đơn vị hai khoá; sai đơn vị đầu kia bị chặn | G05, G08 |
| S020-443 | Nối sự kiện đơn vào hàng gửi; sửa, trả, huỷ sau khi nộp | open-cake | `sales/ledger-events.ts` | 441, S020-120 | từng ô của bảng §4.8 có ca kiểm | G11, G12, G15 |
| S020-444 | Chụp khối khách (mã, `basis`) vào đơn lúc chốt; hiện trạng thái `KH-HOLD` | open-cake | `sales/partner.ts` | S020-004, -008, -024 | ghép, tách, đổi số máy: chứng từ đã gửi không đổi, không sinh bản mới | G13 |
| S020-445 | Tồn từ đường có thật, trừ phần chưa ghi sổ | open-cake | `orders/clients.ts`, `link.ts` | 442, Q020-L4-5 | test với phản hồi chụp từ Kế toán thật | G09 |
| S020-446 | E2E CRM thật + Kế toán thật, có đóng ngày | open-cake, open-ketoan | `apps/api/test/e2e/` | E, 443, S020-121 | nhận → giữ → đóng ngày → ghi sổ; số bút toán trước khi đóng bằng 0; nhật ký vào `evidence/` | G08, G09, G11–G15 |
| S020-447 | S2: CRM và Kiot song song | cả ba | như trên | 446, S020-024, Kiot vào phễu | mỗi đơn một phiếu bán; tổng ở Kế toán bằng tổng hai nguồn | G10 |
| **G — tuỳ chọn** | | | | | | |
| S020-448 | Chuyển đơn cho Kiot thực hiện | open-cake, open-kiot | §4.10 | 447 | đơn chuyển không có chứng từ `cake.` nào ở Kế toán | G10 |
| S020-449 | Đường chỉ đọc lịch sử mua cho khoá máy | open-kiot | `apps/api/src/actions/khach.ts` | — | khoá chỉ đọc không bán, không thu được | G05 |

**Phụ thuộc lane khác.** Lane 0: S005-6, S020-004, -008, -021…025. Lane 1: S020-101, -105, -110, -111, -120, -121. Lane 2: S020-237, -238. Lane 3: màn S020-326…329. Lane 5 đọc bảng đơn, phiếu thu, phiếu trả (S020-514…518).

### 6.1 Thứ tự PR xuyên lane

| Chặng | Theo thứ tự | Ở repo | Mốc dừng được |
|---|---|---|---|
| 1. Gỡ POS | S020-427, -429 → S020-101 → S020-237 (chỉ phần dời hàm) → S020-401 → S020-402, -404 | open-cake | Cake ở S0, không còn đường gọi cửa hàng |
| 2. Lên lõi | S020-105 → S020-110, S005-6, S020-111; S020-403 sau bản sao lưu | open-cake | sự kiện phát thật, bí mật ở kho lõi |
| 3. Đơn độc lập | S020-004, -238, -410 → S020-411 → S020-412 → S020-413 → S020-414 → S020-415; màn S020-326; rồi S020-416…419, S020-514, -516 | open-cake | **bán, giao, thu, trả đủ mà không cần app nào** |
| 4. Quyết định | S020-430 → S020-021 + S020-431 (một PR) → S020-432 | cake, ketoan, platform | hợp đồng mới có hiệu lực |
| 5. Phễu | S020-433 → S020-022 → S020-434 → S020-023 → S020-435 → S020-436 | open-ketoan | nguồn `cake` nhận được, còn tắt theo đơn vị |
| 6. Nộp | S020-120 → S020-440, -441, -444, -024 → S020-442, S020-329 → S020-443 → S020-121, S020-517, -518 | open-cake, open-kiot | gửi tới bản thử, chưa bật máy thật |
| 7. Chứng minh | S020-446 → S020-447 → S020-019 | cả ba | mở cho đơn vị đầu tiên |

Chặng 3 và 4–5 chạy song song được. Chặng 4 có thể bắt đầu ngay khi chủ trả lời, vì chỉ sửa tài liệu. Chặng 6 không được bật gửi thật trước khi chặng 5 xong.

## 7. Rủi ro và câu hỏi cho chủ

| Rủi ro | Giảm bằng |
|---|---|
| Bật gửi khi phễu chưa sẵn: đơn ghi sổ thẳng | dòng 6 của cổng quyết định; S020-446 kiểm bút toán bằng 0 trước khi đóng ngày |
| Khách mơ hồ bị kiểm **sau** cổng ngày: đơn nợ vào sổ sai người | thứ tự ở §4.6; S020-433 và -022, -023 cùng sửa một tệp nên làm nối tiếp |
| Thêm tiền tố mà quên luật giữ: đơn COD vẫn lọt | ca kiểm riêng ở S020-433 |
| Gỡ Open POS làm hỏng kênh chat hoặc đổi chi nhánh | thứ tự PR §4.9; test kênh chat |
| Ngày không ai đóng: chứng từ CRM nằm chờ mãi | màn cuối ngày của lane 3 và lane 5 hiện số đang chờ và ngày chưa đóng |
| Hai nguồn trừ chung một kho | chi nhánh hoặc kho riêng cho CRM ở S2 |
| Phạm vi việc ở open-ketoan chạm tệp đang có người giữ | thoả thuận theo `CLAIMS.md` của repo đó trước khi viết mã |

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q020-L4-1 | Duyệt ADR mới: CRM được nộp phiếu bán, phiếu trả, phiếu thu của chính mình; vẫn không định khoản, không đóng ngày, không ghi sổ? | **Duyệt.** Canon hiện cấm, nên thiếu bước này thì không viết được mã nộp |
| Q020-L4-2 | Đơn COD và phiếu thu của CRM có **chờ đóng ngày** không? Luật quầy đang ghi ngay | **Chờ.** Nếu ghi ngay thì gần như mọi đơn CRM đi vòng qua phễu. Công nợ ở Kế toán chậm tới lúc đóng ngày |
| Q020-L4-3 | Mốc ngày bán (hỏi chung với lane 5, thay Q020-L5-8 và Q020-L5-9)? | **Ngày bàn giao hàng**, cắt 00:00 giờ Việt Nam hoặc theo chi nhánh; tiền theo ngày thu |
| Q020-L4-4 | Khi có cả Kiot, CRM dùng chi nhánh / kho riêng hay chung với cửa hàng? | **Riêng.** Dùng chung thì ký chung ngày và dễ bán hụt. Shop chỉ có CRM và Kế toán thì dùng chi nhánh thật |
| Q020-L4-5 | Đọc tồn bằng đường đang có (`/inventory/items`) trước, hay chờ đường theo chuẩn? | **Đường đang có trước**, ghi rõ là tồn sổ |
| Q020-L4-6 | Phí giao hàng khách trả: thu hộ cho hãng hay doanh thu của shop? | **Thu hộ, theo cách Kiot** (phiếu thu cộng phiếu kế toán lý do `POS-SHIP-THU-HO`). Cách này cần thêm loại `manual_journal` vào ADR; đợt đầu có thể chỉ nhận đơn giá đã gồm phí giao |
| Q020-L4-7 | Ai được giảm giá trên đơn? Hiện CRM không cho sửa giá | **Đợt đầu không giảm.** Khi mở thì quyền riêng và trần giảm |

**Chưa kiểm chứng:** năm lỗi ở §2.4 chưa tái hiện trên máy; mã Open POS chỉ có bản tham chiếu cục bộ; phản hồi đầy đủ của `GET /api/v1/inventory/items`; khoá API của Kế toán có giới hạn được theo loại chứng từ và chi nhánh tới mức nào; phiếu thu tới trước phiếu bán mới đọc trong mã, chưa chạy; `order_requests` ở máy thật có bao nhiêu đơn dở; dạng số máy Cake lưu so với mã đối tượng `0…` của Kiot.
