# LANE 2 — Bộ nối kênh: cổng thay được, mọi sự việc về đúng contact_id

<!-- [2027-01-01 01:16 AM  Johnny Chu - Chu Hoàng Anh] PHASE-020 — lane L2: hợp đồng kênh, đường tin về contact_id, mã kênh bán trên đơn, ma trận chức năng gửi / nhận và danh sách việc -->

> **Vị trí:** ba trụ của hệ sinh thái là Open Backend (nền, chuẩn, đồng bộ, quyền), Open Kiot (bán hàng, hàng hoá) và Open-Kế toán (sổ cái, công nợ). Open CRM (repo open-cake, dưới đây gọi là Cake) đứng trên các trụ đó, làm chủ `contact_id`, danh tính kênh, hội thoại, sổ chạm khách và **đơn bán của CRM**. Đơn này nộp thẳng cho Open-Kế toán, song song với đơn của Open Kiot (chủ chốt 2027-01-01). Bộ nối kênh là hạ tầng của ứng dụng đó.
> **Phạm vi:** kết nối tài khoản kênh (F01-01…F01-29) và gửi / nhận trên kênh (F02-nn). Kernel khách hàng và bộ phân giải danh tính thuộc lane L0 (tệp `05-LANE-0-TRUC-CONTACT-360.md` cùng thư mục). Lọc, tìm, gộp hộp thư (F01-30 trở đi), nhãn, chiến dịch và trải nghiệm chat thuộc lane L3.
> **Nối tiếp:** [PHASE-006](../PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) · [PHASE-007 S007-3, S007-6](../PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/README.md) · [PHASE-008](../PHASE-008-FACEBOOK-PAGE-COMMENT/README.md) · [PHASE-009](../PHASE-009-FACEBOOK-CA-NHAN-NHOM/README.md) · [PHASE-011 S011-2](../PHASE-011-GUI-HANG-LOAT-SEND-GUARD/README.md) · [25-KET-NOI-KENH](../../architecture/25-KET-NOI-KENH.md).
> **Mốc mã đã đọc:** open-cake `a073c73`; lõi Open Backend `v0.9.18` (Cake đang ghim `v0.9.7`); máy kết nối ở repo công khai [zalo-hub](https://github.com/hoanganh8389/zalo-hub) `01b3b1d`. `zalo-hub:đường/dẫn` là tệp của repo đó. Phần Hub chỉ nói ở mức hợp đồng.
> **Bậc kết nối:** S0 là Cake một mình · S1 là Cake → Open-Kế toán (đường chính) · S2 là Cake và Kiot cùng nối Kế toán, mỗi đơn một nguồn. Cách đánh bậc này thay bảng bậc của handoff.
> **Quy ước:** tên mới ghi *(đề xuất)*. Lane này không chạy test; mức điểm dựa trên đọc mã và đọc test.

## 1. Kết luận của lane

1. Cổng kênh là hạ tầng thay được. Thứ phải bền là hai hợp đồng (`bizcity_touch@1` đưa sự việc vào, `bizcity_channel_command@1` đưa lệnh ra) và luật: mỗi sự việc về đúng một `contact_id`, một dòng sổ, một bằng chứng.
2. Khuôn ký của Cake đã trùng khuôn của Open Backend, nhưng Cake tự viết lại phần kiểm chữ ký, xếp hàng và chống lặp. Lane này đưa các phần đó về hàm của lõi (§4.1), không dựng khung riêng.
3. Zalo cá nhân và Messenger cá nhân đã đi chung một cửa `submitTouchIn`. Tuy vậy tên kênh còn viết cứng ở 13 tệp mã và 2 ràng buộc CSDL, nên thêm một kênh vẫn phải sửa kernel (§4.5).
4. Đường **chữ** hai chiều qua Tự cài có mã ở cả hai đầu, nhưng mỗi đầu mới test với đầu kia **giả**. Không tìm thấy bằng chứng tin thật nào đi vào hoặc ra open-cake. **Fanpage chưa nối**: `cake.comment.reply` trả 501.
5. **Dữ liệu kênh đang mất hoặc sai trước khi tới hồ sơ khách:** ảnh / tệp khách gửi không được lưu; tệp shop gửi bị bỏ mà vẫn báo "đã gửi"; "chưa rõ" bị báo thành "đã gửi" hoặc "lỗi"; hết phiên vẫn hiện "đã kết nối".
6. **Làm trước:** hợp đồng 0.3 → lưu và xem được ảnh / tệp → trạng thái gửi đúng sự thật → báo hết phiên và năng lực → gửi bền → 20 tin vào / 20 tin ra trên số thật → bộ kiểm chuẩn để cắm kênh mới.
7. **Đơn từ hội thoại phải mang mã kênh bán.** Kế toán và Kiot đã dùng chung 14 mã (`ZALO`, `FACEBOOK_CT`, `HOTLINE`…). Cake dùng lại đúng các mã đó, đặt theo tài khoản kênh và chụp vào đơn lúc xác nhận (§4.9).
8. Zalo và Messenger cá nhân là kết nối **không chính thức**: cần cảnh báo, công tắc và trần gửi. Đường chính thức là Fanpage và Zalo OA. Đề xuất không làm proxy theo tài khoản.

## 2. Hiện trạng đo được

### 2.1 Tin đi tới đâu, theo kênh và cách nối

| Kênh · cách nối | Tin vào | Tin ra | Khúc mới chạy với bản giả | Bằng chứng chạy thật |
|---|---|---|---|---|
| Zalo cá nhân · Tự cài | Đủ mã: `zalo-hub:src/connector/accounts.ts:22-30` → `src/connector/cake-sink.ts:29-46` → `apps/api/src/care/ingress.ts:46` → `packages/care-kernel/src/submit-touch.ts` | Chữ: `apps/api/src/care/send.ts:107-131` → `zalo-hub:src/connector/server.ts:88-90` → `src/channel/command-ops.ts:38-59`. Tệp đứt ở máy kết nối | Cake: máy chủ HTTP giả (`channel-link.http.test.ts`). Máy kết nối: API Zalo giả (`connector.test.ts`) | Không tìm thấy. Việc "20 vào / 20 ra trên số thật" (S018-10 **của zalo-hub**) còn ☐ |
| Zalo cá nhân · Hub | Cell phát touch, Hub chuyển, Cake nhận bằng khoá Hub | Cake gọi Hub (`send.ts:43-54`), Cell nhận (`zalo-hub:src/wp-surface/routes/channel-commands.ts:53-90`) | Hub giả (`send.http.test.ts`) | Hub đã merge phần chuyển tin (2026-11-26); không tìm thấy bằng chứng một lượt chạy tới Cake |
| Messenger cá nhân · Tự cài | `zalo-hub:src/connector/fb.ts:25-48`, chỉ 1-1 | Chữ 1-1, cả hội thoại mã hoá đầu cuối (`src/facebook/fb-outbound.ts:30-69`) | Bridge giả (`connector-fb.test.ts`) | Đăng nhập thật và tin **vào** thật ngày 2026-11-26, nhưng qua đường plugin WordPress, **không phải** open-cake |
| Messenger cá nhân · Hub | Như trên, qua Hub | Như trên, qua Hub | Như trên | Không tìm thấy với open-cake |
| Fanpage · Hub | Chưa có. zalo-hub đọc được webhook Page (`src/channel-hook/fb-webhook-parse.ts:53`) nhưng phục vụ trợ lý, không phát `bizcity_touch@1` (đã tìm chuỗi này trong toàn bộ `src/`) | Lệnh `comment.*` bị từ chối (`channel-commands.ts:88`) | Kernel test bằng sự kiện tự dựng (`packages/care-kernel/test/scenarios.ts:50-74`) | Không |
| Fanpage · Tự cài | Không có (`apps/api/src/care/channel-link.ts:93` từ chối) | Không có | — | Không |

### 2.2 Lỗi và khoảng trống tìm thấy khi đọc mã

Nhóm **mất hoặc nhân đôi dữ liệu trên đường về `contact_id`**:

| # | Mã đang làm gì | Hậu quả | Việc |
|---|---|---|---|
| 1 | Kernel ghi tin mà không truyền `attachments` (`submit-touch.ts:101-105`); kho PG không ghi cột này (`apps/api/src/care/pg-care-repo.ts:125-129`) | Khách gửi ảnh, nhân viên thấy bong bóng rỗng. Bản gốc còn trong `touch_events.payload` nên khôi phục được, miễn là đường dẫn chưa hết hạn | S020-202 |
| 2 | Video được đọc ra (`zalo-hub:src/zalo/zalo-message-parser.ts:46`) nhưng hàm dựng touch không đưa vào `attachments` (`src/hub-sink/bizcity-touch.ts`, `buildBizcityTouch`) | Video của khách không vào Cake | S020-201, S020-207 |
| 3 | Tài khoản chưa có ở Cake thì cổng nhận trả 409 (`packages/contracts/src/base/errors.ts:35`); máy kết nối coi 4xx khác 408 / 429 là chết hẳn (`cake-sink.ts:45`) | Tin tới giữa lúc quét QR xong và lúc bấm hoàn tất bị bỏ | S020-214 |
| 4 | Tin chủ gõ trên điện thoại cho người chưa có hội thoại bị từ chối `CONFLICT` (`submit-touch.ts:64`) | Mất tin mở đầu; mất lịch sử có tin đầu là tin ra | S020-215 |
| 5 | Khoá chống lặp là `(source, docKey)` (`submit-touch.ts:13`); đổi Tự cài ↔ Hub làm `source` đổi | Phát lại cùng tin qua đường mới cộng thêm một dòng sổ | S020-228 |
| 6 | Cùng khoá, cùng `version` nhưng nội dung khác vẫn trả `unchanged` (`submit-touch.ts:14-17`), không so băm | Cổng dựng khoá sai sẽ mất tin âm thầm. Lõi có luật cho ca này: cùng khoá khác băm là xung đột, phải cách ly (`inboxDecision`) | S020-237 |
| 7 | `reaction.added` tạo dòng sổ kèm một tin rỗng; danh sách tin luôn trả `reaction: null` (`apps/api/src/care/inbox.ts:103`) | Không thấy cảm xúc của khách, thêm bong bóng trống | S020-217 |
| 8 | Tra tài khoản theo `externalAccountId + kind`, không kèm `channel` (`ingress.ts:61`, `submit-touch.ts:43`), trong khi CSDL duy nhất theo `(tenant, channel, external_account_id)` | Hai kênh cá nhân có mã trùng nhau sẽ lẫn tài khoản. Hiện khó xảy ra, nhưng là bẫy khi thêm kênh | S020-221 |

Nhóm **trạng thái không đúng sự thật**:

| # | Mã đang làm gì | Hậu quả | Việc |
|---|---|---|---|
| 9 | `sendLight` chỉ gửi `text`, không đọc `attachments` (`command-ops.ts:38-54`), trong khi Cake cho Zalo gửi tệp (`apps/api/src/storage/attach.ts:16`) | Mất tệp mà vẫn báo `sent` | S020-205 |
| 10 | Messenger hết giờ trả `delivery: "unknown"` kèm `ok: true` (`fb-outbound.ts:58-62`); `sendFb` chỉ xem `ok` nên báo `sent` (`connector/fb.ts`, cuối hàm). Cell đầy đủ cũng vậy (`channel-commands.ts:47`) | "Chưa rõ" thành "đã gửi", trái R-CAKE-SEND-2 | S020-206 |
| 11 | Zalo lỗi sau khi đã gọi: báo `failed` và nhả khoá chống trùng (`command-ops.ts:55-57`) | Nhân viên bấm gửi lại, khách có thể nhận hai tin (G06, G11) | S020-206 |
| 12 | Phiên chết chỉ đổi trạng thái tại chỗ (`accounts.ts:44`); không nơi nào phát `account.status`. Kernel nhận loại này cũng không làm gì (`submit-touch.ts`, nhánh `!kind`) | Cake vẫn hiện "đã kết nối" (G04) | S020-208, S020-209 |
| 13 | `cake.message.send` gọi HTTP (hạn 8 giây) **trước** khi giao dịch commit (`send.ts:122-127`) | Giao dịch lỗi sau khi Hub nhận: khách có tin, Cake không có. Báo giao về sớm hơn commit sẽ không tìm thấy tin và mất | S020-211 |
| 14 | Hub trả 202 rồi im: tin đứng ở "đang gửi" mãi; `apps/api/src/loops.ts:20-27` không có vòng dọn | Trái canon "hết giờ chờ = chưa rõ" | S020-212 |
| 15 | Máy kết nối dừng sau khi giữ khoá mà chưa chốt: lần sau gặp `in_progress` và thoát im lặng (`command-ops.ts:45`) | Như dòng 14 | S020-213 |
| 16 | Thu hồi tin cũ, thả cảm xúc hỏng, tìm SĐT không ra: máy kết nối chỉ ghi log (`command-ops.ts:71,108`) | Nhân viên không biết việc đã hỏng | S020-216 |
| 17 | "Gửi lại" ở tin "chưa rõ" gửi ngay bằng khoá mới, không hỏi (`apps/web/src/screens/InboxChat.tsx:61,123`) | Dễ gửi kép do người bấm | S020-212 |

Nhóm **cấu hình và giao diện**:

| # | Mã đang làm gì | Hậu quả | Việc |
|---|---|---|---|
| 18 | Cột `channel_accounts.capabilities` không được ghi hay đọc; `CAN_ATTACH` viết cứng; nút tin nhắn không xét kênh (`message-actions.tsx:20-26`) | Nút bấm được mà kênh không làm được | S020-210 |
| 19 | Bong bóng ảnh chỉ vẽ biểu tượng, thẻ tệp luôn ghi "PDF", không có liên kết (`InboxChat.tsx:47-59`); ô soạn luôn gửi `attachments: []` (`:105`) | Chưa xem hay gửi được tệp | S020-204 |
| 20 | Lệnh không mang loại hội thoại: máy kết nối hỏi danh sách nhóm mỗi lần gửi, lỗi thì coi là 1-1 (`command-ops.ts:32-35`) | Thêm một lời gọi Zalo mỗi tin; tin nhóm có thể gửi sai loại | S020-201, S020-207 |
| 21 | Đăng nhập lại cùng ô nhưng quét số khác: `connect-finish` tra theo UID mới (`channel-link.ts:109-112`) | Sinh tài khoản kênh thứ hai cùng `cell_ref`; lệnh của số cũ đi bằng số mới | S020-229 |
| 22 | Chưa có Send Guard: hai lý do `CAKE_SEND_CAP_*` khai ở `packages/contracts/src/cake/actions.ts:70` nhưng không mã nào phát ra. Cửa sổ 24 giờ chỉ kiểm khi `window_until` có giá trị (`send.ts:113`) | Gửi không trần; Page chưa có mốc thì được gửi | S011-2, S020-233 |

### 2.3 Handoff và tài liệu cũ lệch với mã

| Nguồn nói | Mã cho thấy |
|---|---|
| Handoff: phase 009 chưa đóng | Đúng, nhưng đã có mã: máy kết nối nhận `facebook_personal`, Cake có màn đăng nhập nhiều bước và cảnh báo rủi ro (`channel-setup/FbStep.tsx:44`). Checklist PHASE-009 còn ☐ cả S009-1 và S009-4 |
| [25-KET-NOI-KENH](../../architecture/25-KET-NOI-KENH.md): image `connector` chờ duyệt | Đã merge ở zalo-hub; `docker-compose.yml:74-91` đã dùng |
| 25-KET-NOI-KENH, D-KN-7: máy kết nối gọn "đủ năng lực kênh" | Bản gọn chỉ có 6 thao tác Zalo và 2 thao tác Messenger (`connector/server.ts:75-102`) |
| PHASE-006: S006-5 (Hub) ☐ | Hub đã có mã chuyển tin; cần một lượt chạy thật rồi mới đổi trạng thái |
| PHASE-018, D-STOR-3: đường dẫn ký 10 phút | Mã đặt 15 phút (`storage/attach.ts:17`) |

### 2.4 Ba kênh × bốn cổng

☑ đạt · ◐ có mã, chưa có bằng chứng thật · ☐ chưa có mã. Cổng 3 và 4 không nhận bằng chứng từ bản giả. **Chưa ô nào đạt.**

| Kênh | Cổng 1 | Cổng 2 | Cổng 3 | Cổng 4 |
|---|---|---|---|---|
| Zalo cá nhân | ◐ QR và nối lại có mã và test giả. Thiếu: báo hết phiên (lỗi 12), chặn quét nhầm số (21) | ◐ chữ có test giả. Ảnh / tệp hỏng cả hai chiều (1, 9, 19) | ◐ danh bạ, chống lặp, quyền có test. Lịch sử cũ chưa có mã; mã người dùng giữa hai số chưa đo | ☐ chưa có lượt chạy thật |
| Fanpage | ☐ S008-1, S008-6 | ☐ kernel sẵn, Cell chưa phát, bình luận trả 501 | ☐ nguồn quảng cáo chưa có trong hợp đồng; cửa sổ 24 giờ có một phần | ☐ |
| Messenger cá nhân | ◐ test giả; đăng nhập thật đã thành công một lần qua đường khác | ◐ chữ 1-1, test giả; "chưa rõ" bị báo sai (10) | ☐ báo hết phiên, tệp, lịch sử đều chưa có | ☐ chủ chưa xác nhận dùng phương thức này lâu dài (Q020-L2-1) |

## 3. Ma trận chức năng

Thứ tự theo việc nhân viên cần khi đang chat: **A** thiếu thì không chat bán hàng được, **B** giúp làm nhanh và chắc hơn, **C** là phụ. Mức 60 ở đây nghĩa là API thật và PostgreSQL thật, còn đầu kênh là giả. Tên mô-đun lõi viết gọn: **sync-wire**, **peer-delivery**, **notify**, **settings**, **secrets**, **actions**, **file-links**, **file-links-upload**, **security/system-scope** đều nằm dưới `@bizcity/platform/core/`. "—" nghĩa là không cần, hoặc đã tìm trong `packages/platform/src/core` của lõi mà không thấy. Cột "Khi nối" chủ yếu ghi phần Hub kênh; các bậc S1–S2 không đổi cách gửi / nhận tin, chỉ thêm mã kênh trên đơn (§4.9) và dẫn lại sự việc theo §3.3.

### 3.1 Kết nối tài khoản

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S2 / Hub) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F01-01 | A · Chọn cách nối của đơn vị: Tự cài hoặc Hub | `cake.channel-link.set` · `care/channel-link.ts:76-91` | — | KEEP | Mặc định Tự cài khi cài bằng compose | Đổi sang Hub ở Cài đặt | S007-6 | 60 · `channel-link.http.test.ts:79` |
| F01-02 | A · Sinh, đổi, thu khoá nối; khoá cũ hết hiệu lực | `channel-link.ts:32-38,60-63`, tự niêm phong | `secretsFor` · secrets (có từ 0.9.7) | ADAPT (đưa về kho bí mật của lõi, cùng lane L1) | Khoá niêm phong trong CSDL Cake | Hub dùng khoá của site | S020-237 | 60 · `channel-link.http.test.ts:106` |
| F01-03 | A · Cấp sẵn khoá cho máy kết nối lúc cài | `apps/api/src/connector-link.ts` | — | KEEP | Chạy lại không đổi khoá | Đơn vị chọn Hub thì không đụng | — | 60 · `connector-link.test.ts:26,45` |
| F01-04 | A · Kiểm máy kết nối còn sống | `cake.channel-link.test` · `channel-link.ts:123-130` | — | KEEP | Gọi `/health` | Hub có kiểm riêng | — | 60 · `channel-link.http.test.ts:79` |
| F01-05 | A · Thêm số Zalo bằng mã QR, tạo lại mã khi hết hạn | `cake.channel.connect-start/-status/-finish` · `channel-link.ts:92-115` | — | KEEP | Máy kết nối giữ phiên, Cake giữ `cell_ref` | Xem F01-08 | S007-6 | 60 · `channel-link.http.test.ts:118` |
| F01-06 | A · Đăng nhập Messenger nhiều bước (mật khẩu, mã, duyệt trên máy khác) | `cake.channel.fb-login` · `channel-link.ts:117-122` | — | KEEP | Mật khẩu đi qua, không lưu, không log | Như nhau | S009-1 | 60 · `channel-link.http.test.ts:142` |
| F01-07 | A · Nối Fanpage: đăng nhập Meta, chọn Page, cấp quyền | Không có; `channel-link.ts:93` từ chối | — | BUILD (ở Cell / Hub) | Cần ứng dụng Meta của người cài (Q020-L2-2) | Hub giữ ứng dụng Meta và khoá Page | S008-1, S008-6 | 0 |
| F01-08 | B · Nối số ngay trong Cake khi đơn vị dùng Hub | Trả lỗi rõ ràng · `channel-link.ts:43` | — | BLOCKED (chờ hợp đồng QR của Hub) | Không cần | Tới lúc đó quét ở trang của Hub | S020-230 | 0 |
| F01-09 | A · Phát hiện hết phiên hoặc bị nền tảng giữ, báo người trực | Hợp đồng có `account.status`, kernel bỏ qua | `sendNotification` · notify | BUILD | Máy kết nối báo, Cake đổi trạng thái | Hub chuyển cùng sự kiện | S020-208, S020-209 | 20 |
| F01-10 | A · Đăng nhập lại tại chỗ, đúng tài khoản cũ | `connect-start` nhận `flowId` · `channel-link.ts:95` | — | ADAPT | Quét lại trên cùng ô | Như nhau | S020-209, S020-229 | 20 · chưa chặn quét nhầm số |
| F01-11 | A · Tự nối lại khi rớt mạng, giãn nhịp khi phiên khác giữ | `zalo-hub:src/zalo/zalo-listener.ts:21-25,78-103` | — | KEEP | Trong máy kết nối | Trong Cell | — | 40 · `zalo-listener.test.ts` của zalo-hub |
| F01-12 | A · Không mất tin giữa lúc đăng nhập xong và lúc hoàn tất | Đang mất (lỗi 3) | — | BUILD | Máy kết nối giữ và thử lại | Hub giữ hàng | S020-214 | 0 |
| F01-13 | A · Bảng tài khoản: kênh, trạng thái, lần thử, người trực | `cake.channel.list` · `inbox.ts:49-61` | — | ADAPT | Hiện trạng thái đã lưu, có thể sai (lỗi 12) | Như nhau | S020-209 | 40 · `scope.http.test.ts:53` phủ phần quyền xem |
| F01-14 | A · Gửi thử; chỉ báo "hai chiều" khi có tin ra và tin vào thật | `cake.channel.test` · `send.ts:30-37,132-145` | — | KEEP | Đủ | Như nhau | S006-6 | 60 · `send.http.test.ts:150,162` |
| F01-15 | A · Giao tài khoản cho người trực, người khác không thấy | `cake.channel.members-set` · `members.ts:22-33` | `defineAction` · actions | KEEP | Đủ | Không đổi | — | 60 · `scope.http.test.ts:60,106` |
| F01-16 | A · Khai báo năng lực theo tài khoản, nút hiện kèm lý do | Cột có, không dùng · `db/migrations/0101_care_kernel.sql` | — | BUILD | Máy kết nối khai | Cell khai cùng khuôn | S020-201, S020-208, S020-210 | 20 |
| F01-17 | A · Nhiều tài khoản cùng kênh, không lẫn hội thoại, đúng phạm vi danh tính | `submit-touch.ts:61`; `SCOPE_RULE` · `packages/contracts/src/cake/channel.ts:35-47` | — | KEEP (resolver ở L0) | Không ghép theo tên | Như nhau | S020-232 | 40 · `scenarios.ts:50-74`; chưa có ca hai số Zalo cùng một khách (G02) |
| F01-18 | B · Tạm dừng / bật lại một tài khoản mà không mất phiên | Không có action (đã liệt kê mọi `cake.channel.*`) | — | BUILD | Công tắc trên thẻ tài khoản | Áp cả hai cách nối | S020-229 | 0 |
| F01-19 | B · Gỡ tài khoản, xoá phiên, giữ lịch sử và danh tính khách | Không có; máy kết nối cũng không có đường xoá | — | BUILD | Hội thoại cũ còn đọc được | Hub thu hồi phiên | S020-229 | 0 |
| F01-20 | A · Cảnh báo rủi ro kết nối không chính thức, ghi lại người đồng ý | Messenger có · `FbStep.tsx:44`; Zalo không có | — | ADAPT | Hiện ở bước đăng nhập | Như nhau | S009-4, S020-231 | 20 |
| F01-21 | B · Cắm thêm hoặc thay một cổng kênh mà kernel không đổi | Hai cổng chung hợp đồng, tên kênh còn viết cứng (§4.5) | `verifySignature`, `inboxDecision` · sync-wire | BUILD | Bộ kiểm chuẩn chạy tại chỗ | Hub dùng cùng bộ kiểm | S020-221, S020-222 | 20 |
| F01-22 | B · Zalo OA (đường chính thức) | Có trong danh sách kênh và phạm vi `oa:<id>`, không có bộ nối | — | DEFER (chờ Q020-L2-1) | Cần ứng dụng OA của doanh nghiệp | Hub có thể giữ ứng dụng chung | S020-235 | 0 |
| F01-23 | C · Proxy riêng cho từng tài khoản | Không có | — | DEFER (đề xuất không làm, §7.1) | — | — | — | 0 |
| F01-25 | A · Mỗi tài khoản kênh có một mã kênh bán, đơn từ hội thoại tự mang mã đó | Không có; bảng `order_requests` chưa có cột kênh (`db/migrations/0105_order_requests.sql:4-34`) | — | BUILD (danh mục mã lấy theo Kế toán, cột trên đơn với L4) | Đủ 14 mã sẵn có; báo cáo đơn theo kênh ngay trong Cake | Chứng từ mang `extra.retail.channel` | S020-238 | 0 |
| F01-24 | C · WhatsApp, Instagram, Telegram | Không có | — | DEFER (cắm theo §4.5 khi cần) | — | — | — | 0 |

