# PHASE-020 · Lane L3 — Trải nghiệm chăm sóc khách trên trục `contact_id`

<!-- [2027-01-01 01:18 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — nghiệp vụ một ngày trực chat, tiện ích trong khung chat, việc chăm sóc, chiến dịch; mỗi thao tác để lại gì trên trục contact_id -->

> **Phạm vi:** F01-30 trở đi (hộp thư nhìn từ người trực chat), F03-30 trở đi (ghi thông tin, nhãn, phân khúc, việc, chiến dịch), F06-01…29 (việc nội bộ, nhân viên). Kernel khách, danh tính, sổ, hợp đồng đọc 360 thuộc lane L0 (F03-01…29). Gửi / nhận kênh thuộc L2. Đơn và chứng từ thuộc lane thương mại. Báo cáo thuộc L5.
> **Vị trí:** ba trụ trung tâm là Open Backend (nền), Open Kiot (bán hàng tại cửa hàng) và Open-Kế toán (sổ cái, công nợ, đối tượng). Open CRM / Cake là ứng dụng đứng trên ba trụ, làm chủ `contact_id`, hội thoại, sổ chạm, việc chăm sóc và **đơn bán lập trong CRM**. Theo quyết định của chủ ngày 2027-01-01: đơn CRM song song với đơn Kiot, nối thẳng sang Kế toán, mỗi đơn đúng một nguồn; đường Open POS cũ trong Cake bị gỡ. Vòng đời đơn và đường nộp do lane L4 định nghĩa; tệp này chỉ thiết kế chỗ hiện và thao tác.
> **Mốc mã:** open-cake `a073c73` · lõi Open Backend phát hành `v0.9.18` (Cake đang ghim `v0.9.7`). Tên nào ghi *(đề xuất)* thì chưa có trong mã.

## 1. Kết luận

1. Người trực chat làm sáu việc lặp lại: **đọc → hiểu khách → trả lời → ghi lại → ra đơn → hẹn việc**. Cake đã có phần đọc, trả lời chữ và đơn nháp. Phần **ghi lại** và **hẹn việc** gần như chưa có, nên nhân viên vẫn phải dùng sổ tay hoặc chat riêng.
2. Lỗ lớn nhất: khách gửi số điện thoại và địa chỉ trong tin, nhưng không có action nào lưu chúng vào hồ sơ. Sheet đơn mở ra với hai ô trống, nhân viên gõ lại mỗi lần (`apps/web/src/screens/orders/OrderSheet.tsx:23`).
3. **Việc chăm sóc chưa có thực thể.** Sổ đã chừa `kind='task'` (migration `0101`), nhưng không lệnh nào ghi.
4. Quyết định: **việc nằm ở kho việc của lõi (`entity_tasks`)**, Cake thêm bảng phần mở rộng `care_tasks` *(đề xuất)* giữ khách, ý định, chứng từ, kết quả. Cake không viết kho việc, chuông báo hay hàng đợi thứ hai. Nghĩa vụ (`duty`) của lõi không hợp với hẹn gọi khách; nó hợp với chốt ca, làm sau.
5. **Đơn lập trong chat là đơn bán thật của CRM**, phải đi hết chốt → giao → thu tiền → trả hàng ngay tại khung chat. Mã nay chỉ gửi "yêu cầu" theo đường Open POS cũ rồi chờ; đường đó bị gỡ, màn Kết nối cửa hàng thay bằng **Kết nối Kế toán**. Người bán và trưởng ca có thêm màn **Cuối ngày**.
6. **Màn hình theo khuôn giao diện chung của lõi** (`@bizcity/web-shell`) mà Kiot và Kế toán đang dùng. Cake hiện vẽ bằng bộ `packages/ui-kit` riêng.
7. Ô soạn đang giữ chữ trong bộ nhớ màn: F5 là mất, và chữ có thể đi theo sang hội thoại khác (§2.3). Đây là việc sửa đầu tiên về mã.
8. Thứ tự: mockup chờ duyệt → giữ nháp → ghi thông tin từ tin → chốt đơn → giao, thu, trả → cuối ngày → ghi chú → việc → đến hạn → chống trả lời trùng → nhãn / phân khúc → chiến dịch.

## 2. Nghiệp vụ và hiện trạng

### 2.1 Nguồn của phần nghiệp vụ

Các tình huống dưới đây dựng từ mã Cake, handoff và tài liệu công khai của các hộp thư chung. **Chưa có buổi quan sát nhân viên thật nào**; việc S020-302 lấp chỗ này trước khi chốt mockup. Cột "Nay" đếm bằng cách đọc mã, chưa đo bằng đồng hồ. Cột "Đích" là đề xuất.

Một thao tác = một lần bấm, hoặc một lần nhập trọn một ô. Cuộn và đọc không tính.

| Thực hành tham khảo | Rút ra cho Cake | Nguồn |
|---|---|---|
| Đồng hồ trả lời kế tiếp chạy từ **tin chưa trả lời cũ nhất**, dừng khi nhân viên trả lời công khai | SLA tính từ tin cũ nhất, không phải tin mới nhất; ghi chú nội bộ không làm dừng | [Zendesk — SLA](https://support.zendesk.com/hc/en-us/articles/4408829459866-Defining-SLA-policies) |
| Danh sách có dấu cho biết đồng nghiệp đang xem cùng phiếu | Hiện "ai đang xem" chỉ là gợi ý; chỗ chặn thật phải ở lúc gửi | [Zendesk — va chạm](https://support.zendesk.com/hc/en-us/articles/9186264597146-Avoiding-agent-collision) (đọc qua trích dẫn tìm kiếm) |
| Hội thoại hoãn tự mở lại khi hết giờ **hoặc** khi khách nhắn lại | Việc đang chờ khách tự nổi lên khi khách nhắn | [Intercom — hoãn](https://www.intercom.com/help/en/articles/6564538-snooze-a-conversation) |
| Một phím mở bảng lệnh; phím riêng cho hoãn, giao việc | Bảng lệnh `Ctrl+K` + vài phím đơn | [Intercom — Command K](https://www.intercom.com/help/en/articles/6272267-how-to-use-command-k-in-the-inbox), [Chatwoot — phím tắt](https://www.chatwoot.com/hc/user-guide/articles/1677698168-working-with-keyboard-shortcuts) |
| Tin mẫu có mã ngắn và biến tên khách, tên nhân viên | Mẫu có biến; thiếu dữ liệu thì bắt điền, không gửi chỗ trống | [Chatwoot — tin mẫu](https://www.chatwoot.com/docs/user-guide/features/canned-responses) |
| Người dùng HubSpot xin tạo việc thẳng từ hội thoại trong nhiều năm | Hẹn việc từ một tin là nhu cầu thật, đặt trong khung chat | [Cộng đồng HubSpot](https://community.hubspot.com/t/creating-tasks-from-conversation-inbox/30035) |
| Tạo đơn từ hội thoại mang theo tên, địa chỉ, nguồn đơn và thẻ | Đơn điền sẵn từ hồ sơ khách | [Sapo — tạo đơn từ chat](https://www.sapo.vn/cap-nhat-tinh-nang/tao-don-tren-app-chat-omnai) |

Tìm tài liệu KiotViet và Pancake về tạo đơn, giao hội thoại trong khung chat: không ra trang hướng dẫn chính thức nào đọc được, nên tài liệu này không khẳng định gì về hai sản phẩm đó.

### 2.2 Một ngày làm việc

**Lan — trực chat.** 8 giờ mở máy, có tin qua đêm từ Zalo và Fanpage.

| # | Tình huống | Nay | Đích | Tiện ích rút ra |
|---|---|---|---|---|
| T1 | Lan cần biết ai chờ lâu nhất | Tab Chưa trả lời: 1; xếp mới trước, nên người chờ lâu nằm cuối | 1 | Tab "Chưa trả lời" xếp cũ nhất trước, hiện số phút chờ |
| T2 | Khách hỏi "còn size M không", Lan muốn biết lần trước mua gì | Mở 360 (1) + tab Đơn (1) = 2, và rời khung chat | 0–1 | Hồ sơ 360 mở cạnh chat, đơn gần nhất thấy ngay |
| T3 | Khách gửi "0909… 12 Lê Lợi" | Không lưu được vào hồ sơ | 2 (bấm gợi ý, xác nhận) | Nhận dạng số / địa chỉ trong tin, đề xuất lưu |
| T4 | Câu hỏi phí ship lặp cả ngày | Mở bảng (1) + chọn (1) + gửi (1) = 3 | 2: gõ `/ship` + Enter, rồi Enter gửi | Gọi mẫu bằng mã ngắn, có biến |
| T5 | Khách hẹn "chiều mai gọi chị" | Không có chỗ ghi | ≤ 3 | Hẹn việc từ chính tin đó |
| T6 | Đang gõ dở thì mất mạng, bấm F5 | Mất chữ | 0 | Giữ nháp theo hội thoại |

**Hùng — bán hàng.** Chốt đơn trong lúc chat.

| # | Tình huống | Nay | Đích | Tiện ích |
|---|---|---|---|---|
| T7 | Khách chốt một món, giao tận nhà | Gửi giá (1), tìm (1), thêm (1), mở đơn (1), gõ số (1), gõ địa chỉ (1), gửi (1) = **7** (đường đi trong `tests/ui/luong-don.mjs:30-41`), xong mới chỉ là một yêu cầu | **5** | Số và địa chỉ điền sẵn từ hồ sơ |
| T8 | Đơn đã giao 7 ngày, cần hỏi thăm | Không có | 1 | Gợi ý việc chăm sau mua từ sự kiện đơn |
| T16 | Khách chuyển khoản rồi gửi ảnh; Hùng ghi đã thu | Không có | 3: Thu tiền, hình thức, Ghi nhận (số tiền điền sẵn) | Thu tiền ngay ở dòng đơn |
| T17 | Giao hàng đi, hôm sau khách báo đã nhận | Không bấm được; chờ sự kiện Open POS | 1 mỗi mốc | Nút mốc kế tiếp trên dòng đơn |
| T18 | Khách trả một món | Không có | 4: Trả hàng, chọn món, lý do, Xác nhận | Trả hàng tham chiếu đơn gốc |
| T19 | 21 giờ, Hùng xem hôm nay còn đơn nào chưa xong | Lội lại từng khung chat | 1 | Cuối ngày: chưa thu, chưa giao, bị Kế toán giữ |
| T9 | Hai người cùng trả lời một khách, báo hai giá | Không cảnh báo | 0 | Thấy đồng nghiệp đang soạn; chặn lúc gửi nếu đã có tin ra mới |

**Mai — trưởng ca.** Chia người, xử lý quá hạn, đổi ca lúc 15 giờ.

| # | Tình huống | Nay | Đích | Tiện ích |
|---|---|---|---|---|
| T10 | Giao hội thoại cho Lan | API có, màn không có nút | 2 | Nút giao ở đầu khung chat |
| T11 | Lan hết ca, còn 6 khách dở | Nhắn miệng | ≤ 4 cho cả nhóm | Bàn giao ca: chọn, người nhận, lời nhắn |
| T20 | Cuối ngày cả nhóm: đơn nào chặn việc đóng ngày, của ai | Không có | ≤ 2 để tới đúng đơn cần sửa | Cuối ngày theo nhóm, lý do giữ và cách sửa |
| T12 | Khách nào quá hạn trả lời, của ai | Không có | 1 | Đến hạn, lọc theo người |

**Chị Hoa — chủ shop.** Xem trên điện thoại buổi tối.

| # | Tình huống | Nay | Đích | Tiện ích |
|---|---|---|---|---|
| T13 | Trả lời khách quen trên điện thoại | CSS chỉ có một mốc 1100 px (`packages/ui-kit/src/tokens.css:228`); ba cột ép trên màn nhỏ | 2 | Bố cục một cột theo URL |
| T14 | Nhắn 80 khách mua váy tháng trước | Không có | ≤ 6 | Phân khúc + chiến dịch qua Send Guard |
| T15 | Khách bảo "đừng nhắn quảng cáo nữa" | Không có chỗ ghi | 2 | Ghi không nhận tin, chặn mọi chiến dịch |

### 2.3 Hiện trạng mã ở phần lane này giữ

- **Danh sách** (`apps/api/src/care/inbox.ts`, `cake.conversation.list`): tìm bằng `display_name ilike`, nên gõ không dấu không ra và không tìm được số điện thoại. "Chưa đọc" thực ra là số tin vào sau tin ra cuối, giống nhau với mọi nhân viên. Bộ lọc chưa đọc chạy sau khi phân trang. `pinned` luôn `false`.
- **Ô soạn** (`apps/web/src/screens/InboxChat.tsx:78`): chữ và giỏ là `useState`; `Inbox.tsx:101` dựng `InboxChat` không có `key`. Đọc mã cho thấy khi đổi hội thoại, chữ và giỏ **vẫn còn** ở khung mới; và khi lệnh gửi cũ xong, `setText('')` xoá chữ đang gõ cho người sau. Chưa chạy trình duyệt để xác nhận; S020-303 viết test đỏ trước.
- **Nhãn:** gắn / gỡ đi qua sổ, một chạm. Nhưng màn đọc bộ nhãn cứng trong mã (`LABELS`, `TAG_LOOK`), không đọc danh mục `cake.label` mà API đã có.
- **Giao hội thoại:** action chạy, có test, nhưng web không gọi (tìm `conversationAssign` trong `apps/web/src`: không thấy). Máy chủ chưa kiểm người nhận còn hoạt động (`apps/api/src/care/commands.ts:16`).
- **Hồ sơ:** đọc được ngày sinh, giới tính, tên thật. Không thấy action nào sửa (tìm `meta.set`, `contactUpdate` trong `apps/api/src`, `packages/contracts/src`).
- **Nút Nhắn tin** ở Contact 360 mở hộp thư chung, không mở hội thoại của khách (`apps/web/src/screens/Contact360.tsx:72`).
- **Danh bạ:** các tab Nhóm, Lời mời, Lịch sử dẫn tới màn "chưa có"; chưa chọn nhiều (NỢ-007-1).
- **Mạng:** `QueryView` có tải / lỗi / cấm / trống, không có trạng thái mất mạng.

### 2.4 Phát hiện chuyển lane khác

| Cho | Phát hiện |
|---|---|
| L0 | **Ghép nhận bằng chứng không kiểm.** `ProofSchema` chỉ kiểm chữ `kind` (`packages/contracts/src/cake/channel.ts:55`), `mergeContacts` không so số của hai khách (`packages/care-kernel/src/merge.ts:14`). Người có quyền ghép chọn "Số điện thoại" là ghép được dù hai khách không chung số. Web còn gửi `userId: '7'` cứng (`Contact360.tsx:19`). |
| L0 | Ghép hai chặng A→B rồi B→C: chỉ đọc lịch sử một cấp nên C có thể thiếu lịch sử A. Hội thoại mở sau khi ghép không quay về khi tách. |
| L0 | `types.ts` nói bản PostgreSQL khoá theo `doc_key`, nhưng tìm `advisory` trong `apps/api/src` và `packages` không thấy mã khoá. Hai tin cùng lúc có thể ghi đè `contact_state` của nhau. |
| L0 | "Chưa trả lời" của khách lấy hướng tin cuối trên mọi kênh: trả lời ở Facebook làm mất dấu chờ ở Zalo (`packages/care-kernel/src/state.ts`). Danh sách hội thoại không dính lỗi này. |
| L2 | Tin vào đến muộn đặt lại `windowUntil` theo giờ của nó, có thể kéo lùi cửa sổ 24 giờ của Page (`packages/care-kernel/src/submit-touch.ts:85`). |

## 3. Ma trận chức năng

§3.4 trả lời riêng cho từng chức năng: ghi gì theo `contact_id`, đọc lại ở Contact 360 ra sao, app khác tham chiếu thế nào. Mức 60 là API thật + test PostgreSQL; mức 40 là có mã và test ở tầng dưới, hoặc API có mà màn chưa dùng. Viết tắt đường import: `platform` = `@bizcity/platform`, `web-shell` = `@bizcity/web-shell`. S1 = CRM nối thẳng Kế toán (đường chính); S2 = CRM và Kiot song song, cùng nối Kế toán, mỗi đơn đúng một nguồn. Cách gọi này thay cho bảng S1–S3 của handoff.

### 3.1 F01 — Hộp thư nhìn từ người trực chat

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S2 / Hub) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F01-30 | Gộp hội thoại của nhiều tài khoản vào một danh sách | `cake.conversation.list` (`apps/api/src/care/inbox.ts:62`), phạm vi `scope.ts:12`; test `scope.http.test.ts` NT-NV-006 | — | KEEP | Đủ | Hub đưa tin thật | — | 60 |
| F01-31 | Chọn vài tài khoản cùng lúc để xem | Chỉ chọn một hoặc tất cả | `Chip` · `web-shell/ui-kit` | BUILD | Lọc trên dữ liệu có sẵn | Như S0 | S020-304 | 0 |
| F01-32 | Tìm không dấu theo tên, số điện thoại | Tìm tên bằng `ilike` có dấu trong `cake.conversation.list` | `fold` · `platform/core/libraries/engine` | ADAPT | Cột gấp dấu + tra danh tính | Như S0 | S020-304 | 20 |
| F01-33 | Tab Chưa trả lời, xếp cũ nhất trước, hiện số phút chờ | Có bộ lọc theo `last_direction`; xếp mới trước, không có phút chờ; chưa có ca test riêng | — | ADAPT | Đủ | Như S0 | S020-304 | 20 |
| F01-34 | Chưa đọc theo từng nhân viên | `unreadOf` (`inbox.ts:38`) đếm tin sau lần trả lời cuối, chung cho mọi người | — | BUILD | Bảng mốc đọc theo người | Đồng bộ đã đọc với kênh: L2 | S020-304 | 20 |
| F01-35 | Tab Của tôi | API lọc theo người giữ; web chỉ vào được bằng URL | `Tabs` · `web-shell/ui-kit` | ADAPT | Đủ | Như S0 | S020-304 | 40 |
| F01-36 | Tab Đến hạn: việc và hội thoại quá SLA | Không có | `WorkQueue` · `web-shell/workspace` (về sau) | BUILD | Đủ | Như S0 | S020-307 | 0 |
| F01-37 | Lọc theo loại: khách, nhóm, bình luận | Có `kind` trong hợp đồng; danh sách chưa có nút lọc | `Chip` | ADAPT | Đủ | Như S0 | S020-304 | 20 |
| F01-38 | Lọc theo nhãn | API nhận nhãn; web hộp thư chưa có nút | `Chip` | ADAPT | Đủ | Như S0 | S020-304 | 40 |
| F01-39 | Lưu bộ lọc hay dùng | Khoá `cake.inbox.filters` đã khai, chưa mã nào đọc | `web-shell/saved-views-model` | REUSE | Theo người dùng | Như S0 | S020-304 | 20 |
| F01-40 | Ghim hội thoại | `pinned` cứng `false` trong `inbox.ts` | dữ liệu theo người dùng của lõi | BUILD | Ghim theo người | Ghim trên kênh: L2 | S020-304 | 0 |
| F01-41 | Đánh dấu đã đọc / chưa đọc, từng cái và hàng loạt | Không có | `BulkActionBar`, `useSelection` · `web-shell/list-actions` | BUILD | Đủ | Báo đã đọc ra kênh: L2 | S020-304 | 0 |
| F01-42 | Giao hội thoại cho nhân viên từ màn chat | `cake.conversation.assign` (`commands.ts:16`), test `scenarios.ts:125`; web không gọi | `ListPicker` · `web-shell/picker-kit` | ADAPT | Đủ | Như S0 | S020-312 | 40 |
| F01-43 | Bàn giao ca: nhiều hội thoại và việc cho một người | Không có | `updateTask` *(đề xuất)*, `sendNotification` · `platform/core/notify` | BUILD | Đủ | Như S0 | S020-313 | 0 |
| F01-44 | Tránh hai người cùng trả lời | Không có | `readPresence` · `platform/core/presence` | BUILD | Đủ | Tin gõ trên điện thoại cũng làm chặn, qua Hub | S020-314 | 0 |
| F01-45 | Tin mẫu: danh sách, chèn vào ô soạn | Record `cake.quick_reply` (`composer-panels.tsx:20`), test `records.http.test.ts:62` | — | KEEP | Đủ | Như S0 | — | 60 |
| F01-46 | Gọi mẫu bằng `/mã`, có biến, báo thiếu dữ liệu | Có trường `shortcut`, chỉ để nhìn | — | BUILD | Biến khách, nhân viên, số đơn, tổng tiền | Như S0 | S020-315 | 0 |
| F01-47 | Giữ nháp chữ và giỏ theo hội thoại, qua F5 | `useState` không theo hội thoại (`InboxChat.tsx:78,82`) | `useKeptDraft`, `localDraftKeeper` · `web-shell/dock-kit` | REUSE | Đủ | Như S0 | S020-303 | 0 |
| F01-48 | Ghi chú nội bộ xen trong dòng chat | Không có action | `logActivity` · `platform/entity/entity` | REUSE | Đủ | Không gửi ra ngoài | S020-311 | 0 |
| F01-49 | Nhận ra số / địa chỉ trong tin, đề xuất lưu | Không có | — | BUILD | Đủ | Như S0 | S020-309 | 0 |
| F01-50 | Hẹn việc từ một tin | Không có | `entity_tasks` · `platform/entity/collab` | BUILD | Đủ | Hiện ở bàn làm việc chung | S020-307 | 0 |
| F01-51 | Phím tắt: đi danh sách, vào ô soạn, thoát | `Inbox.tsx:58-73`; kịch bản `hop-thu-phim.mjs` trên bản giả lập | — | KEEP | Đủ | Như S0 | — | 40 |
| F01-52 | Bảng lệnh `Ctrl+K` và phím nghiệp vụ | Không có | `MenuSearch` · `web-shell/nav-kit` | ADAPT | Đủ | Như S0 | S020-317 | 0 |
| F01-53 | Danh sách và tin dài: tải theo con trỏ | `inbox.http.test.ts:111` | — | KEEP | Đủ | Như S0 | — | 60 |
| F01-54 | Tin mới hiện ngay không cần tải lại | SSE, test `records.http.test.ts:86` | — | KEEP | Đủ | Tin từ Hub | — | 60 |
| F01-55 | URL giữ đúng chỗ đang làm sau F5 | Hội thoại có trên URL; hồ sơ, sheet, giỏ thì không | — | ADAPT | Đủ | Như S0 | S020-303 | 40 |
| F01-56 | Mất mạng: báo, giữ nháp, khoá gửi | Không có; lõi cũng chưa có thành phần này | đưa về lõi sau khi chạy ở Cake | BUILD | Đủ | Như S0 | S020-303 | 0 |
| F01-57 | Dùng được trên điện thoại | Một mốc CSS 1100 px (`tokens.css:228`) | `MobileNav` · `web-shell/nav-kit` | BUILD | Đủ | Như S0 | S020-316 | 0 |
| F01-58 | Lập và chốt đơn trong khung chat | Lưu nháp rồi gửi **yêu cầu** theo đường Open POS cũ (`OrderSheet.tsx:36`), đường này bị gỡ; kịch bản `luong-don.mjs` trên bản giả lập | `web-shell/line-grid` | ADAPT | Đơn bán thật của CRM (L4) | S1: tự nộp Kế toán | S020-310 | 20 |
| F01-59 | Giao hàng: giao đi, đã giao, giao hỏng | Có tên trạng thái ở `contracts/src/cake/orders.ts:13`, chỉ đổi theo sự kiện Open POS sắp gỡ (`pos-events.ts`) | `allowed()` · `platform/core/workflow` | BUILD | Bấm tay ngay ở dòng đơn | S1: Kế toán nhận theo mốc của L4 | S020-326 | 20 |
| F01-60 | Thu tiền: đủ, một phần, thu hộ; xem còn thiếu | Không có | khuôn chứng từ của lõi (L4) | BUILD | Phiếu thu của CRM | S1: nộp phiếu thu | S020-326 | 0 |
| F01-61 | Trả hàng, huỷ đơn, có lý do và tiền hoàn | Huỷ yêu cầu: `cake.order-request.cancel`; chưa có trả hàng | như trên | BUILD | Đủ | S1: chứng từ trả tham chiếu đơn gốc | S020-326 | 20 |
| F01-62 | Dấu Kế toán trên đơn: chờ gửi, chờ đối chiếu, bị giữ, đã ghi sổ | Không có | bảng trạng thái giao chứng từ của Kiot (`apps/api/src/ke-toan/trang-thai.ts:6`) | BUILD | Ghi "Chưa nối Kế toán" | Đọc trả lời của Kế toán | S020-326 | 0 |
| F01-63 | Cuối ngày của người bán: chưa thu, chưa giao, bị giữ | Không có | `web-shell/kpi-strip`, `web-shell/data-grid` | BUILD | Chưa thu, chưa giao, hàng trả | Thêm bị giữ, chưa gửi | S020-327 | 0 |
| F01-64 | Cuối ngày của trưởng ca: cả nhóm, theo người, xử lý từng đơn | Không có | như trên | BUILD | Như trên, theo phạm vi | Hiện trạng thái đóng ngày, chỉ đọc | S020-327 | 0 |
| F01-65 | Hộp thư WhatsApp, Instagram, Telegram | Không có | — | DEFER | — | Theo cổng kênh của L2 | — | — |
| F01-66 | Màn Kết nối Kế toán: nối, thử, thấy lỗi, tạm dừng | `PosLinkSettings.tsx` nối cửa hàng Open POS, bị gỡ | `web-shell/sync-peers`, `web-shell/sync-mailbox` (cần kiểm khớp khi làm) | BUILD | Nói rõ CRM vẫn chạy đủ khi chưa nối | Địa chỉ, khoá, lần gửi cuối, số đang chờ | S020-329 | 20 |

### 3.2 F03 — Ghi thông tin, nhãn, việc, chiến dịch

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S2 / Hub) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F03-30 | Danh bạ: tìm, lọc, phân trang | `cake.contact.list`; quyền đọc theo vai `auth.http.test.ts:55` | `defineListAction` · `platform/core/list` | KEEP | Đủ | Như S0 | — | 60 |
| F03-31 | Sửa hồ sơ: tên, sinh nhật, giới tính, cỡ, địa chỉ | Có khoá dữ liệu trong `flex/registry.ts:59-63`; không có action ghi | `web-shell/form-kit` | BUILD | Đủ | Như S0 | S020-309 | 20 |
| F03-32 | Lưu số / địa chỉ từ tin, giữ tin nguồn | Không có | — | BUILD | Đủ | Như S0 | S020-309 | 0 |
| F03-33 | Mở đúng hội thoại từ hồ sơ 360 | Nút mở hộp thư chung (`Contact360.tsx:72`) | — | ADAPT | Đủ | Như S0 | S020-303 | 20 |
| F03-34 | Khối đơn hàng trong hồ sơ, gồm đơn CRM và đơn Kiot | Danh sách yêu cầu của Cake (`ContactOrders.tsx`); chưa đọc đơn Kiot | Kiot có `kiot.customer.orders` (`khach.ts:53`) | ADAPT | Đơn CRM đủ vòng đời | S2: thêm đơn Kiot, ghi nguồn + giờ đọc | S020-328 | 40 |
| F03-35 | Khối công nợ trong hồ sơ | `cake.partner.get` trả `asOf`, `readAt`, lỗi (`apps/api/src/orders/partner.ts`) | Kế toán giữ số dư | KEEP | "Còn thiếu theo đơn CRM", không gọi là công nợ | Đọc trực tiếp, đệm 5 phút, không lưu | S020-329 | 40 |
| F03-36 | Gắn / gỡ nhãn một chạm trong chat | `cake.conversation.tag`; `scenarios.ts:113`, `inbox.http.test.ts:80` | — | KEEP | Đủ | Như S0 | — | 60 |
| F03-37 | Danh mục nhãn do shop tự đặt, mọi màn dùng chung | Record `cake.label` có API; màn đọc `TAG_LOOK` cứng (`InboxChat.tsx:22`, `Contacts.tsx:38`) | — | ADAPT | Đủ | Như S0 | S020-318 | 40 |
| F03-38 | Gắn nhãn hàng loạt ở danh bạ | Không có; đặc tả ở NỢ-007-1 | `BulkActionBar`; `core.bulk.run` | REUSE | Đủ | Như S0 | NỢ-007-1 | 0 |
| F03-39 | Nhãn hai chiều với kênh | Hợp đồng kênh chưa có sự kiện nhãn | — | BLOCKED | Nhãn chỉ ở Cake | Đối chiếu hai chiều | S020-324 | 0 |
| F03-40 | Phân khúc: lưu điều kiện, đếm lại khi mở | Không có | `web-shell/filter-kit` | BUILD | Đủ, cả "đã mua hàng X" trên đơn CRM | S2: hỏi thêm Kiot | S020-319 | 0 |
| F03-41 | Nhập danh bạ từ tệp, chạy thử trước | Không có | `readSheet` · `platform/core/sheet-read`; `web-shell/import-sheet` | ADAPT | Đủ | Như S0 | S020-320 | 0 |
| F03-42 | Xuất danh bạ có quyền và bằng chứng | Đã đặt quyền trong tài liệu bảo mật, chưa có mã | xuất của `platform/core/list` | REUSE | Đủ | Như S0 | S020-320 | 0 |
| F03-43 | Tab Nhóm, Lời mời, Lịch sử ở danh bạ | Dẫn tới màn "chưa có" | — | DEFER | Ẩn tab | Theo L2 | — | — |
| F03-44 | Người chăm sóc và giai đoạn của khách | `stage`, `ownerUserId` luôn trống trong `inbox.ts`; sổ có `kind='stage'` | `platform/core/workflow` | BUILD | Đủ | Như S0 | S020-321 | 20 |
| F03-45 | Việc chăm sóc: tạo, bắt đầu, chờ, xong có kết quả, huỷ | Không có | `entity_tasks`; `parseWorkflow` · `platform/core/workflow` | BUILD | Đủ | Chung kho việc với app cùng bản cài | S020-306, 307 | 0 |
| F03-46 | Đổi người nhận, đổi hạn | Không có | Thiếu ở lõi | PROPOSE_CORE | Đủ sau khi lõi có | Như S0 | S020-305, 307 | 0 |
| F03-47 | Việc kế tiếp hiện ngay ở hồ sơ và khung chat | Không có | — | BUILD | Đủ | Như S0 | S020-307 | 0 |
| F03-48 | SLA trả lời theo cài đặt | Không có | lớp cài đặt của lõi | BUILD | Đủ | Như S0 | S020-308 | 0 |
| F03-49 | Gợi ý việc chăm sau mua | Không có | — | BUILD | Từ đơn CRM đã giao | S2: thêm đơn Kiot | S020-322 | 0 |
| F03-50 | Đồng thuận / từ chối nhận tin | Không có ở Cake và lõi | — | BUILD | Đủ | Như S0 | S020-323 | 0 |
| F03-51 | Send Guard: trần, giờ gửi, cửa sổ Page, từ chối | Có khoá `send_cap_per_hour`; chưa có hàm quyết định | — | BUILD | Tính được, chưa gửi | Hub thi hành | S011-2, S011-4 | 20 |
| F03-52 | Soạn chiến dịch, chọn người, xem trước số bị loại | Không có | — | BUILD | Đủ, chưa gửi | Gửi qua Hub | S011-1 | 0 |
| F03-53 | Duyệt chiến dịch | Không có | — | BUILD | Đủ | Như S0 | S011-3 | 0 |
| F03-54 | Chạy, dừng, xem kết quả từng người nhận | Không có | `leased` · `@bizcity/server` | BUILD | Đứng yên khi chưa nối | Gửi theo trần, `unknown` không gửi lại | S011-1 | 0 |
| F03-55 | Danh bạ WhatsApp, Instagram, Telegram | Không có | — | DEFER | — | Theo L2 | — | — |

### 3.3 F06 — Việc nội bộ và nhân viên

| Mã | Chức năng (hành vi) | Hiện có ở Cake (tệp:dòng / action) | Lõi 0.9.18 dùng được (symbol · đường import) | Quyết định | Độc lập (S0) chạy thế nào | Khi nối (S1–S2 / Hub) thêm gì | Việc (S-nnn) | Mức hiện tại |
|---|---|---|---|---|---|---|---|---|
| F06-01 | Việc nội bộ không gắn khách | Không có | `entity_tasks` | BUILD | Đủ | Như S0 | S020-307 | 0 |
| F06-02 | Bảng việc theo cột trạng thái | Màn "chưa có" (`app/Shell.tsx`) | `allowed()` · `platform/core/workflow` | BUILD | Đủ | Như S0 | S012-3 | 0 |
| F06-03 | Lịch việc theo ngày / tuần | Không có | `web-shell/date-model` | BUILD | Đủ | Như S0 | S012-3 | 0 |
| F06-04 | Việc theo nhân viên, trưởng ca nhìn tải từng người | Không có | — | BUILD | Đủ | Như S0 | S012-3 | 0 |
| F06-05 | Chuông báo: được giao, sắp hạn, quá hạn, được nhắc tên | Cake chưa gắn chuông (tìm `NotificationBell`: không thấy) | `NotificationBell` · `web-shell/notify-bell`; `sendNotification` · `platform/core/notify` | REUSE | Đủ | Kênh khác của lõi nếu đã cấu hình | S020-308 | 0 |
| F06-06 | Nhắc tên đồng nghiệp trong ghi chú | Không có | `notifyMentions` · `platform/entity/mentions` | REUSE | Đủ | Như S0 | S020-311 | 0 |
| F06-07 | Mời nhân viên, đặt vai, vai riêng | `staff.http.test.ts:41,55,83,91` | `web-shell/users-screen`, `roles-screen` | KEEP | Đủ | Đăng nhập chung | — | 60 |
| F06-08 | Giới hạn tài khoản kênh, hội thoại theo nhân viên | `scope.http.test.ts:53-106` | — | KEEP | Đủ | Như S0 | — | 60 |
| F06-09 | Ngưng nhân viên: hết phiên, trả hội thoại về hàng chung | `staff.http.test.ts:107` | — | ADAPT | Thêm: việc đang mở cũng về hàng chung | Như S0 | S020-307 | 60 |
| F06-10 | Ai đang trực | Không có trên màn | `readPresence` · `platform/core/presence` | REUSE | Đủ | Như S0 | S020-314 | 0 |
| F06-11 | Chốt ca có kiểm và chữ ký | Không có | `defineDuty`; `ClosingCard` · `web-shell/workspace` | DEFER | Dùng F01-43 và F01-64 | Đóng ngày do Kế toán | — | — |
| F06-12 | Đơn nghỉ phép, chấm công | Không có | — | DEFER | — | Nhân sự không thuộc Cake | — | — |

### 3.4 Mỗi chức năng để lại gì trên trục `contact_id`

| Chức năng | Ghi gì, dòng sổ / bằng chứng | Đọc lại ở Contact 360 | App khác tham chiếu |
|---|---|---|---|
| F01-49, F03-31, F03-32 lưu thông tin | Danh tính `phone` / `email` + dòng `identity`; địa chỉ, cỡ giữ mã tin nguồn | Khối Thông tin, có nút về tin gốc | `cake.contact.lookup` theo số |
| F01-48, F06-06 ghi chú, nhắc tên | `entity_activities` + dòng `note` không chứa chữ | Khối Ghi chú và dòng thời gian | Không mở ra ngoài |
| F03-36…39 nhãn | Dòng `tag` khi thực sự đổi; nhãn dựng lại được từ sổ | Nhãn, ai gắn, lúc nào | Phân khúc; báo cáo L5 |
| F01-50, F03-45…49 việc | Dòng `task` mỗi lần đổi, kèm `doc_ref` và kết quả | Việc kế tiếp, lịch sử kết quả | `cake.care-task:<id>` |
| F01-42, 43 giao, bàn giao; F06-09 ngưng nhân viên | Dòng `assign`, có mã bàn giao | Ai giữ khách, từ khi nào | Báo cáo tải L5 |
| F01-44 chống trùng; F01-45, 46 tin mẫu | Tin gửi là dòng `message`; `dims` thêm mã mẫu, cờ "vẫn gửi" | Tin trong dòng thời gian | Báo cáo mẫu dùng nhiều |
| F01-58…61 đơn, giao, thu, trả | Chứng từ của CRM theo khuôn chung (L4) + dòng `document` mỗi mốc, chỉ giữ `doc_ref` và mốc | Đơn, đã thu, còn thiếu, hàng trả | Kế toán nhận chứng từ kèm `contact_id` |
| F01-62 dấu Kế toán | Bằng chứng nằm ở hàng giao chứng từ (L4); không thêm dòng sổ khách | Dấu trên từng đơn | Kế toán là chủ trạng thái ghi sổ |
| F01-63, 64 cuối ngày | Không ghi khi xem. Mỗi thao tác xử lý để lại dòng `document` hoặc `task` của nó | Kết quả của từng đơn | Kế toán đọc chứng từ, không đọc danh sách này |
| F03-44 giai đoạn, người chăm sóc | Dòng `stage` / `assign` | Đầu hồ sơ | Phân khúc |
| F03-34 đơn từ Kiot | Không chép đơn | Đơn Kiot kèm nguồn, giờ đọc | Kiot là chủ đơn của Kiot |
| F03-35 công nợ | Không ghi số; chỉ liên kết đối tượng ở `contact_links` | Số dư, ngày số liệu, giờ đọc | Kế toán là chủ số |
| F03-50 đồng thuận | Bảng chỉ thêm `contact_consents` + mã tin làm chứng | "Không nhận tin quảng cáo từ …" | Send Guard, chiến dịch |
| F03-51…54 chiến dịch | Dòng `broadcast_target` từng người, kể cả bị loại và lý do | "Đã nhận chiến dịch X" | Báo cáo L5 |
| F03-40 phân khúc | Không ghi vào khách; chỉ lưu điều kiện | Khách đang thuộc phân khúc nào | Chiến dịch chụp lại lúc duyệt |
| F03-41 nhập, F03-42 xuất | Nhập: danh tính `asserted` + dòng `identity` theo lô. Xuất: bằng chứng lệnh của lõi | Nguồn "nhập từ tệp" | — |
| F01-30…41, 47, 51…57, 66; F03-30, 33; F06-01…05, 07, 08, 10 | **Không ghi sổ khách**: đây là trạng thái làm việc của nhân viên, màn đọc hoặc cấu hình | Không hiện | Bằng chứng lệnh của lõi |

**Điểm theo thang của phase** (trung bình các dòng không DEFER): Hộp thư và ra đơn trong chat (F01-30…66) 17 % trên 36 dòng; Khách, việc, chiến dịch (F03-30…55) 13 % trên 24 dòng; Việc nội bộ, nhân viên (F06-01…12) 18 % trên 10 dòng; cả lane 16 % trên 70 dòng. Đây là điểm theo nghiệp vụ Cake tự đặt ra, không so với sản phẩm khác.

## 4. Thiết kế

### 4.1 Màn "Chăm sóc khách" — đặc tả cho mockup

Mockup là việc đầu tiên. Mỗi vùng dưới đây là một khối dữ liệu độc lập: một khối lỗi thì các khối khác vẫn dùng được.

```text
┌──────┬───────────────┬──────────────────────────┬──────────────┐
│ Điều │ Danh sách     │ Làm việc                 │ Hồ sơ 360    │
│ hướng│ (hội thoại    │ đầu khung · dải việc     │ (gập được)   │
│      │  hoặc việc)   │ tin · gợi ý lưu · ô soạn │              │
└──────┴───────────────┴──────────────────────────┴──────────────┘
          sheet: đơn · thu tiền · trả hàng · hẹn việc · bàn giao · ghép
```

| Vùng | Nội dung | Thao tác chính | Thành phần lõi dùng thẳng |
|---|---|---|---|
| **1 Điều hướng** | Năm mục: Hộp thư, Khách hàng, Việc, Sản phẩm & đơn (có Cuối ngày), Báo cáo. Cài đặt và kênh nằm cuối. Mục chưa làm thì không hiện (nay `apps/web/src/app/Shell.tsx:31-47` hiện mục dẫn tới màn trống) | Số trên "Việc" = việc quá hạn của tôi | `SideNav`, `MobileNav`, `MenuSearch` (`web-shell/nav-kit`), `NotificationBell` (`web-shell/notify-bell`) |
| **2 Danh sách** | Tab: Của tôi · Chưa trả lời · Đến hạn · Tất cả. Ô tìm. Nút lọc: tài khoản, loại hội thoại, nhãn, người giữ. Mỗi dòng: tên, kênh, câu cuối, phút chờ, người giữ, nhãn, hạn gần nhất | Chọn nhiều ⇒ giao, gắn nhãn, đánh dấu đã đọc | `Tabs`, `Search`, `Chip`, `Badge` (`web-shell/ui-kit`), `BulkActionBar`, `useSelection` (`web-shell/list-actions`) |
| **3 Làm việc** | Đầu khung: tên, kênh, người giữ, ai đang xem. Dải việc: việc mở gần nhất của khách. Dòng tin và dòng nghiệp vụ (đơn, ghi chú, đổi người giữ) xen theo giờ. Thẻ gợi ý lưu ngay dưới tin có số / địa chỉ. Ô soạn có hai chế độ nhìn khác hẳn nhau: **Trả lời khách** và **Ghi chú nội bộ** | Menu mỗi tin: Trả lời, Hẹn việc, Lưu vào hồ sơ, Ghi chú | `SplitPane` (`web-shell/quick-view`), `useKeptDraft`, `localDraftKeeper` (`web-shell/dock-kit`), `RowActionMenu` |
| **4 Hồ sơ 360** | Thứ tự: danh tính + kênh → người giữ và việc kế tiếp → thông tin đã lưu (số, địa chỉ, cỡ…) kèm nguồn → đơn và giao hàng → công nợ (chỉ đọc, ghi nguồn và giờ) → ghi chú → tệp | Sửa tại chỗ qua sheet; mở trang 360 đầy đủ | `QuickView`, `State`, `Locked` |
| **5 Sheet** | Đơn, thu tiền, trả hàng, hẹn / xong việc, bàn giao, ghép | Tiêu đề là động từ + đối tượng; lỗi hiện trong sheet; bấm Esc khi có chữ thì hỏi | `Sheet`, `Confirm` (`web-shell/ui-kit`), `DateTimeInput` (`web-shell/filter-kit`), `ListPicker` (`web-shell/picker-kit`) |

**URL giữ vị trí** (R-WEB-2): `#/inbox?view=mine|waiting|due|all&account=&kind=&tag=&owner=&q=&conv=&panel=360&sheet=order|payment|return|task|handover&doc=`. Bộ lọc thay lịch sử, mở hội thoại thì thêm lịch sử. Vị trí cuộn của danh sách giữ trong bộ nhớ theo bộ lọc. Không tự chọn hội thoại đầu tiên khi URL thiếu `conv` (nay `Inbox.tsx:55` tự chọn), vì khi có "đã đọc theo người", tự mở sẽ đánh dấu đọc nhầm.

**Trạng thái mỗi khối:**

| Trạng thái | Người dùng thấy | Không được làm |
|---|---|---|
| Đang tải | Khung xám đúng chiều cao | Nhảy bố cục |
| Trống | Lý do theo bộ lọc + một nút (bỏ lọc, nối kênh) | "Không có dữ liệu" trơ trọi |
| Lỗi | Câu lỗi, cách xử lý, Thử lại, mã tra cứu | Xoá chữ đang soạn |
| Không có quyền | Thiếu quyền gì, hỏi ai | Hiện số 0 |
| Mất mạng | Dải trên cùng "Mất kết nối, đang giữ nháp trên máy"; danh sách cũ còn đọc, ghi giờ cập nhật cuối; nút Gửi khoá | Xếp hàng gửi ngầm rồi tự gửi khi có mạng, vì có thể gửi trùng |
| Kênh đứt | Khung chat báo tài khoản nào đứt; vẫn ghi chú, hẹn việc, ra đơn được | Khoá cả màn |

**Giữ nháp:** khoá `care:<tenant>:<user>:<conversation>:reply|note|cart`. Dùng `localDraftKeeper(sessionStorage)`: qua được F5, mất khi đóng thẻ, và phải xoá khi đăng xuất vì nháp có thể chứa dữ liệu khách. `useKeptDraft` chỉ đọc bản giữ lúc dựng, nên `InboxChat` phải có `key={conversationId}`. Chỉ xoá nháp khi lệnh gửi của **đúng hội thoại đó** được nhận.

**Phím tắt:** giữ ↑ ↓ Enter / Esc đang có. Thêm `Ctrl+K` bảng lệnh, `T` hẹn việc, `N` ghi chú, `L` nhãn, `G` giao, `O` đơn, `P` hồ sơ. Phím đơn chỉ chạy khi con trỏ không ở ô nhập. Thứ tự Tab: danh sách → tin → ô soạn → hồ sơ.

**Điện thoại (≤ 640 px):** một cột, ba tầng theo URL: danh sách → `conv` → `panel=360`; nút quay lại của trình duyệt lùi đúng tầng. Sheet chiếm trọn màn, nút chính dính đáy, vùng chạm ≥ 44 px.

**Khuôn giao diện:** theo khuôn chung của ba trụ. Kiot dựng màn từ `@bizcity/web-shell/ui-kit`, `filter-kit`, `data-grid`, `ui-kit-css`, `screen-css`; Kế toán cũng dùng `ui-kit`, `filter-kit`, `list-actions`, `notify-bell`. Cake mới dùng của lõi phần chân trang, `slots`, `inspector-bar` và lời gọi action, còn lại vẽ bằng `packages/ui-kit`. Mockup vì vậy dùng token và thành phần của lõi. Phần chỉ có ở chat (bong bóng tin, ô soạn, thẻ gợi ý lưu) là của Cake nhưng lấy màu, cỡ chữ, khoảng cách từ token của lõi. [60-UI](../../architecture/60-UI.md) còn lấy hình của một ứng dụng khác làm chuẩn, chờ Q020-L3-1.

**Khối dữ liệu trong hồ sơ 360, theo chủ dữ liệu:**

| Khối | Chủ dữ liệu | Đọc bằng gì | Luôn hiện kèm | Chưa nối | App chủ không trả lời |
|---|---|---|---|---|---|
| Đơn CRM, đã thu, còn thiếu | **CRM** | Chứng từ của Cake (L4) | "Đơn CRM" + mốc hiện tại | Vẫn đủ | Không phụ thuộc |
| Đơn mua tại cửa hàng | Kiot | `kiot.customer.orders` (`apps/api/src/actions/khach.ts:53` ở open-kiot, tra theo mã khách). Quyền hiện là quyền bán tại quầy; cách Cake gọi do L4 chốt | "Open Kiot · đọc lúc 10:42" | Ẩn khối | Lần đọc gần nhất + lỗi + Đọc lại |
| Tồn kho | Kế toán, qua `cake.stock.read` | Hợp đồng đang có | Nguồn, giờ đọc | "Chưa biết tồn" | Không hiện số 0 |
| Công nợ | Kế toán | `cake.partner.get` đã trả `asOf`, `readAt`, `error` | "Kế toán · số liệu ngày … · đọc lúc …" | Nói chưa nối, không có số | Số đọc gần nhất + lỗi |

Không chép đơn Kiot hay số dư Kế toán vào Cake thành bản thứ hai; nút trong khối mở đúng chứng từ ở app chủ. "Còn thiếu theo đơn CRM" và "Công nợ theo Kế toán" là hai con số có tên riêng, **không cộng vào nhau**: số thứ hai đã gồm đơn CRM được ghi sổ. Kiot cũng có `kiot.customer.debt` (đơn còn nợ tại cửa hàng), cùng lý do nên không cộng.

### 4.1a Đơn trong khung chat, đi hết vòng đời

Dòng đơn nằm ngay trong dòng chat, đúng chỗ đơn được lập, và lặp lại ở hồ sơ 360. Nó gồm: số đơn · tóm tắt món · tổng · đã thu / còn thiếu · mốc giao · dấu Kế toán · **một** nút chính cho bước kế tiếp · menu cho phần còn lại.

| Tình trạng đơn (tên mốc do L4 chốt) | Nút chính | Trong menu | Sheet hỏi gì |
|---|---|---|---|
| Nháp | Chốt đơn | Sửa, Bỏ nháp | Món, giá, người nhận, địa chỉ, thu trước hay thu hộ |
| Đã chốt, chưa giao | Giao hàng | Thu tiền, Sửa, Huỷ | Cách giao, phí ship, mã vận đơn nếu có |
| Đang giao | Đã giao | Giao hỏng, Thu tiền | Giao hỏng cần lý do |
| Đã giao, chưa thu đủ | Thu tiền | Trả hàng, Hẹn việc nhắc | Số tiền (điền sẵn phần thiếu), hình thức, ngày |
| Đã giao, đã thu đủ | Không có | Trả hàng, Hẹn chăm sau mua | Món trả, số lượng, lý do, hoàn tiền thế nào |
| Huỷ / đã trả hết | Không có | Lập đơn mới từ đơn này | — |

**Giao, thu tiền và ghi sổ là ba trục riêng**, không gộp vào một trạng thái: một đơn có thể đã giao, chưa thu, và đang chờ đối chiếu. Máy chủ trả `allowed[]`; màn không tự suy ra nút. Mỗi lần bấm dùng một khoá lệnh, nên bấm hai lần không thu hai lần. Sau khi chốt, giao hoặc thu, ô soạn được **điền sẵn** câu báo khách; nhân viên đọc rồi mới bấm gửi, vì báo khách là hành động gửi ra ngoài. Nếu ô soạn đang có chữ thì câu báo hiện thành gợi ý, không đè lên.

**Dấu Kế toán** đọc từ trạng thái giao chứng từ. Kiot đã có bảng này (`DELIVERY_STATUSES`, `apps/api/src/ke-toan/trang-thai.ts:6`); L4 dùng cùng bộ thì màn dịch như sau:

| Trạng thái giao | Người bán thấy | Làm gì được |
|---|---|---|
| `not_configured` | Chưa nối Kế toán | Không cần làm gì; đơn vẫn chạy đủ |
| `queued`, `sending`, `rejected_retryable` | Chờ gửi | Không cần làm gì; hệ thống gửi lại |
| `pending` | Chờ đối chiếu | Chờ người có quyền đóng ngày |
| `accepted_error`, `rejected_blocked` | **Bị giữ** + lý do của Kế toán | Sửa đúng chỗ rồi gửi lại, hoặc chuyển trưởng ca |
| `unknown_timeout` | Chưa rõ, đang tra lại | Không cho lập đơn thay thế |
| `posted` | Đã ghi sổ | Đơn khoá sửa; sai thì trả hàng / chứng từ điều chỉnh |
| `cancelled` | Đã huỷ ở Kế toán | — |

Chỉ hiện "Đã ghi sổ" khi Kế toán nói `posted`. CRM không định khoản, không đóng ngày, không tự ghi sổ.

### 4.1b Cuối ngày

Màn `#/orders/day-end?date=&owner=&view=` *(đề xuất)*: một hàng số ở trên, danh sách bên dưới; bấm số là lọc danh sách.

| Khối | Gồm | Người bán làm | Trưởng ca làm |
|---|---|---|---|
| **Chưa thu tiền** | Đơn đã giao còn thiếu tiền; tách "thu hộ, hãng chưa trả" | Thu tiền, nhắn khách, hẹn việc | Giao người khác theo |
| **Chưa giao** | Đơn đã chốt chưa giao, và đang giao quá số ngày đã đặt | Giao, giao hỏng, huỷ | Như trên |
| **Bị Kế toán giữ** | Dấu "Bị giữ" + "Chưa rõ" | Sửa thông tin mình có quyền | Xem theo mã lỗi, sửa nhóm giống nhau |
| **Nháp còn treo** | Nháp lập hôm nay | Chốt hoặc bỏ | Nhắc |
| **Hàng trả hôm nay** | Trả chưa hoàn tiền | Hoàn tiền | Kiểm lý do |

- Người bán thấy đơn của mình; trưởng ca thấy theo phạm vi, có cột người bán và tổng theo người.
- Đơn chưa xong không tự biến thành việc. Bấm "Hẹn việc" mới tạo, để không ai nhận hàng chục việc mỗi tối.
- Khi nối Kế toán, đầu màn có một dòng chỉ đọc: "Ngày 01/01 ở Kế toán: chưa đóng · còn 2 đơn CRM chặn". Đóng ngày làm ở Kế toán. Phễu nhận theo ngày của Kế toán hiện chưa nhận nguồn CRM (L4), nên trước khi có, dòng này ghi "chưa đọc được", không đoán.
- Tổng tiền thu theo hình thức hiện để đối chiếu két và sao kê; đây là số theo phiếu thu CRM, ghi rõ nguồn.
- Xem hết danh sách là 1 thao tác từ mục Đơn; tới đúng chỗ sửa của một đơn là 2.

### 4.1c Kết nối Kế toán

Thay màn `apps/web/src/screens/orders/PosLinkSettings.tsx`. Chữ "cửa hàng" theo nghĩa Open POS đang nằm ở `i18n/vi/orders.ts`, `i18n/vi/staff.ts`, `ContactOrders.tsx`, `OrderSheet.tsx` và bản giả lập (`packages/action-client/src/mock/handlers-orders.ts`, `handlers-apikeys.ts`); tất cả đổi cùng một PR.

| Trạng thái | Hiện | Nút |
|---|---|---|
| Chưa nối | "Đơn, thu tiền, trả hàng vẫn dùng đủ. Nối để Kế toán nhận và ghi sổ." | Kết nối |
| Đang thử | Từng bước: tới được máy chủ, khoá đúng, đủ quyền, đúng đơn vị | Huỷ |
| Đã nối | Đơn vị, chi nhánh, lần gửi cuối, số chứng từ chờ gửi / bị giữ | Thử lại, Tạm dừng, Xem đơn bị giữ |
| Lỗi | Bước nào hỏng, hỏi ai; đơn vẫn lập được và nằm ở "Chờ gửi" | Sửa, Thử lại |
| Không có quyền | Ai cấu hình được | — |

Khoá chỉ hiện dạng che, không đọc lại được. Công nợ và tồn đang đọc Kế toán bằng địa chỉ lấy qua `ketoanLinked` (`apps/api/src/orders/partner.ts:9,24`); hàm này đọc bảng `tenant_links` (`apps/api/src/orders/service.ts:81`), không đọc `pos_links`, nên gỡ đường Open POS không làm mất hai khối đó.

### 4.2 Lưu thông tin khách ngay từ tin

1. Hàm thuần `findFacts(text)` *(đề xuất, `packages/contracts/src/cake/facts.ts`)* tìm số điện thoại Việt Nam, email và dòng giống địa chỉ. Đây là luật bằng mã, Cake không gọi mô hình ngôn ngữ. Nội dung tin chỉ là dữ liệu.
2. Màn hiện thẻ "Lưu số 0909… cho chị Hương?". Người bấm sửa được trước khi xác nhận. Không lưu tự động: số trong tin có thể là số người nhận hộ.
3. Người bấm chọn nghĩa: **số của khách** hay **số nhận hàng**. Chỉ số của khách mới thành danh tính.
4. Lệnh `cake.contact.fact-save` *(đề xuất; L0 chủ hợp đồng và kho)*: `{ contactId, conversationId, sourceMessageId, facts: [{ kind: 'phone'|'email'|'address'|'birthday'|'name'|'size', value, role: 'self'|'recipient' }] }`.
   - Số của khách ⇒ danh tính `confidence: 'asserted'` + dòng sổ `kind='identity'`.
   - Địa chỉ, cỡ, ngày sinh ⇒ hồ sơ mềm, giữ `sourceMessageId`, người lưu và giờ.
   - Số `asserted` chưa thành mã đối tượng ở Kế toán; `apps/api/src/orders/service.ts:48-50` chỉ dùng số đã có bằng chứng.
   - Dòng sổ chỉ ghi loại dữ kiện và mã tin nguồn, **không** chép số hay địa chỉ (R-CAKE-PII-1).
5. Số đã thuộc khách khác ⇒ trả `CAKE_IDENTITY_TAKEN` *(đề xuất)* kèm nút "Xem hai khách này". Không tự ghép.

Đọc lại: khối "Thông tin đã lưu" ở 360 hiện giá trị, nguồn và nút nhảy về tin gốc. Đơn CRM giữ bản chụp địa chỉ lúc chốt; app khác tra `contact_id` theo số bằng `cake.contact.lookup`.

### 4.3 Việc chăm sóc

**Vì sao chọn kho việc của lõi.** Đã đọc mã `v0.9.18`:

| Mã lõi | Có gì | Dùng cho việc chăm sóc? |
|---|---|---|
| `entity_tasks` (migration `0010`, `0030`, `0031`, `0033`, `0034`), `platform/entity/collab` | Tiêu đề, người nhận, hạn theo giờ, `open → done / cancelled`, báo người nhận. `0033` ghi rõ đây là kho việc duy nhất | **Có** — giữ người, hạn, đóng / mở |
| `platform/entity/task-seat` | Việc giao cho "vai @ phạm vi", leo thang khi quá hạn. Phạm vi là đơn vị, chi nhánh, kho, đơn vị tổ chức | Sau. Phạm vi của Cake là tài khoản kênh, chưa khớp |
| `platform/entity/workspace`, `web-shell/workspace` (`WorkQueue`) | Hàng việc, nhận việc, bàn giao có xác nhận; đọc từ `entity_tasks` | Dùng dần khi Cake bật `workspace: true` |
| `defineDuty` (`platform/core/workspace/registry`) | Nghĩa vụ theo ngày: danh sách nơi phải làm, kiểm bằng mã, ký chốt | **Không** cho hẹn gọi khách, vì việc phát sinh theo khách, không có phép kiểm và chữ ký. Hợp cho chốt ca |
| `platform/core/workflow` | Bảng chuyển trạng thái khai báo, bắt buộc lý do, `plan()`, `allowed()` | **Có** — giữ bảng chuyển |

Bảng riêng hoàn toàn thì dễ làm hơn, nhưng Cake sẽ phải tự viết chuông báo, hàng việc, leo thang, và việc của Cake không hiện ở bàn làm việc chung với Kiot. Vì vậy tách hai phần: lõi giữ **ai, khi nào, còn mở không**; Cake giữ **khách nào, để làm gì, ra sao**.

**Bốn chỗ lõi chưa đủ**, đã kiểm ở mã:

1. Không có action đổi người hay đổi hạn (tìm `core.task.update`, `reassign` ở tag và nhánh chính: không thấy).
2. `core.task.complete` chỉ cho người nhận hoặc người giao đóng (`collab.ts:108`), nên trưởng ca chưa đóng thay được.
3. `ref` phải trỏ thực thể khai bằng `defineEntity` hoặc chứng từ (`collab.ts:23-43`). Bảng `contacts` khoá bằng `contact_id`, không có cột `id`, nên không trỏ thẳng tới khách được. Lối đi: `ref = cake.care-task:<id>`, trỏ tới dòng `care_tasks`.
4. Bản ghim `0.9.7` chưa có `due_at`; phải lên `0.9.18` trước.

**PROPOSE_CORE** (một PR nhỏ ở open-backend):

```ts
// @bizcity/platform/entity/tasks — đề xuất
createTask(tx, tenantId, { ref, title, assignee, dueAt, actor }): Promise<TaskRow>
updateTask(tx, tenantId, id, { assignee?, dueAt?, reason, version, actor }): Promise<TaskRow>
closeTask(tx, tenantId, id, { cancel, reason?, version, actor }): Promise<TaskRow>
registerTaskOwner(refKey, { completeAction }): void
// core.task.complete từ chối ref này và chỉ đúng action phải dùng, như duty_id hiện nay
```

App kiểm quyền rồi gọi trong giao dịch của mình. Trong lúc chờ, tạo và đóng việc có thể gọi `taskCreateAction.handler` / `taskCompleteAction.handler` với `ActionContext`; hiện `cakeCtx` (`apps/api/src/actions.ts`) chưa mang ngữ cảnh đó sang handler. S020-306 chạy thử lối này trước. Đổi người và đổi hạn phải chờ PR lõi: Cake không `UPDATE` thẳng bảng của lõi.

**Bảng `care_tasks`** *(đề xuất; số migration do điều phối cấp; RLS FORCE)*:

| Câu hỏi | Cột |
|---|---|
| Khoá, nối lõi | `id bigint`, `tenant_id`, `core_task_id` (UNIQUE), `version` |
| Việc gì | `contact_id` (trống chỉ khi `intent='internal'`), `intent` (`call_back` · `quote_follow` · `order_follow` · `after_sale` · `complaint` · `win_back` · `internal`), `next_action` (≤ 200 ký tự) |
| Ở đâu | `conversation_id`, `channel_account_id`, `source_message_id` |
| Chứng từ | `doc_ref` |
| Đang thế nào | `started_at`, `wait_reason`, `wait_until`, `wake_on_reply` |
| Kết quả | `outcome` (`reached` · `ordered` · `resolved` · `no_answer` · `refused` · `not_needed`), `outcome_reason`, `evidence_ref` (mã tin hoặc `doc_ref`) |
| Nguồn | `source` (`manual` · `automation` · `suggested`), `source_key` (UNIQUE theo đơn vị), `prev_task_id` |

Ai nhận và hạn **không** chép sang đây; đọc từ `entity_tasks`.

**Trạng thái là hàm thuần**, không lưu cột trạng thái thứ hai:

```ts
careTaskState({ coreStatus, startedAt, waitReason, waitUntil, now })
// done | cancelled  ⇐ coreStatus
// waiting           ⇐ open, có waitReason, waitUntil > now
// doing             ⇐ open, có startedAt, không còn chờ
// new               ⇐ open, còn lại
dueState({ state, dueAt, now })  // none | upcoming | soon | overdue; việc đã đóng luôn none
```

| Từ \ Lệnh | `start` | `wait` | `finish` | `cancel` | đổi người / hạn |
|---|---|---|---|---|---|
| `new` | `doing` | `waiting` | `done` | `cancelled` | giữ `new` |
| `doing` | từ chối | `waiting` | `done` | `cancelled` | giữ `doing` |
| `waiting` | `doing` | `waiting` (hẹn lại) | `done` | `cancelled` | giữ `waiting` |
| `done`, `cancelled` | từ chối | từ chối | từ chối | từ chối | từ chối |

- `wait` cần lý do và `wait_until`. `finish` cần `outcome`; `no_answer` và `refused` cần thêm lý do; `ordered` cần `doc_ref`. `cancel` cần lý do. Đổi hạn cần lý do.
- Không mở lại việc đã đóng. Làm tiếp thì tạo việc mới có `prev_task_id`; sheet xong việc có ô "Hẹn việc kế tiếp".
- Khách nhắn lại thì việc đang chờ có `wake_on_reply` được xoá phần chờ. Tin của khách **không** tự đóng việc.
- Hết giờ chờ không cần vòng nền: hàm tự trả `doing` hoặc `new`.
- Mọi lệnh gửi `version`; lệch ⇒ `CONFLICT`.

Bảng chuyển khai bằng `parseWorkflow` của lõi; đổi người / hạn là lệnh riêng vì `Workflow` không khai được chuyển "giữ nguyên trạng thái". **Vector** đặt ở `packages/contracts/test/care-task.vectors.json`: đủ 25 ô của bảng trên, cộng các ca chờ đúng bằng giờ hiện tại, chờ đã qua khi đã / chưa bắt đầu, thiếu lý do, `ordered` thiếu chứng từ, việc đóng quá hạn, không có hạn, lệch múi giờ. Web, API và test cùng đọc một tệp.

**Action** *(đề xuất)*: `cake.care-task.list`, `.get`, `.create`, `.start`, `.wait`, `.reschedule`, `.assign`, `.finish`, `.cancel`; REST `/api/v1/care-tasks…`. Đầu ra kèm `state`, `due`, `allowed[]` để màn không tự suy luật.

| Quyền *(đề xuất)* | Cho |
|---|---|
| `cake:viec-xem` | Thấy việc mình nhận, mình giao, hoặc thuộc hội thoại trong phạm vi (`scope.ts`). `cake:all-inbox-xem` thấy hết |
| `cake:viec-lap` | Tạo việc cho mình; bắt đầu, chờ, xong, huỷ việc của mình |
| `cake:viec-giao` | Giao và đóng việc của người khác; mặc định `manager`, `owner` |

Giao việc phải kiểm người nhận đang hoạt động **và** thấy được hội thoại; nếu không, trả `CAKE_ASSIGNEE_OUT_OF_SCOPE` *(đề xuất)*. Ngoài phạm vi thì 404 như hội thoại.

**Để lại trên trục:** mỗi lần tạo, đổi người, đổi hạn, đóng ⇒ một dòng `touch_ledger kind='task'`, `dims = { task, verb, intent, outcome, doc_ref, by }`, không có chữ tự do. 360 đọc: việc kế tiếp, lịch sử kết quả. App khác tham chiếu bằng `cake.care-task:<id>` và `contact_id`.

### 4.4 Đến hạn, SLA, nhắc

- SLA trả lời là số dẫn xuất, không sinh việc: `tin chưa trả lời cũ nhất + số phút`. Khoá cài đặt `bizcity.cake.reply_sla_minutes` *(đề xuất)*, đặt theo đơn vị hoặc tài khoản kênh. **Chưa đặt thì chỉ hiện số phút chờ**, không gọi là quá hạn.
- Tab Đến hạn gồm: việc của tôi tới hết hôm nay hoặc đã quá, và hội thoại trong phạm vi đã quá SLA. Mỗi dòng ghi rõ vì sao nó ở đây.
- Vòng `cake.care-task-due` *(đề xuất, `loops.ts`, bọc `leased`)* gọi `sendNotification` với `dedupeKey` gồm mã việc, loại nhắc và hạn. Chạy lại không báo trùng; đổi hạn thì báo lại đúng một lần.
- Quá hạn thêm một khoảng thì báo người có `cake:viec-giao`. Khoảng này cũng là cài đặt.

### 4.5 Hai người cùng một khách, và bàn giao ca

**Chống trả lời trùng, hai lớp.** Lớp nhìn: màn báo "Hùng đang soạn", tín hiệu ngắn hạn, mất thì thôi. Lớp chặn: `cake.message.send` nhận thêm `seenMessageId`; nếu sau tin đó đã có tin ra của **người khác**, máy chủ trả `CAKE_REPLY_COLLISION` *(đề xuất)* kèm tin kia, giữ nguyên nháp, và cho nút "Vẫn gửi". Lớp hai là hợp đồng gửi, phối hợp với L2.

**Bàn giao ca:** `cake.shift.handover` *(đề xuất)* nhận danh sách hội thoại và việc, người nhận, lời nhắn. Mỗi hội thoại một dòng sổ `assign` có cùng mã bàn giao; mỗi việc đổi người qua lõi; người nhận được báo một lần. Kết quả trả theo từng dòng, dòng lỗi không kéo đổ dòng khác. Nhờ dòng sổ, 360 của khách trả lời được "vì sao Hùng đang giữ khách này".

### 4.6 Ghi chú nội bộ

Dùng `logActivity`, `listActivities`, `notifyMentions` của `platform/entity/entity` và `platform/entity/mentions` với khoá `cake.contact`; hai hàm đầu nhận `contact_id` dạng chữ, không cần khai thực thể. Kèm dòng sổ `kind='note'` không chứa nội dung. Hạn chế: `entity_activities` chỉ thêm, nên khi khách yêu cầu xoá dữ liệu thì chưa xoá được chữ. PROPOSE_CORE: `redactActivity(tx, tenantId, id, reason)`. Khung ghi chú nhắc nhân viên không chép số thẻ hay mật khẩu của khách.

### 4.7 Nhãn, phân khúc, danh bạ

- **Nhãn dùng chung** là danh mục `cake.label`; mọi màn đọc từ đó. Gắn nhãn lưu tên như nay; đổi tên nhãn phải qua lệnh riêng ghi từng khách, không sửa dòng sổ cũ.
- **Nhãn hai chiều:** bảng nối nhãn Cake ↔ nhãn kênh theo từng tài khoản. Kênh đổi ⇒ dòng sổ có nguồn kênh. Cake đổi ⇒ một lệnh ra kênh có khoá; tiếng vọng của chính lệnh đó không ghi lần hai. Hợp đồng kênh chưa có loại sự kiện nhãn (tìm trong `packages/contracts/src/cake/touch.ts` và [25-KET-NOI-KENH](../../architecture/25-KET-NOI-KENH.md)), nên BLOCKED ở L2.
- **Phân khúc** *(đề xuất `cake.segment`, lớp record)* lưu **điều kiện**, không lưu danh sách khách. Mở ra là tính lại theo phạm vi người xem. Chiến dịch chụp danh sách lúc duyệt.
- **Nhập danh bạ:** đọc tệp bằng `readSheet` (`platform/core/sheet-read`), chạy thử trước, rồi đưa từng dòng qua bộ giải danh tính của L0. Số từ tệp là `asserted`, không đủ để tự ghép. Bộ nhập của lõi (`platform/entity/import-jobs`) cần thực thể có cột `id` nên không gắn thẳng vào `contacts`.
- **Xuất:** quyền `cake:contacts-xuat`, tối đa 5 000 dòng, có bằng chứng — đã chốt ở [40-SECURITY-USERS](../../architecture/40-SECURITY-USERS.md).

### 4.8 Đồng thuận, Send Guard, chiến dịch

**Đồng thuận:** bảng chỉ thêm `contact_consents` *(đề xuất)*: khách, kênh hoặc tất cả, mục đích `care | marketing`, `granted | denied`, nguồn, mã tin làm chứng, người ghi, giờ. Dòng mới nhất có hiệu lực. Ghép khách thì **bên từ chối thắng**. Không có dòng nào là "chưa rõ", không coi là đồng ý.

**Send Guard (S011-2)** là một hàm thuần ở kernel, dùng chung cho gửi tay và chiến dịch: `decideSend({ purpose, consent, window, cap, sentInWindow, hours, account, now }) → { allow } | { deny, reason, retryAt? }`. Thiếu trần ⇒ chặn (R-CAKE-SEND-1). L3 viết hàm và vector; L2 gọi trên đường gửi. Canon ghi trần theo **ngày**, khoá cài đặt đang là theo **giờ**: hỏi ở Q020-L3-6.

**Chiến dịch (S011-1, S011-3):** `draft → approved → running ⇄ paused → done | stopped`. Người nhận: `pending → skipped(lý do) | queued → sent | failed | unknown`. Duyệt là chụp danh sách, nội dung và số người bị loại theo từng lý do. `unknown` không bao giờ tự gửi lại. Tài khoản báo cần xác minh hoặc bị giới hạn thì chiến dịch tự `paused`. Mỗi người nhận một dòng `broadcast_target`; 360 hiện "đã nhận chiến dịch X", và tin trả lời sau đó nối được về chiến dịch.

### 4.9 Đo thao tác và p95

Hôm nay **không có số đo nào**. Có sẵn hai kịch bản chạy Chrome thật trên dữ liệu giả lập: `tests/ui/hop-thu-phim.mjs`, `tests/ui/luong-don.mjs`. Chúng chứng minh luồng bấm được, không chứng minh tốc độ.

| Đo gì | Bằng gì *(đề xuất)* | Đạt khi |
|---|---|---|
| Số thao tác | `tests/ui/do-thao-tac.mjs`: bọc `click`, `fill`, `press` để đếm; chạy T1–T7, T10, T11, T16–T20 trên API thật + PostgreSQL, không dùng bản giả lập | Mở khách ≤ 2; lưu đơn ≤ 5; tra lịch sử / chứng từ ≤ 2 (ngân sách handoff) |
| p95 truy vấn | `tools/do-p95.mjs`: gọi HTTP ma trận lọc, bỏ 20 lượt đầu, 200 lượt mỗi ca, 1 và 10 luồng | p95 ≤ 1 giây trên fixture cố định |
| Dữ liệu | `tools/fixture-cham-soc.mjs --seed 20`: 10 000 khách, 12 000 hội thoại, 300 000 tin, 5 tài khoản, 20 nhân viên, 5 000 việc; tên có dấu, trùng tên, khách đã ghép | Hai lần sinh cùng seed cho cùng băm |
| Người thật | 5 nhân viên, T3, T5, T7, T11; ghi trung vị, p95, tỉ lệ xong, lỗi, lời nhận xét | Có biên bản; năm người chỉ đủ tìm lỗi, chưa đủ kết luận thống kê |

Tệp kết quả ghi commit, băm fixture, phiên bản PostgreSQL, cấu hình máy, p50 / p95 / max và số lượt lỗi. Kích thước fixture là đề xuất, chờ Q020-L3-7.

### 4.10 Golden của lane

| Golden | Lane chứng minh thế nào | Nay |
|---|---|---|
| G02 hai tài khoản Zalo, một người | Kernel do L0. Lane kiểm phần màn: hai hội thoại vẫn tách, hiện đúng tài khoản gửi; lưu cùng một số ở hai khách ⇒ báo trùng, không ghép | Trùng tên không ghép: có test. Lưu số: chưa có |
| G05 thiếu quyền / sai đơn vị | Mỗi action mới có ca: thiếu quyền, sai đơn vị, ngoài phạm vi, giao người đã ngưng; kiểm không có dòng sổ, thông báo, việc nào sinh ra | Hội thoại: có `scope.http.test.ts`. Việc: chưa có |
| G16 việc quá hạn | Đồng hồ giả: tạo việc → qua hạn → tab Đến hạn chỉ hiện cho đúng người và trưởng ca → báo một lần → xong kèm kết quả → việc kế tiếp; số báo cáo khớp đếm từ sổ | Chưa có |
| G22 dễ dùng | §4.9 + chụp đủ sáu trạng thái mỗi khối, máy tính và điện thoại | Bàn phím hộp thư trên bản giả lập |

## 5. Độc lập và kết nối

| | S0 — chỉ có CRM | S1 — nối thẳng Kế toán (đường chính) · S2 — thêm Kiot song song | Ngắt rồi nối lại |
|---|---|---|---|
| Hộp thư, ghi chú, nhãn, việc | Đủ trên PostgreSQL của Cake | Hub đưa tin thật vào qua một cửa | Dữ liệu ở nguyên; tin đến muộn dựa trên khoá sự kiện |
| Lưu thông tin khách | Đủ | Chứng từ mang `contact_id` sang Kế toán theo chuẩn khách | `contact_id` không đổi |
| Ra đơn trong chat | **Đủ vòng đời**: chốt, giao, thu, trả | S1: cùng màn, thêm dấu Kế toán. S2: đơn Kiot chỉ hiện để đọc | Đơn lập lúc ngắt nằm ở "Chờ gửi"; quy tắc gửi đơn cũ do L4 |
| Cuối ngày | Chưa thu, chưa giao, nháp, hàng trả | Thêm "Bị giữ" và trạng thái ngày ở Kế toán | Dòng Kế toán ghi giờ đọc cuối |
| Việc sau mua | Từ đơn CRM đã giao | S2: thêm từ đơn Kiot, `source_key = <doc_ref>:after_sale` | Sự kiện tới lại không sinh việc thứ hai |
| Chiến dịch | Soạn, chọn người, đếm người bị loại; chưa gửi | Hub gửi theo Send Guard | Đang chạy thì `paused`; người tiếp tục bằng tay |
| Bàn làm việc chung | Tab Việc của Cake | `WorkQueue` của lõi thấy việc Cake khi cùng một bản cài | Hai bản cài khác nhau: chỉ mở qua liên kết |

Chuyển đơn CRM cho Kiot thực hiện là chế độ tuỳ chọn, ưu tiên thấp: khi đó Kiot thành nguồn, dòng đơn trong chat chỉ còn đọc. Tắt mọi kết nối thì không nút nào giả vờ chạy: nút khoá nói lý do và cách mở.

Đơn cũ từng gửi theo đường Open POS vẫn hiện ở chat và 360, chỉ đọc, ghi "Đơn trước ngày đổi đường"; cách giữ dữ liệu do L4. Việc nộp chứng từ trái vài câu trong canon hiện tại của Cake (R-CAKE-SIB-2, ADR-0004 mục 7); L4 đề xuất ADR thay, tệp này không sửa canon. Dấu Kế toán chỉ bật sau khi ADR được duyệt; phần giao, thu, trả ở S0 không phải chờ.

## 6. Danh sách việc

| Mã việc | Việc | Repo | Tệp chính | Phụ thuộc | Xong khi | Golden |
|---|---|---|---|---|---|---|
| S020-301 | **Mockup HTML** năm vùng: 4 tab danh sách, khung chat, thẻ gợi ý lưu, hồ sơ 360, 6 sheet, đơn ở mọi mốc, Cuối ngày, Kết nối Kế toán, 6 trạng thái, điện thoại | open-cake | `docs/ui/care/` *(đề xuất)* | Q020-L3-1 | Chủ duyệt; mở được không cần máy chủ; dữ liệu ghi rõ là ví dụ | G22 |
| S020-302 | Quan sát 3–5 người trực chat, đếm lại T1–T20 | open-cake | biên bản trong thư mục phase | Q020-L3-8 | Biên bản không có dữ liệu khách; sửa lại §2.2 | G22 |
| S020-303 | Giữ nháp theo hội thoại; mất mạng; nút Nhắn tin mở đúng hội thoại; hồ sơ và sheet lên URL | open-cake | `Inbox.tsx`, `InboxChat.tsx`, `Contact360.tsx` | Lõi 0.9.18 | Test: gõ ở A, sang B thì B trống, về A còn chữ; F5 còn; gửi A không xoá B; đăng xuất là sạch | G22 |
| S020-304 | Danh sách: tìm không dấu và theo số, chờ lâu nhất trước, đọc theo người, ghim, nhiều tài khoản, lọc trước khi phân trang (tách 2 PR: truy vấn, rồi màn) | open-cake | `care/inbox.ts`, migration | 301 | Test PG: "huong" ra "Hương"; hai người đọc độc lập; lọc không làm trang thiếu dòng | G05, G22 |
| S020-305 | **PR lõi:** `createTask`, `updateTask`, `closeTask`, `registerTaskOwner` | open-backend | `packages/platform/src/entity/` | Q020-L3-2 | Test lõi: đổi người / hạn có lý do, lệch `version` bị từ chối, sai đơn vị bị từ chối | G05, G16 |
| S020-309 | Nhận dạng và lưu số, địa chỉ, hồ sơ từ tin | open-cake | `contracts/src/cake/facts.ts` *(đề xuất)*, action của L0 | L0, 301 | Bộ câu mẫu tiếng Việt có ca sai; số trùng không ghép; sổ không chứa số | G02 |
| S020-329 | Màn **Kết nối Kế toán** thay `PosLinkSettings.tsx`; bỏ chữ "cửa hàng" theo nghĩa Open POS ở web, i18n và bản giả lập | open-cake | `screens/orders/`, `i18n/vi/orders.ts`, `i18n/vi/staff.ts` | 301, L4 | Tìm `pos-link`, "gửi sang cửa hàng" trong `apps/web` và `packages/action-client`: 0 kết quả; chưa nối thì khối đơn vẫn chạy | G22 |
| S020-310 | Sheet đơn điền sẵn từ hồ sơ, nút chính là **Chốt đơn** | open-cake | `OrderSheet.tsx` | 309, L4 | T7 còn 5 thao tác, chạy trên API thật khi chưa nối gì | G22 |
| S020-326 | Dòng đơn trong chat: giao, thu tiền, trả hàng, huỷ, dấu Kế toán | open-cake | `InboxChat.tsx`, `screens/orders/` | 301, L4 | Đi hết T16–T18 ở S0; nút chỉ hiện theo `allowed[]`; mỗi mốc một dòng `document` | G22 |
| S020-327 | Màn Cuối ngày cho người bán và trưởng ca | open-cake | `screens/orders/DayEnd.tsx` *(đề xuất)* | 326, L4 | Tổng khớp chi tiết; đúng phạm vi; đơn bị giữ hiện nguyên lý do của Kế toán | G05 |
| S020-328 | Khối đơn 360 gộp hai nguồn | open-cake | `ContactOrders.tsx` | 326, L4 | Tắt Kiot thì đơn CRM vẫn đủ; mỗi đơn có nhãn nguồn, không cộng đôi | G22 |
| S020-311 | Ghi chú nội bộ + nhắc tên | open-cake | `care/notes.ts` *(đề xuất)* | 301 | Ghi chú không vào đường gửi; người ngoài phạm vi không nhận nhắc tên | G05 |
| S020-306 | Hợp đồng việc: hàm thuần, 25 ca chuyển, vector; chạy thử gọi handler việc của lõi trong giao dịch Cake | open-cake | `packages/contracts/src/cake/care-task.ts` *(đề xuất)* | Lõi 0.9.18 | Vector xanh ở web và API; ghi kết luận chạy thử | G16 |
| S020-307 | Bảng `care_tasks`, action, sheet hẹn / xong việc, dải việc kế tiếp, tab Đến hạn; ngưng nhân viên thì trả việc (tách PR API và PR màn) | open-cake | `apps/api/src/care/tasks.ts` *(đề xuất)* | 301, 305, 306 | Test PG + kịch bản G16; ngoài phạm vi ⇒ 404, không sinh thông báo | G05, G16 |
| S020-308 | SLA trả lời, vòng nhắc hạn, chuông báo | open-cake | `loops.ts`, khung màn | 307 | Đồng hồ giả: báo đúng một lần, đổi hạn báo lại; chưa đặt SLA thì không có "quá hạn" | G16 |
| S020-312 | Nút giao hội thoại; kiểm người nhận còn hoạt động và thấy được kênh | open-cake | `commands.ts`, `InboxChat.tsx` | 301 | Người đã ngưng ⇒ từ chối, không có dòng sổ | G05 |
| S020-313 | Bàn giao ca | open-cake | `care/handover.ts` *(đề xuất)* | 307, 312 | Một dòng lỗi không kéo đổ dòng khác; người nhận có một thông báo | G05 |
| S020-314 | Chống trả lời trùng + ai đang soạn | open-cake | `contracts`, đường gửi | L2 | Hai người gửi: người sau nhận `CAKE_REPLY_COLLISION`, chữ còn nguyên | G22 |
| S020-315 | Tin mẫu `/mã` có biến | open-cake | `composer-panels.tsx` | 303 | Thiếu biến ⇒ không gửi được | G22 |
| S020-316 | Bố cục điện thoại | open-cake | hộp thư, khung màn | 301 | T13 chạy ở 390 px; nút quay lại đúng tầng | G22 |
| S020-317 | Bảng lệnh + phím nghiệp vụ | open-cake | `Inbox.tsx` | 307, 311 | Chỉ bàn phím đi hết T4, T5 | G22 |
| S020-318 | Mọi màn đọc nhãn từ `cake.label`; rồi làm NỢ-007-1 | open-cake | `InboxChat.tsx`, `Contacts.tsx` | — | Thêm nhãn ở Cài đặt là hiện ở chat, không sửa mã | G22 |
| S020-319 | Phân khúc | open-cake | `contracts`, `Contacts.tsx` | 318 | Đếm khớp danh sách; người khác phạm vi ra số khác | G05 |
| S020-320 | Nhập (chạy thử) và xuất danh bạ | open-cake | `care/import.ts` *(đề xuất)* | L0 | Nhập hai lần không sinh khách đôi; xuất thiếu quyền bị từ chối | G02, G05 |
| S020-321 | Giai đoạn và người chăm sóc của khách | open-cake | kernel, `Contact360.tsx` | L0 | Dựng lại từ sổ khớp trạng thái | G16 |
| S020-322 | Gợi ý việc sau mua | open-cake | `care/tasks.ts` | 307, 326 | Phát lại sự kiện không sinh việc thứ hai | G16 |
| S020-323 | Đồng thuận nhận tin | open-cake | migration, kernel | L0 | Ghép khách: từ chối thắng | G05 |
| S011-2 → 4 → 1 → 3 | Send Guard, trần, chiến dịch, duyệt theo §4.8 | open-cake | module broadcast | 323, L2 | Vector `decideSend`; thiếu trần ⇒ chặn | G05 |
| S012-3 | Bảng cột, lịch, theo người trên kho việc của lõi | open-cake | module tasks | 307 | Kéo cột chỉ tới trạng thái trong `allowed[]` | G16 |
| S020-325 | Đo thao tác + p95 | open-cake | `tests/ui/do-thao-tac.mjs`, `tools/do-p95.mjs` *(đề xuất)* | 304, 307, 326 | Tệp kết quả đủ trường §4.9 | G22 |
| S020-324 | Nhãn hai chiều | open-cake + hợp đồng kênh | chờ | L2 | Tiếng vọng không ghi hai lần | — |

S020-303 làm được ngay khi Cake lên lõi 0.9.18, không chờ mockup vì gần như không đổi hình. Các việc có màn khác chờ S020-301 được duyệt.

## 7. Rủi ro và câu hỏi

| Rủi ro | Cách giữ |
|---|---|
| Kho việc của lõi chưa đổi được người / hạn | PR lõi S020-305 đi trước. Nếu bản phát hành chậm: ra mắt việc "cho mình" (tạo, chờ, xong, huỷ), chưa có giao lại |
| Nhận dạng nhầm số | Luôn là đề xuất, có chọn nghĩa, sửa được trước khi lưu |
| Nháp chứa dữ liệu khách trên máy dùng chung | `sessionStorage`, khoá theo người, xoá khi đăng xuất |
| Quá nhiều thứ trong khung chat | Hồ sơ gập được, thẻ gợi ý bỏ qua được, đo bằng T1–T20 |
| Nhân viên không ghi kết quả việc | Kết quả là danh sách chọn, một chạm; chỉ bắt lý do ở hai loại |
| Khối đơn trong chat hứa nhiều hơn vòng đời L4 có | Nút chỉ hiện theo `allowed[]`; S020-326 phụ thuộc cứng vào L4 |
| Người bán hiểu "Đã giao" là đã ghi sổ | Ba trục hiện riêng; chữ "Đã ghi sổ" chỉ theo Kế toán |
| Chiến dịch làm tài khoản bị giới hạn | Thiếu trần thì chặn; tự dừng; người có quyền mới duyệt |

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q020-L3-1 | [60-UI](../../architecture/60-UI.md) và `packages/ui-kit` đang lấy hình từ ứng dụng khác làm chuẩn, lệch với khuôn của Kiot và Kế toán. Đổi sang khuôn chung của lõi không? | Có. Mockup mới là chuẩn cho màn Chăm sóc khách; màn cũ đổi dần; rà nguồn gốc token, thành phần, ảnh trước lần phát hành kế tiếp |
| Q020-L3-2 | Dùng `entity_tasks` của lõi + `care_tasks`, hay bảng riêng? | Lõi + phần mở rộng, kèm PR S020-305 |
| Q020-L3-3 | Có đặt SLA trả lời mặc định không? | Không. Chỉ hiện phút chờ; chủ đặt số thì mới có "quá hạn" |
| Q020-L3-4 | Khi đồng nghiệp vừa trả lời: chặn hẳn hay hỏi lại? | Hỏi lại, có nút "Vẫn gửi" |
| Q020-L3-5 | Khách "chưa rõ" đồng thuận có được nhận chiến dịch không? | Chỉ khách đã từng nhắn cho đúng tài khoản đó, và tin phải chỉ cách từ chối; còn lại loại. Cần chủ duyệt vì liên quan quy định dữ liệu cá nhân |
| Q020-L3-6 | Trần gửi tính theo ngày (canon) hay giờ (cài đặt)? | Cả hai, chạm mức nào trước thì dừng; sửa canon và khoá cài đặt cùng một PR |
| Q020-L3-7 | Fixture 10 000 khách / 300 000 tin có sát shop lớn nhất dự kiến không? | Dùng tạm; chủ cho số thật thì đổi trước lần đo đầu |
| Q020-L3-8 | Chủ mời được 3–5 nhân viên trực chat cho buổi quan sát không? | Có, 60 phút mỗi người, che tên khách; làm trước khi chốt mockup |
| Q020-L3-9 | Người bán có được tự ghi thu tiền và nhận trả hàng không? | Thu tiền: được, với đơn của mình. Trả hàng đã thu tiền và huỷ đơn đã giao: cần trưởng ca. L4 đặt quyền |
| Q020-L3-10 | Đơn "đang giao" quá mấy ngày thì gọi là trễ ở Cuối ngày? | Để chủ đặt trong cài đặt; chưa đặt thì liệt kê mọi đơn đang giao, không gọi là trễ |