### 3.2 Chat, ảnh, tệp

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S2 / Hub) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F02-01 | A · Nhận tin chữ, kiểm chữ ký, về đúng khách | `ingress.ts:26-35,46` → `submitTouchIn` | `verifySignature` · sync-wire (cùng khuôn `t=…,v1=…`, cùng 300 giây) | ADAPT (bỏ hàm kiểm tự viết) | Máy kết nối gửi thẳng | Hub gửi, cùng chữ ký | S006-2, S020-237 | 60 · `inbox.http.test.ts:40` |
| F02-02 | A · Phát lại không tạo thêm tin hay dòng sổ | `submit-touch.ts:13-18` | `inboxDecision`, `bodyHash` · sync-wire | ADAPT (thêm so băm) | Đủ khi không đổi cách nối | Đổi cách nối: F02-24 | S020-237 | 60 · `scenarios.ts:80`, `inbox.http.test.ts:40` |
| F02-03 | A · Nhận ảnh và tệp, xem được ngay trong khung chat | Touch mang ảnh, Cake bỏ (lỗi 1, 19) | — (lõi có đường tải lên, chưa thấy đường tải về từ URL) | BUILD | Cake tải về kho tệp | Như nhau | S020-202, S020-203, S020-204 | 20 |
| F02-04 | A · Nhận thoại, video | Thoại đi dạng tệp `audio` rồi bị bỏ ở Cake; video bị bỏ từ máy kết nối | — | BUILD | Cần loại nội dung mới | Như nhau | S020-201, S020-202, S020-207 | 0 |
| F02-05 | A · Gửi tin chữ | `cake.message.send` · `send.ts:107-131` | `outboundChannel` · peer-delivery | ADAPT | Qua máy kết nối | Qua Hub, cùng lệnh | S006-3, S020-211 | 60 · `send.http.test.ts:76`, `channel-link.http.test.ts:95` |
| F02-06 | A · Gửi ảnh và tệp | Lệnh có tệp ký · `send.ts:115-124`; máy kết nối bỏ tệp; chưa có nút | `mintFileLink` · file-links | ADAPT | Máy kết nối tải tệp rồi gửi | Cell đầy đủ đã gửi được (`zalo-hub:src/wp-surface/routes/outbound.ts:155-163`) | S007-3, S020-204, S020-205, S020-207 | 40 · `send.http.test.ts:232`, chỉ tới Hub giả |
| F02-07 | A · Tải tệp lên trước khi gửi, chặn tệp nguy hiểm, không lưu trùng | `cake.file.upload` · `storage/files.ts`, `storage/sniff.ts` | `mountFileUploads`, `sniffUploadType` · file-links-upload | KEEP (xét chuyển về lõi ở S018-8) | Đĩa của app | R2 khi bật (S018-5) | S018-5, S018-8 | 60 · `files.http.test.ts:40,51` |
| F02-08 | A · Trạng thái đang gửi / đã gửi / lỗi / chưa rõ, chỉ tiến không lùi | `packages/care-kernel/src/send.ts:34`, `applyDelivery` | — | KEEP | Phía Cake đủ, máy kết nối báo sai (lỗi 10, 11) | Như nhau | S020-206 | 60 · `send.http.test.ts:76,118`, `scenarios.ts:165` |
| F02-09 | A · Đích sập: xếp hàng, gửi lại **cùng** khoá | `send.ts:59-95` | `outboundChannel` · peer-delivery | ADAPT | Đủ | Đủ | S020-211 | 60 · `send.http.test.ts:105,118` |
| F02-10 | A · Mất câu trả lời: không gửi kép, chuyển "chưa rõ", đối chiếu được | Thiếu nhánh "đích nhận rồi im" | `registerSystemScopeReason`, `withSystemScope` · security/system-scope; `leased` · `@bizcity/server` | BUILD | Hỏi máy kết nối theo khoá lệnh | Hỏi Hub, cùng lệnh | S020-206, S020-212, S020-213 | 20 |
| F02-11 | A · Người bấm gửi lại; tin "chưa rõ" phải hỏi trước | `InboxChat.tsx:61,123` | — | ADAPT | Có bước xác nhận | Như nhau | S020-212 | 20 |
| F02-12 | A · Tin chủ gõ trên điện thoại cũng về đúng khách | Có khi hội thoại đã tồn tại · `submit-touch.ts:63-65` | — | ADAPT | Máy kết nối phân biệt tin vọng của Cake | Như nhau | S020-215 | 40 · `scenarios.ts:180`; ca chưa có hội thoại đang bị từ chối |
| F02-13 | A · Trần gửi, giờ gửi, danh sách không nhận | Chỉ có lý do lỗi, chưa có luật | `getSetting` · settings | BUILD | Chặn trong kernel, trước khi ghi lệnh | Hub có trần riêng thì lấy trần thấp hơn | S011-2, S011-4 | 20 |
| F02-14 | A · Tin nhắn nhanh | `composer-panels.tsx:20-24`, bản ghi `cake.quick_reply` | — | KEEP (trải nghiệm ở L3) | Đủ | Không đổi | — | 20 · có mã, chưa thấy test của bảng chọn |
| F02-15 | A · Trả lời trích dẫn đúng câu khách hỏi | Hiện trích dẫn đã có; gửi thì luôn `null` (`send.ts:122`) | — | BUILD | Zalo cần dữ liệu gốc của tin được trích; Messenger đã nhận tham số | Như nhau | S020-219 | 20 · phần hiện: `inbox.http.test.ts:140` |
| F02-16 | A · Tìm người theo số điện thoại rồi mở hồ sơ | `cake.contact.find` · `channel-ops.ts:57` | — | ADAPT | Không tìm thấy thì chưa báo về | Như nhau | S020-216 | 60 · `send.http.test.ts:191` |
| F02-17 | B · Đồng bộ danh bạ và nhóm về danh tính `asserted` | `cake.directory.sync` · `channel-ops.ts:56` | — | KEEP | Zalo, một lần mỗi ngày, không lấy SĐT | Như nhau | — | 60 · `send.http.test.ts:191`, `scenarios.ts:217` |
| F02-18 | B · Tin nhóm: tên nhóm, người gửi từng tin, @nhắc | `thread.updated`, `InboxChat.tsx:34,113` | — | KEEP | Khách của hội thoại nhóm là người nhắn đầu tiên: L0 quyết | Như nhau | — | 60 · `inbox.http.test.ts:140` |
| F02-19 | B · Thu hồi tin của shop, có báo kết quả | `cake.message.revoke` · `channel-ops.ts:46-51` | — | ADAPT | Tin cũ không thu hồi được mà chưa báo | Messenger chưa hỗ trợ | S020-210, S020-216 | 40 · `send.http.test.ts:191`; nhánh hỏng chưa có |
| F02-20 | B · Thả và thấy cảm xúc | `cake.message.react` · `channel-ops.ts:52-55`; hiển thị luôn `null` | — | ADAPT | Thư viện Zalo có sự kiện, máy kết nối chưa nghe | Như nhau | S020-216, S020-217 | 20 |
| F02-21 | B · Khách thu hồi tin; khách đã nhận, đã xem | Kernel xử lý được; không cổng nào phát | — | BUILD | Như F02-20 | Page có báo đã xem | S020-216 | 20 · `scenarios.ts:165,238` |
| F02-22 | B · Kho ảnh và tệp của một khách, mở từ Contact 360 | Không có; bảng `files` và cột `attachments` đã có | — | BUILD | Đọc từ tin của mọi hội thoại thuộc khách | Không đổi | S020-224 | 0 |
| F02-23 | B · Đánh dấu một tin quan trọng (địa chỉ, số đo, thoả thuận) lên hồ sơ khách | Không có | — | BUILD (màn hình với L3, dòng sổ với L0) | Dữ liệu của Cake, không cần kênh | Đơn bán của Cake dẫn lại được tin | S020-223 | 0 |
| F02-24 | B · Đổi Tự cài ↔ Hub không nhân đôi lịch sử | Lỗi 5 | — | BUILD | Khoá chống lặp theo tài khoản và mã tin | Cần khi nối lại | S020-228 | 0 |
| F02-25 | B · Lấy lịch sử chat cũ khi mới nối | `history.sync` có trong hợp đồng, không có action; máy kết nối từ chối | — | UNKNOWN (đo trước, S020-225) | Zalo 1-1 chưa rõ đọc được bao xa | Page đọc qua API chính thức | S020-225 | 0 |
| F02-26 | B · Đối soát: số tin ở cổng và ở Cake khớp nhau theo ngày | Không có | — | BUILD | So theo tài khoản và ngày | Hub so thêm một chặng | S020-227 | 0 |
| F02-27 | C · Báo đã xem lên kênh khi mở hội thoại | Lệnh có trong hợp đồng, không có action | — | BUILD (tắt mặc định) | Theo tài khoản | Như nhau | S020-226 | 20 |
| F02-28 | C · Album, video, @nhắc khi gửi, định dạng chữ | Không có | — | BUILD | Zalo làm được | Kênh khác ẩn nút | S020-218, S020-219 | 0 |
| F02-29 | C · Sticker, tin thoại, chuyển tiếp, danh thiếp | Không có | — | DEFER (đợt sau, theo nhu cầu đo được) | — | — | S020-220 | 0 |
| F02-30 | C · Gọi thoại, gọi video trong ứng dụng | Không có; kiểu công khai của `zca-js` 2.1.2 không có hàm gọi | — | BLOCKED (kênh không cho) | Mở số điện thoại để gọi, ghi cuộc gọi bằng tay vào sổ (`kind = call` đã có) | Tổng đài là việc khác | — | 0 |
| F02-31 | C · Quản trị nhóm, bình chọn, nhóm Facebook | Phạm vi `group:<id>` đã khai | — | DEFER (ngoài việc chăm sóc) | — | — | S009-2 | 0 |
| F02-32 | A · Nhận tin và bình luận Fanpage, có bài gốc | Kernel nhận được; Cell chưa phát | — | BUILD (Cell) | Theo Q020-L2-2 | Cell nhận webhook Meta | S008-1, S008-2, S008-5 | 20 · `inbox.http.test.ts:56`, `scenarios.ts:50` |
| F02-33 | A · Gửi tin Fanpage trong cửa sổ 24 giờ | `submit-touch.ts:85`, `send.ts:113`; thiếu mốc thì cho qua | — | BUILD (Cell), ADAPT (Cake) | Như trên | Cell báo lỗi cửa sổ của Meta | S008-3, S008-4, S020-233 | 20 |
| F02-34 | A · Trả lời bình luận công khai hoặc nhắn riêng; khách trả lời thì về **cùng** hồ sơ | Ghép bằng chứng có · `identity.ts:29-33`; action trả 501 | — | BUILD | Như trên | Nhắn riêng một lần, trong 7 ngày | S008-3, S008-4, S008-5 | 20 · `scenarios.ts:50-59`, `inbox.http.test.ts:105` |
| F02-35 | B · Ẩn, sửa, xoá bình luận | Không có thao tác trong hợp đồng | — | BUILD (quyền riêng, có xác nhận) | Như trên | Cell | S020-234 | 0 |
| F02-36 | B · Biết khách đến từ quảng cáo hay bài nào, lưu vào hồ sơ | `anchor` chỉ có bài và bình luận | — | BUILD | Như trên | Cell đọc nguồn từ sự kiện của Meta | S020-234 | 0 |

### 3.3 Mỗi loại sự việc ghi gì vào `contact_id`

Bảng này trả lời cho mọi dòng ở trên: ghi vào đâu, bằng chứng nào, đọc lại ở Contact 360 thế nào, Kiot và Kế toán dẫn ra sao. Luật sổ và resolver do L0 giữ.

| Sự việc từ kênh | Tìm `contact_id` bằng gì | Dòng sổ `touch_ledger` | Bằng chứng và dữ liệu đọc | Thấy ở Contact 360 | Ứng dụng khác tham chiếu |
|---|---|---|---|---|---|
| Khách nhắn (`message.received`) | Danh tính `(kênh, phạm vi, mã)`; chưa có thì tạo khách mới, danh tính `asserted` | `message`, chiều vào, +1 | `touch_events` giữ bản gốc; `messages` để hiện | Dòng thời gian, mọi kênh | `contact_id` + `touch_id`; đơn bán giữ `conversation_id`; chứng từ gửi Kế toán chỉ mang mã kênh (§4.9) |
| Shop gửi từ Cake | Hội thoại đã có khách | `message`, chiều ra, +1, ghi lúc bấm gửi | `channel_commands` và bằng chứng của action (ai gửi) | Có, kèm người gửi | Như trên |
| Chủ gõ trên điện thoại (`message.sent`) | Hội thoại; chưa có thì danh tính của người nhận *(đề xuất S020-215)* | `message`, chiều ra, +1 | `touch_events`; không biết nhân viên nào | Có, ghi "gửi từ điện thoại" | Như trên |
| Báo giao, đã nhận, đã xem | Theo `hints.commandKey` rồi mã tin | **Không** thêm dòng | Đổi `messages.delivery` | Trạng thái trên tin | — |
| Ảnh, tệp, thoại, video | Theo tin chứa nó | Không thêm dòng ngoài tin | `messages.attachments` + `files` có băm nội dung *(S020-202, 203)* | Kho tệp của khách *(S020-224)* | `file_id`; tệp dùng lại được khi lập chứng từ |
| Bình luận Page | Danh tính `facebook_comment`, phạm vi `comment:<page>` | `comment`, vào hoặc ra | `anchor` giữ bài và bình luận | Có, kèm bài gốc | Nguồn khách theo bài viết |
| Khách trả lời tin nhắn riêng | Bằng chứng `fb_private_reply` ⇒ **ghép vào khách của bình luận** | `message`, chiều vào | `proof.eventId` trỏ sự kiện làm chứng | Bình luận và tin Page chung một hồ sơ | — |
| Cảm xúc | Người thả | `reaction`, +1 | `messages.reactions` *(đề xuất S020-217)*, không tạo tin rỗng | Trên tin | — |
| Thu hồi | Theo tin | Không đảo dòng (khách đã nhắn thật) | Xoá nội dung, ghi giờ thu hồi | "Đã thu hồi" | — |
| Danh bạ kênh | Tạo hoặc cập nhật danh tính `asserted` | Không thêm dòng, không thông báo | `contact_identities` | Tên, ảnh theo kênh | — |
| Tìm theo SĐT thấy người | SĐT đã xác minh ⇒ ghép `proven_phone` | Không thêm dòng | `proof.kind = phone` | Thêm một kênh vào hồ sơ | Khách bên Kiot và đối tượng bên Kế toán ánh xạ với `contact_id` theo hợp đồng của lane L0 / L4, không theo tên |

**Ba luật để không mất và không trùng** (đưa vào bộ kiểm chuẩn §4.5):

1. Cổng chỉ xoá một touch khỏi hàng chờ khi Cake trả `accepted` hoặc `unchanged`. Touch bị từ chối vĩnh viễn phải nằm trong danh sách "không vào được" mà quản trị nhìn thấy.
2. Một tin của kênh có đúng một khoá, không phụ thuộc đường đi: `(đơn vị, docKey, version)` *(đề xuất, thay cho `(source, docKey, version)`)*. Cùng khoá mà khác băm là xung đột, không được coi là phát lại.
3. Cake lưu bản gốc trước khi phân loại. Loại sự việc lạ vẫn được giữ trong `touch_events`, không báo lỗi làm cổng kẹt.

## 4. Thiết kế

### 4.1 Đi theo khuôn có sẵn của Open Backend — S020-237

Mã dưới đây ở lõi `v0.9.18`; đường dẫn tính từ `packages/platform/src/core/`.

| Việc | Lõi đã có | Cake đang tự làm | Quyết định |
|---|---|---|---|
| Chữ ký thân | `signHmac`, `verifySignature` (`sync-wire.ts:14,147`): `t=<giây>,v1=<hex>`, lệch tối đa 300 giây, hai khoá song song khi xoay, danh sách khoá đã thu | `ingress.ts:26-35` và `signBody` ở `orders/clients.ts`, cùng khuôn | **REUSE** hàm của lõi, giữ nguyên tên header hiện có để cổng không phải đổi. Đổi khoá có thời gian chồng nhau thay vì khoá cũ chết ngay |
| Trùng hay xung đột | `inboxDecision`, `bodyHash` (`sync-wire.ts:93,197`): cùng khoá cùng băm là trùng, khác băm là 409 | Chỉ so `version` | **ADAPT**: kernel lưu băm phần nội dung bền (bỏ `eventId`), cùng khoá khác băm ⇒ cách ly kèm lý do |
| Gửi ra ngoài | `outboundChannel` (`peer-delivery.ts:108`): nhận – gửi – chốt, không giao dịch nào mở khi gọi mạng, giãn nhịp, ngắt mạch | `send.ts:59-95` | **ADAPT** (§4.4) |
| Trung hoà bản thử | `egress.ts`: chế độ `neutral` chặn `fetch` ra ngoài ở bản staging | Dùng `fetch` nên được chặn sẵn | **REUSE**; thêm một ca kiểm: staging không gửi tin thật |
| Giữ khoá nối | `secretsFor` (`secrets.ts:225`) | `seal` / `open` riêng | **ADAPT**, làm cùng lane L1 |
| Báo người trực | `sendNotification` (`notify.ts:33`) | Chưa có | **REUSE** |
| Tham số trần gửi | `getSetting`, `setSetting` có phiên bản và người đổi (`settings.ts:392,450`) | Chưa có | **REUSE** ở S011-4 |

**Vì sao không gửi touch bằng `bizcity_sync@1`.** Hợp đồng đó dành cho hai **bản cài** trao đổi sự kiện nghiệp vụ, thân bắt buộc có mã đơn vị đích và loại sự kiện đã đăng ký. Cổng kênh không phải bản cài và không được biết đơn vị (touch cấm `tenantId`, `contactId`). Vì vậy giữ `bizcity_touch@1`, chỉ dùng chung hàm ký, băm, cách ly. Đơn từ Cake sang Open-Kế toán đi theo cửa nhận chứng từ của Kế toán, thuộc lane L4.

### 4.2 Hợp đồng kênh 0.3 *(đề xuất, chỉ thêm, không đổi nghĩa trường cũ)* — S020-201

Tệp: `packages/contracts/src/cake/{touch,channel-command,entities,actions}.ts` và hai tài liệu trong [docs/contracts](../../contracts/README.md). Khuôn hiện là `strict`, nên **Cake phải nhận được 0.3 trước khi cổng phát**.

| Chỗ | Thêm | Vì sao |
|---|---|---|
| `touch.content.type`, tệp đính kèm | `video`, `audio` | Lỗi 2 |
| `touch.account` (chỉ với `account.status`) | `{ status, reason, capabilities, observedAt }`; `status` dùng sáu giá trị của `channel_accounts` | Hết phiên và năng lực đi chung một sự kiện |
| `touch.type = command.updated` | `hints.commandKey`, `result: { status, errorCode }`, `status` là `done`, `failed` hoặc `unknown` | Thu hồi, cảm xúc, tìm SĐT có kết quả |
| `touch.thread.anchor.referral` | `{ source, adId, postId }` | Biết nguồn khách |
| `delivery.status` | Không đổi. Chốt nghĩa: `failed` = **chắc chắn** chưa tới kênh; mọi ca mơ hồ = `unknown` | Lỗi 10, 11 |
| `command.target.threadKind` | `dm`, `group_thread`, `comment_thread` | Lỗi 20 |
| `command.options.mentions` | Cùng khuôn với touch | F02-28 |
| `command.operation = command.status` | Hỏi kết quả theo `idempotencyKey`; cổng trả lại kết quả đã lưu, không gửi | F02-10 |
| `command.operation = comment.hide`, `comment.delete` | Quyền riêng | F02-35 |

### 4.3 Khai báo năng lực — S020-208, S020-210

Cổng khai, Cake lưu vào cột `channel_accounts.capabilities` đã có, trả trong `cake.channel.list`. *(Khuôn đề xuất)*:

```json
{ "schema": 1, "observedAt": "2027-01-01T08:00:00+07:00",
  "operations": {
    "message.send":   { "ok": true, "limits": { "textMax": 5000, "attachments": ["image", "file"], "maxFiles": 10 } },
    "message.revoke": { "ok": true },
    "reaction.add":   { "ok": false, "reason": "CHANNEL_UNSUPPORTED" } } }
```

Lý do là tập đóng để giao diện dịch được: `CHANNEL_UNSUPPORTED` (kênh không có), `CONNECTOR_UNSUPPORTED` (cổng chưa làm), `SESSION_EXPIRED`, `PERMISSION_MISSING`, `WINDOW_CLOSED`, `CAP_REACHED`.

- **Máy chủ quyết, giao diện chỉ hiện.** Một hàm `assertCapability(account, operation, content)` *(đề xuất, `apps/api/src/care/capability.ts`)* chạy trước khi ghi lệnh và thay `CAN_ATTACH`. Lỗi trả `VALIDATION_ERROR` với `reason: CAKE_CHANNEL_UNSUPPORTED` *(đề xuất)*.
- **Khi nào ẩn, khi nào mờ.** Kênh không bao giờ làm được thì ẩn nút. Tạm thời chưa làm được (hết phiên, hết cửa sổ, chạm trần) thì để nút mờ kèm lý do và cách sửa.
- **Chưa khai** (cổng cũ): chỉ cho gửi chữ. Không đoán.

Điều đang biết về từng kênh, dùng làm bản khai đầu tiên. ✔ có đường tới Cake · ◐ kênh hoặc Cell đầy đủ làm được, chưa nối tới Cake · ✘ không · ? chưa đo. Cột Zalo dựa trên kiểu công khai của `zca-js` 2.1.2 và `zalo-hub:src/wp-surface/zalo-actions.ts`. Cột Fanpage dựa trên hiểu biết chung về API Meta, **phải đối chiếu tài liệu Meta khi làm S008**.

| Năng lực | Zalo cá nhân | Messenger cá nhân | Fanpage |
|---|---|---|---|
| Gửi chữ | ✔ | ✔ chỉ 1-1 | ◐ (`fb-graph.ts:75`), khoảng 2 000 ký tự mỗi tin |
| Định dạng chữ | ◐ | ✘ | ✘ |
| Ảnh, tệp | ◐ Cell gửi được, bản gọn bỏ | ✘ cổng từ chối | ◐ |
| Album, video, thoại, sticker | ◐ album là từng ảnh | ✘ | ? |
| Trả lời trích dẫn | ◐ | ✔ ở cổng, Cake chưa gửi | ? |
| @nhắc khi gửi | ◐ trong nhóm | ✘ | ✘ |
| Thả cảm xúc | ✔ | ◐ bridge có sự kiện đến | ? |
| Thu hồi | ✔ tin mới | ? | ✘ |
| Chuyển tiếp, danh thiếp, bình chọn, ghim | ◐ | ✘ | ✘ |
| Gọi | ✘ | ✘ | ✘ |
| Đã gửi | ✔ | ✔ nhưng "chưa rõ" bị báo sai | ◐ |
| Đã nhận, đã xem | ◐ có sự kiện, cổng chưa nghe | ◐ | ◐ |
| Lịch sử cũ | ? có hàm cho nhóm; 1-1 chưa đo | ? | ◐ |
| Danh bạ, nhóm, tìm theo SĐT | ✔ | ✘ | ✘ |
| Bình luận: trả lời công khai, nhắn riêng, ẩn, xoá | ✘ | ✘ | ◐ |
| Nguồn quảng cáo, bài viết | ✘ | ✘ | ◐ |

### 4.4 Gửi bền và trạng thái — S020-206, S020-211, S020-212, S020-213

| Trạng thái tin | Nghĩa | Ai đặt | Đi tiếp |
|---|---|---|---|
| `accepted` | Cake đã ghi, chưa có kết quả từ kênh | Kernel, lúc bấm gửi | Mọi trạng thái dưới |
| `sent` | Kênh trả mã tin | Cổng | `delivered`, `read` |
| `delivered`, `read` | Khách đã nhận, đã xem | Cổng, nếu kênh có báo | `read` |
| `failed` | **Chắc chắn** chưa tới kênh | Cổng hoặc Cake (4xx, sai quyền, thiếu phiên) | Người bấm gửi lại, khoá mới |
| `unknown` | Có thể đã gửi | Cổng (hết giờ sau khi gọi), Cake (quá hạn chờ) | Kết quả muộn vẫn nâng lên `sent`; **không bao giờ tự gửi lại** |

1. **Gọi mạng ngoài giao dịch (S020-211).** `cake.message.send` chỉ ghi tin, dòng sổ, `channel_commands` và sự kiện `bizcity.cake.message.requested` rồi trả về. Khai một kênh bằng `outboundChannel` của lõi, dùng nhánh `deliver`. Nhánh này có ở 0.9.18, **không có** ở 0.9.7, nên phụ thuộc lane L1 nâng lõi. Bộ giao của lõi lo giữ chỗ, giãn nhịp, ngắt mạch và chống hai tiến trình cùng gửi. `channel_commands` giữ vai trò sổ lệnh; vòng `cake.channel-command-retry` được bỏ. Vòng của lõi chạy mỗi giây nên tin có thể đi trễ khoảng một giây; giao diện hiện "đang gửi" ngay.
2. **Dọn và đối chiếu (S020-212, 213).** Vòng nền tìm tin `accepted` quá 2 phút *(đề xuất)* và gửi `command.status`. Cổng đã lưu kết quả thì cập nhật; cổng xác nhận chưa từng nhận khoá đó thì `failed`; không hỏi được sau 10 phút thì `unknown`. Vòng này đọc mọi đơn vị nên phải dùng `withSystemScope` với lý do đăng ký riêng của Cake.
3. **Ở cổng.** Chỉ nhả khoá chống trùng khi lỗi xảy ra **trước** khi gọi kênh. Hết giờ hoặc đứt giữa chừng thì lưu `unknown` và giữ khoá. Khoá `processing` còn lại sau khi khởi động lại cũng chuyển `unknown`.
4. **Gửi lại.** Tin `failed` gửi lại ngay. Tin `unknown` mở hộp hỏi: "Có thể khách đã nhận. Mở ứng dụng kênh kiểm trước khi gửi lại."

### 4.5 Thêm hoặc thay một kênh: cần làm gì — S020-221, S020-222

**Hiện trạng:** cửa vào, sổ, danh tính, hàng lệnh đã chung cho mọi kênh. Tên kênh còn viết cứng ở các chỗ sau:

| Luật theo kênh | Đang nằm ở | Đưa về hồ sơ kênh |
|---|---|---|
| Danh sách kênh, kênh có tài khoản, phạm vi danh tính | `contracts/src/cake/channel.ts:21-47` và hai `CHECK` trong `db/migrations/0101_care_kernel.sql:41,59` | `id`, `accountKind`, `scopeRule` |
| Cửa sổ 24 giờ | `submit-touch.ts:85`, `send.ts:113` | `replyWindow` |
| Bình luận chỉ qua Page; ghép bằng trả lời riêng | `channel-command.ts:41`, `touch.ts:68`, `identity.ts:29` | `commentVia`, `privateReplyProof` |
| Tệp được gửi | `storage/attach.ts:16-24` | Bỏ, dùng `capabilities` |
| Bước đăng nhập | `channel-link.ts:93-107`, `channel-setup/SetupSteps.tsx:41-88` | `connectFlow`: `qr`, `steps`, `oauth`, `token` |
| Kênh cá nhân | `contacts-channel.tsx:14` | `personal`, `official` |

**Đề xuất:** một bảng `CHANNEL_PROFILES` trong `packages/contracts/src/cake/channel-profile.ts`, mỗi kênh một bản ghi khai báo; kernel đọc hồ sơ, không so tên kênh. Bỏ hai `CHECK` liệt kê tên, thay bằng `CHECK` định dạng chữ và kiểm ở hợp đồng. Tra tài khoản luôn kèm `channel` (lỗi 8).

**Các bước thêm một kênh mới**, sau khi S020-221 xong:

1. **Khai hồ sơ kênh:** mã kênh, phạm vi danh tính, cửa sổ trả lời, chính thức hay không, cách đăng nhập. Phạm vi là quyết định khó đảo: nếu mã khách chỉ có nghĩa trong một tài khoản thì phải dùng `account:<id>`, không dùng `global`.
2. **Viết cổng** nói được hai hợp đồng: ký thân theo khuôn của lõi, gửi touch lên `/ingress/v1/touch`, nhận lệnh ở `/channel/v1/commands`, có `/health`, `/accounts` và các bước đăng nhập. Cổng tự giữ phiên, không trả phiên về Cake.
3. **Dựng `docKey` ổn định** từ mã tin của kênh. Kênh không có mã thì đặt `hints.surrogate` và băm từ dữ liệu không đổi.
4. **Phân biệt tin vọng:** tin do lệnh Cake gửi không phát lại; tin chủ gõ trên máy phát `message.sent`.
5. **Khai `capabilities` đúng thật** và phát `account.status` khi nối, mất nối, hết phiên.
6. **Chạy bộ kiểm chuẩn** (dưới đây) rồi mới chạy tài khoản thật 20 vào / 20 ra.
7. **Không** sửa `care-kernel`, không thêm bảng, không thêm action riêng cho kênh. Nếu buộc phải sửa kernel thì hợp đồng thiếu: mở việc ở lane này.

**Bộ kiểm chuẩn** *(đề xuất `packages/channel-conformance`)* chạy được với mọi cổng:

| Nhóm | Ca |
|---|---|
| Không mất, không trùng | Phát lại 5 lần ⇒ 1 tin; đảo thứ tự và phát trễ; Cake sập 10 phút rồi lên lại; cùng khoá khác nội dung ⇒ xung đột |
| Lệnh ra | Lệnh trùng khoá ⇒ gửi 1 lần; hết giờ sau khi gọi ⇒ `unknown`; hỏi lại kết quả theo khoá |
| Nói thật | Tệp không hỗ trợ ⇒ từ chối, không im lặng; năng lực khai `ok: false` ⇒ lệnh bị từ chối; hết phiên ⇒ có `account.status` |
| Danh tính | Hai tài khoản cùng một khách; tin vọng không sinh khách mới |
| Riêng tư | Không có khoá, cookie, số điện thoại, nội dung tin trong log |

### 4.6 Ảnh và tệp vào — S020-202, S020-203

1. Kernel thêm `attachments` vào `MessageRow` và `upsertMessage`. Thu hồi thì xoá danh sách này trên tin.
2. Sau khi commit, việc nền `cake.attachment.fetch` *(đề xuất)* tải từng tệp về kho đã có của Cake: chỉ `https`, chặn địa chỉ nội bộ, trần 25 MB, kiểm loại bằng nội dung, dùng lại `storage/sniff.ts`. Xong thì đổi `ref` thành `file:<id>`. URL kênh có hạn nên việc này phải chạy ngay.
3. Khung chat chỉ mở tệp qua đường tải của Cake (kiểm quyền thấy hội thoại), không nạp thẳng URL của kênh. Đang tải thì hiện "đang tải"; hỏng thì có nút "tải lại".
4. Khôi phục tin cũ: đọc `touch_events.payload` để điền `attachments`. Tệp đã hết hạn ghi rõ "kênh không còn giữ tệp".
5. Tải tệp an toàn từ URL là năng lực chung. Đã tìm trong `packages/platform/src/core` (`egress`, `file-links`, `file-links-upload`) và không thấy. **PROPOSE_CORE** cho Open Backend, cùng đợt với S018-8: `fetchRemoteFile(url, { maxBytes, allowTypes, timeoutMs }): Promise<{ data, contentType, sha256 }>`. Trong lúc chờ, Cake giữ một hàm cùng chữ ký ở `apps/api/src/storage/` để thay thẳng.

### 4.7 Hết phiên và kết nối lại — S020-208, S020-209, S020-214, S020-229

- Cổng phát `account.status` khi: đăng nhập xong, listener đóng quá 60 giây *(đề xuất)*, đăng nhập lại thất bại, nền tảng giữ tài khoản. Kernel cập nhật `status` và `capabilities`, chỉ nhận bản có `observedAt` mới hơn, và báo người trực bằng `sendNotification`.
- Hết phiên: ô soạn vẫn giữ bản nháp, nút Gửi mờ, có nút "Đăng nhập lại" cho người có quyền. Lệnh đang chờ không tự gửi khi nối lại nếu đã quá 10 phút.
- Đăng nhập lại phải ra đúng `external_account_id` cũ. Khác thì dừng, giữ nguyên tài khoản cũ và nói rõ hai số.
- Cổng nhận trả 503 (`NOT_READY`) thay cho 409 khi khoá nối đúng mà tài khoản chưa đăng ký. Máy kết nối vốn thử lại với 5xx, mặc định trong 48 giờ.

### 4.8 Danh tính theo tài khoản và Page

Fanpage và bình luận đã có phạm vi riêng theo Page nên cùng một người ở hai Page là hai danh tính, chỉ gộp khi có bằng chứng. Zalo cá nhân đang dùng phạm vi `global`, tức giả định mã người dùng giống nhau khi nhìn từ hai số khác nhau. **Điều này chưa được đo** (đã tìm trong zalo-hub, không có kết luận). Nếu mã khác nhau, một khách nhắn hai số của shop sẽ thành hai hồ sơ; nếu mã chỉ duy nhất trong từng số, hai người khác nhau có thể chung một hồ sơ. S020-232 đo trước khi mở nhiều số. Kết quả xấu thì đổi sang `account:<id>`, L0 lo chuyển danh tính cũ.

### 4.9 Mã kênh bán trên đơn — S020-238

Đơn của Cake nộp thẳng Open-Kế toán. Khuôn nháp [`bizcity_retail_source@1`](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/contracts/BIZCITY-RETAIL-SOURCE-v1.md) (chưa có mã; mục 7 của nó còn ghi CRM không gửi đơn, lane L4 lo sửa) bắt buộc `extra.retail.channel = { code, name }`, không cho `null`. Bán ngoài quầy thì `counter`, `shift`, `cashier` là `null` (RS-3).

**Danh mục mã đã có, không đặt mã mới.** Kế toán khai 14 kênh ở `modules/pos/api/domain/channels.ts`; Kiot chép đúng 14 mã đó ở `packages/retail-kernel/src/sale-source.ts`. Cake dùng lại cùng mã, cùng khuôn `^[A-Z0-9_]{1,32}$`, để báo cáo theo kênh của Cake, Kiot và Kế toán cộng được với nhau. Không dùng tên kênh kỹ thuật (`zalo_personal`) làm mã.

| Đơn đến từ | Mã mặc định | Ghi chú |
|---|---|---|
| Hội thoại Zalo cá nhân, Zalo OA | `ZALO` | |
| Tin hoặc bình luận Fanpage | `FACEBOOK_CT` | Bình luận và tin nhắn riêng của cùng Page chung một mã |
| Messenger cá nhân, nhóm Facebook | `FACEBOOK_CN` | "CT / CN" hiểu là công ty / cá nhân; mã nguồn không giải nghĩa, cần xác nhận (Q020-L2-6) |
| Khách từ trang web của shop | `WEBSITE` | |
| Tạo tay, khách gọi điện | `HOTLINE` | Người lập chọn |
| Tạo tay, khách được giới thiệu | `GIOI_THIEU` | Người lập chọn |
| Tạo tay, khách tới cửa hàng | `GAN_SHOP` | Chỉ khi thật sự mua tại chỗ; có quầy và ca thì đơn thuộc Kiot, không lập ở Cake |
| Tạo tay, không rõ | `KHAC` | Mặc định của đơn không có hội thoại |

Luật *(đề xuất)*:

1. **Theo tài khoản, không theo từng tin.** `channel_accounts` thêm `sale_channel_code`, điền sẵn theo bảng trên lúc nối kênh. Quản trị đổi được, ví dụ một Page chuyên phát trực tiếp đặt `LIVESTREAM_CT`.
2. **Thứ tự suy:** người lập chọn → mã của tài khoản thuộc hội thoại nguồn (`conversation_id`) → `KHAC`. Không suy từ kênh đầu tiên của khách: kênh đầu là "nguồn khách" ở hồ sơ, kênh bán là nơi chốt đơn.
3. **Chụp một lần.** Đơn lưu cả mã và tên lúc xác nhận. Sau đó đổi tài khoản, gộp khách, đổi Tự cài ↔ Hub, gỡ kênh đều không đổi mã của đơn cũ. Sửa đơn, trả hàng, huỷ đơn dùng mã của đơn gốc.
4. **Thiếu mã thì chặn ở Cake.** Kế toán vẫn nhận chứng từ thiếu khối này nhưng gắn cờ (RS-4), nên Cake phải kiểm trước khi xác nhận đơn. Không mượn mặc định `GAN_SHOP` của Kiot vì sẽ lẫn vào số bán tại quầy.
5. **Mã không xoá, chỉ ngừng dùng.** Shop thêm kênh riêng thì phải có ở danh mục của Kế toán trước khi nối S1; mã lạ báo rõ tên mã, không tự đổi thành `KHAC`. Đường API để đọc danh mục này từ ngoài: chưa kiểm, giao lane L4.
6. **Không lộ dữ liệu.** `channel.name` là tên kênh bán ("Zalo"), không phải nhãn tài khoản, vì nhãn có thể chứa số điện thoại hay tên người (RS-5). Tài khoản cụ thể và hội thoại nguồn chỉ giữ ở Cake.

### 4.10 Quyền và lỗi

Không thêm quyền mới, trừ `cake:comment-an` *(đề xuất)* cho ẩn và xoá bình luận. Kết nối, gỡ, tạm dừng tài khoản dùng `cake:channels-lap`; gửi dùng `cake:inbox-lap`. Mọi lệnh kiểm quyền thấy hội thoại ở máy chủ, kể cả tải tệp. Nội dung tin, tên tệp, mã khách không vào log.

## 5. Độc lập và kết nối

| Tình huống | Còn gì | Dữ liệu cũ |
|---|---|---|
| Không nối kênh nào | Danh bạ, ghi chú, việc, báo giá vẫn chạy; ghi cuộc gọi, cuộc gặp bằng tay vào sổ | — |
| Tự cài | Zalo, Messenger cá nhân, không cần dịch vụ BizCity | Phiên ở ổ dữ liệu của máy kết nối; hồ sơ khách ở Cake |
| Tắt máy kết nối | Đọc lại mọi hội thoại đã có, soạn nháp; nút Gửi mờ kèm lý do | Không đổi |
| Đổi Tự cài → Hub | Cùng hợp đồng, cùng `external_account_id`, giữ hội thoại và `contact_id` | Cần S020-228 trước, nếu không phát lại sẽ nhân đôi dòng sổ. Phải đăng nhập lại vì phiên không chuyển |
| Hub mất kết nối | Lệnh xếp hàng, quá 10 phút thành "chưa rõ" | Hub giữ touch, nối lại thì vào tiếp |
| Thay thư viện nối | Kernel, hộp thư, Contact 360 không đổi nếu cổng mới qua bộ kiểm chuẩn | `docKey` phải giữ cùng cách dựng |
| Nối Kế toán sau (S1), hoặc thêm Kiot (S2) | Kênh không đổi gì; đơn đã có mã kênh từ S0 nên nộp được ngay | Hội thoại cũ vẫn mở được từ đơn; đơn lập trước S020-238 suy mã từ hội thoại nguồn, không có thì `KHAC` |

Kiot và Kế toán không đọc bảng của kênh. Kế toán chỉ nhận chứng từ, khách theo chuẩn và mã kênh bán qua hợp đồng của lane L4.

## 6. Danh sách việc

Mỗi việc là một PR nhỏ. Việc ở zalo-hub vào đúng phase của repo đó (S018-12 của zalo-hub đang ◐). Cột "Phụ thuộc" ghi L0, L1, L3 khi cần lane khác.

### Đợt 1 — nhân viên xem và gửi được ảnh, trạng thái đúng

| Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi (kiểm chạy được) | Golden |
|---|---|---|---|---|---|---|
| S020-205 | Cổng **từ chối** tệp khi chưa gửi được | zalo-hub | `src/connector/server.ts` | — | Lệnh có tệp ⇒ 400 `attachments_unsupported`; API Zalo giả không bị gọi | G06 |
| S020-206 | Báo đúng `unknown`, giữ khoá khi mơ hồ | zalo-hub | `src/channel/command-ops.ts`, `src/connector/fb.ts`, `src/wp-surface/routes/channel-commands.ts` | — | API giả hết giờ sau khi nhận ⇒ touch `unknown`; phát lại cùng khoá ⇒ không gửi lần hai | G06, G11 |
| S020-201 | Hợp đồng kênh 0.3 | open-cake | `packages/contracts/src/cake/{touch,channel-command,entities}.ts`, `docs/contracts/` | L0 duyệt touch | Mẫu 0.2 vẫn qua; mẫu 0.3 qua; `account.status` sai khuôn thì báo đúng đường dẫn trường | G12 |
| S020-202 | Kernel lưu tệp đính kèm, điền lại tin cũ | open-cake | `care-kernel/src/{submit-touch,types}.ts`, `care/pg-care-repo.ts` | L0 | Ca kernel chạy cả bộ nhớ và PG: touch có ảnh ⇒ `cake.message.list` trả ảnh; phát lại không đổi | G06 |
| S020-203 | Tải tệp của kênh về kho của Cake | open-cake | `apps/api/src/storage/`, `loops.ts` | S020-202, L1 | URL nội bộ bị chặn; tệp quá cỡ bị từ chối; ảnh hợp lệ thành `file:<id>` có băm | G05, G06 |
| S020-204 | Khung chat: xem ảnh, tải tệp, khay đính kèm (phần còn lại của S007-3) | open-cake | `apps/web/src/screens/InboxChat.tsx` | S020-203, L3 | Playwright: thấy ảnh, tải được tệp; đính kèm rồi lỗi mạng, bản nháp còn nguyên | G06, G22 |
| S020-207 | Cổng gửi ảnh, tệp; dùng `threadKind`; phát video, thoại vào | zalo-hub | `src/channel/command-ops.ts`, `src/hub-sink/bizcity-touch.ts` | S020-201, 205 | API giả nhận đúng tệp và loại hội thoại; không gọi danh sách nhóm; touch có `video` | G06 |

### Đợt 2 — biết còn nối hay không, chỉ hiện nút làm được, gửi bền

| Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi (kiểm chạy được) | Golden |
|---|---|---|---|---|---|---|
| S020-214 | Không bỏ tin khi tài khoản chưa đăng ký xong | open-cake | `care/ingress.ts` | — | Touch trước `connect-finish` ⇒ 503; sau đó gửi lại ⇒ nhận đủ | G01 |
| S020-237 | Dùng hàm ký, băm, cách ly, kho bí mật của lõi. **Làm trước khi gỡ đường Open POS** | open-cake | `care/ingress.ts`, `orders/clients.ts`, `submit-touch.ts`, `care/{channel-link,send}.ts` | L0, L1; L4 chờ việc này | Chữ ký cũ vẫn qua; hai khoá song song khi xoay; cùng khoá khác nội dung ⇒ xung đột nhìn thấy được | G05, G12 |
| S020-238 | Mã kênh bán: đặt theo tài khoản, chụp vào đơn, chọn tay khi không có hội thoại | open-cake | `contracts/src/cake/sale-channel.ts` *(mới)*, `care/channel-link.ts`, `orders/service.ts`, migration | L4 (khuôn đơn), Q020-L2-6 | Đơn từ hội thoại Zalo ⇒ `ZALO`; đơn tay không chọn ⇒ `KHAC`; đổi mã tài khoản hoặc gộp khách ⇒ đơn cũ giữ mã; 14 mã khớp danh mục Kế toán | G12 |
| S020-208 | Cổng phát `account.status` kèm năng lực | zalo-hub | `src/connector/{accounts,fb}.ts` | S020-201 | Phiên lưu hỏng ⇒ có touch `auth_required`; nối lại ⇒ `connected` | G04 |
| S020-209 | Cake áp trạng thái, báo người trực, đăng nhập lại tại chỗ | open-cake | `submit-touch.ts`, `care/inbox.ts`, `Channels.tsx` | S020-208, L0 | Touch hết phiên ⇒ danh sách đổi, một thông báo, gửi bị chặn; bản tin cũ hơn không lật ngược | G04 |
| S020-210 | Chặn và hiện nút theo năng lực | open-cake | `care/capability.ts` *(mới)*, `storage/attach.ts`, `message-actions.tsx` | S020-201, 208 | Messenger: không có ❤️, Thu hồi, Đính kèm; gọi thẳng API ⇒ `CAKE_CHANNEL_UNSUPPORTED` | G06 |
| S020-211 | Gửi ngoài giao dịch bằng bộ giao của lõi | open-cake | `care/send.ts`, `care/channel-ops.ts`, `loops.ts` | L1 nâng lõi ≥ 0.9.18 | Dừng tiến trình giữa chừng ⇒ lệnh được gửi lại cùng khoá, đích chỉ gửi kênh một lần; báo giao về sớm không mất | G11 |
| S020-213 | Cổng trả lời `command.status`, dọn khoá treo | zalo-hub | `src/connector/server.ts`, `src/wp-surface/outbound-idempotency-store.ts` | S020-201, 206 | Khởi động lại khi đang `processing` ⇒ `unknown`; hỏi khoá lạ ⇒ `not_found` | G11 |
| S020-212 | Vòng dọn `accepted` quá hạn; hỏi trước khi gửi lại tin "chưa rõ" | open-cake | `care/send.ts`, `loops.ts`, `InboxChat.tsx` | S020-213, L1 | Đích 202 rồi im ⇒ `unknown`; kết quả muộn ⇒ `sent`; không có lần gửi thứ hai | G06, G11 |
| S011-2 | Send Guard tối thiểu: trần giờ và ngày, giờ gửi, danh sách không nhận | open-cake | `packages/care-kernel` | L0, L3, Q020-L2-3 | Thiếu trần ⇒ chặn theo luật đã chốt; chạm trần ⇒ `CAKE_SEND_CAP_REACHED`; hai người gửi đồng thời không vượt trần | G06 |
| S020-231 | Cảnh báo và ghi nhận đồng ý cho Zalo | open-cake | `channel-setup/QrStep.tsx`, i18n | Q020-L2-1 | Chưa đánh dấu đồng ý ⇒ không tạo QR; có bằng chứng ai, lúc nào | G05 |
| S020-236 | Nghiệm thu trên tài khoản được uỷ quyền: Zalo, rồi Messenger | cả hai | Hồ sơ `evidence/` | Các việc trên, Q020-L2-5 | 20 vào / 20 ra, có ảnh; tắt Cake 10 phút không mất, không trùng; ngắt phiên có báo | G01, G04, G06, G11 |

### Đợt 3 — thay cổng không đụng kernel, dữ liệu về hồ sơ trọn vẹn

| Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi (kiểm chạy được) | Golden |
|---|---|---|---|---|---|---|
| S020-221 | Hồ sơ kênh, bỏ tên viết cứng, tra tài khoản kèm `channel` | open-cake | `contracts/src/cake/channel-profile.ts` *(mới)*, migration | L0 | Tìm tên kênh trong `care-kernel/src` ⇒ 0 kết quả; thêm kênh giả chỉ bằng một hồ sơ | G05 |
| S020-222 | Bộ kiểm chuẩn cổng và hướng dẫn thêm kênh | open-cake, zalo-hub | `packages/channel-conformance` *(mới)* | S020-221, 237 | Máy kết nối và cổng giả mẫu đều qua; sửa hỏng một luật ⇒ đỏ đúng luật đó | G11, G12 |
| S020-228 | Chống lặp không phụ thuộc đường nối | open-cake | `submit-touch.ts`, migration chỉ mục `touch_events` | L0 | Cùng tin qua hai `source` ⇒ một dòng sổ; có báo cáo trùng cũ trước khi đổi chỉ mục | G12 |
| S020-215 | Tin ra mở đầu hội thoại về đúng khách | open-cake | `submit-touch.ts` | L0 | Chủ nhắn trước cho người mới ⇒ có khách `asserted`; khách trả lời ⇒ cùng `contact_id` | G01 |
| S020-216 | Cảm xúc, thu hồi, đã xem từ kênh; kết quả từng lệnh | zalo-hub, open-cake | `src/connector/accounts.ts`; `submit-touch.ts` | S020-201 | Thu hồi tin cũ ⇒ nhân viên thấy lý do; khách thu hồi ⇒ nội dung ẩn | G06 |
| S020-217 | Lưu cảm xúc trên tin, bỏ tin rỗng | open-cake | `submit-touch.ts`, `inbox.ts`, migration | S020-216, L0 | Một dòng sổ `reaction`, không thêm bong bóng | G06 |
| S020-219 | Trả lời trích dẫn; sau đó @nhắc và định dạng | open-cake, zalo-hub | `send.ts`, `command-ops.ts` | S020-201, 210 | Lệnh mang mã tin trích; kênh không hỗ trợ ⇒ nút ẩn | G06 |
| S020-223 | Đánh dấu tin quan trọng lên hồ sơ | open-cake | action mới, màn Contact 360 | L0, L3 | Đánh dấu ⇒ dòng sổ `note` dẫn `message_id`; bấm ở 360 mở đúng tin | — |
| S020-224 | Kho ảnh, tệp theo khách | open-cake | `care/inbox.ts`, màn Contact 360 | S020-203, L3 | Gộp mọi kênh của khách; người không được xem hội thoại thì không thấy | G05 |
| S020-227 | Đối soát số tin theo ngày, danh sách tin không vào được | cả hai | đường `/reconcile` ở cổng *(đề xuất)*, màn Kênh | S020-222 | Cố ý bỏ một tin ⇒ báo lệch đúng tài khoản, đúng ngày | G11 |
| S020-229 | Tạm dừng, gỡ, chặn quét nhầm số, một phiên mỗi số | cả hai | `channel-link.ts`, `connector/server.ts` | S020-209 | Quét số khác ⇒ từ chối, tài khoản cũ nguyên; gỡ ⇒ phiên bị xoá, hội thoại còn đọc | G02, G04 |
| S020-232 | Đo mã người dùng Zalo giữa hai số; ca G02 | zalo-hub, open-cake | script đo chỉ đọc, `scenarios.ts` | Q020-L2-5 | Có kết quả đo (chỉ ghi giống hay khác, không ghi mã); chốt phạm vi | G02 |

### Đợt 4 — Fanpage, rồi phần phụ

| Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi (kiểm chạy được) | Golden |
|---|---|---|---|---|---|---|
| S008-1…3 | Webhook, phát touch, gửi tin và trả lời bình luận | zalo-hub, Hub | `src/channel-hook/`, `src/hub-sink/bizcity-touch.ts` | Q020-L2-2 | Page thử: bình luận và tin vào Cake; chữ ký Meta sai ⇒ từ chối | G03 |
| S008-4, S008-5 | Bắt tay trả lời riêng; `cake.comment.reply` có máy chủ | open-cake | `care/send.ts`, `inbox.ts` | S008-3 | Bình luận → nhắn riêng → khách trả lời ⇒ một `contact_id`; hết 501 | G03 |
| S020-233 | Page thiếu mốc 24 giờ thì chặn | open-cake | `care/send.ts` | — | `window_until` rỗng ⇒ `CAKE_WINDOW_CLOSED`; tin mới của khách ⇒ mở | G03 |
| S020-234 | Nguồn quảng cáo, bài viết; ẩn, sửa, xoá bình luận | cả hai | hợp đồng, `channel-hook` | S008-3 | Khách từ quảng cáo ⇒ 360 hiện nguồn; ẩn cần quyền riêng | G03 |
| S020-230 | Quét QR qua Hub ngay trong Cake | Hub, open-cake | `channel-link.ts` | Hợp đồng Hub | Cùng màn hình bốn bước cho hai cách nối | G01 |
| S020-225 | Đo rồi mới làm lấy lịch sử cũ | cả hai | action `cake.history.sync` *(đề xuất)* | S020-228 | Chạy hai lần không trùng; không bắn thông báo; dừng và chạy tiếp theo con trỏ | G08 |
| S020-218 | Album và video | cả hai | `command-ops.ts`, ô soạn | S020-207, 210 | Gửi 5 ảnh: đủ 5, đúng thứ tự; hỏng một ảnh thì nói rõ ảnh nào | G06 |
| S020-220 | Sticker, thoại, chuyển tiếp, danh thiếp (mỗi thứ một PR) | cả hai | như trên | S020-210 | Khai năng lực và qua bộ kiểm chuẩn | G06 |
| S020-226 | Báo đã xem lên kênh, tắt mặc định | cả hai | action mới, `connector/server.ts` | S020-210 | Tắt ⇒ không có lời gọi nào tới kênh | — |
| S020-235 | Zalo OA | cả hai | cổng mới theo §4.5 | Q020-L2-1 | Qua bộ kiểm chuẩn, không sửa kernel | — |

## 7. Rủi ro và câu hỏi cho chủ

### 7.1 Phương thức kết nối

| Kênh | Phương thức | Rủi ro | Cách giữ an toàn |
|---|---|---|---|
| Fanpage | API chính thức của Meta | Cần Meta duyệt quyền; cửa sổ 24 giờ; quyền có thể bị thu | Khoá Page nằm ở Cell / Hub; không dùng cách khác để đọc Page |
| Zalo cá nhân | Thư viện cộng đồng `zca-js`, **không chính thức** | Zalo có thể khoá hoặc hạn chế số; đổi giao thức làm hỏng cổng; mỗi số chỉ một phiên web | Cảnh báo trước QR, công tắc từng số, trần gửi, không gửi hàng loạt cho người chưa nhắn |
| Messenger cá nhân | Bridge `fbchat-v2`, **không chính thức** | Facebook có thể đòi xác minh hoặc khoá; nick không có SĐT đã bị từ chối khi thử thật | Tắt mặc định (đã có), dùng nick phụ, gặp xác minh thì dừng, không thử dồn dập |
| Zalo OA | API chính thức | Cần OA của doanh nghiệp, có quy định và chi phí riêng (cần kiểm điều kiện hiện hành) | Đường thay thế bền cho Zalo cá nhân |

**Proxy theo tài khoản: đề xuất không làm.** Mục đích thường gặp là che nhiều tài khoản khỏi giới hạn của nền tảng. Việc đó trái điều khoản, tăng rủi ro khoá số của khách hàng, và buộc hệ thống giữ thêm một loại bí mật. Doanh nghiệp cần đi ra qua mạng riêng thì cấu hình ở tầng máy chủ cho cả hệ thống, không theo từng số.

### 7.2 Rủi ro kỹ thuật

| Rủi ro | Giảm bằng |
|---|---|
| Sửa kernel ở nhiều lane cùng lúc (S020-202, 209, 215, 217, 228, 237) | L0 giữ quyền duyệt `care-kernel`; xếp thứ tự chung với tệp 05 |
| Nâng lõi làm đọc ra rỗng khi thiếu đơn vị: `ingress.ts:61` và `retryChannelCommands` (`send.ts:86`) đang đọc ngoài ngữ cảnh đơn vị | L1 sửa cùng đợt nâng; test bắt buộc cho hai chỗ này |
| Gỡ đường Open POS làm đứt kênh chat: `signBody`, `seal`, `open` mà `care/channel-link.ts:10` và `care/send.ts:15` đang dùng nằm trong `orders/clients.ts` | S020-237 dời các hàm này ra trước; L4 chỉ xoá tệp sau đó |
| Khuôn `strict` làm bản cũ từ chối trường mới | Nâng Cake trước, cổng sau; bộ kiểm chuẩn chạy cả 0.2 và 0.3 |
| URL tệp của kênh hết hạn trước khi Cake tải | Tải ngay sau commit, báo rõ khi hụt |
| Hai dòng mã zalo-hub khác nhau (repo công khai và bản đi kèm plugin WordPress) | Chỉ sửa ở repo công khai; bản kia không có máy kết nối |

### 7.3 Câu hỏi

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q020-L2-1 | Có tiếp tục dùng Zalo và Messenger cá nhân làm đường chính, và khi nào làm Zalo OA? | Giữ Zalo cá nhân kèm cảnh báo và trần gửi. Messenger cá nhân để thử nghiệm, tắt mặc định. Làm OA sau khi Fanpage đạt cổng 4, dùng bộ kiểm chuẩn |
| Q020-L2-2 | Người Tự cài có nối Fanpage được không? | Đợt đầu chỉ qua Hub. Tự cài làm sau, với ứng dụng Meta của chính người cài |
| Q020-L2-3 | Trần gửi mặc định cho một số Zalo cá nhân? Canon hiện nói thiếu trần thì chặn | Chủ chọn con số trước khi bật S011-2, vì bật mà chưa có trần sẽ chặn cả tin trả lời khách. Không ghi con số "an toàn" vì không có nguồn chính thức |
| Q020-L2-4 | Khi tin bị thu hồi, bản gốc còn trong `touch_events`. Giữ hay xoá? | Giữ ẩn, chỉ quản trị đọc được, có hạn xoá do chủ chọn; chốt chung với L0 |
| Q020-L2-6 | Mã `FACEBOOK_CT` / `FACEBOOK_CN` có đúng nghĩa công ty / cá nhân không, để gán Fanpage và Messenger cá nhân? | Đúng như bảng §4.9; shop đổi được theo từng tài khoản |
| Q020-L2-5 | Ai cung cấp số và nick thử để chạy S020-236 và S020-232? | Hai số Zalo và một nick Messenger được uỷ quyền, không dùng số của khách |

### 7.4 Chưa kiểm chứng

- Không chạy test nào; mức điểm lấy từ đọc mã và tên ca kiểm.
- Mã người dùng Zalo giữa hai số; khả năng đọc lịch sử 1-1; mã người bình luận so với mã tin nhắn của Page (Q008-1 vẫn mở).
- Giới hạn hiện hành của Meta và Zalo OA: chưa đối chiếu tài liệu của nền tảng trong đợt này.
- Đường Hub chạy thật với open-cake: không tìm thấy bằng chứng, không kết luận là chưa từng chạy.
