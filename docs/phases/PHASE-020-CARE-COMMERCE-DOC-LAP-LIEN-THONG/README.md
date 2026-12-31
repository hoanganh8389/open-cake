# PHASE-020 — Open CRM: khách là trục, đơn bán độc lập, nối thẳng Open-Kế toán
<!-- [2027-01-01 01:32 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — mở phase: nghiên cứu sáu lane, kế hoạch và bảng việc -->

> **Việc lộ trình:** W3–W7 · **Áp dụng cho:** cake (có việc ở open-ketoan, open-kiot, open-backend, zalo-hub, bizcity-platform) · **Trạng thái:** ☐ tài liệu xong bản đầu, A1–A4 đã duyệt; chưa viết mã · **Phụ thuộc:** 005, 006, 007, 010, 016, 017, 019
> **Trạng thái từng việc:** [CHECKLIST.md](CHECKLIST.md) · **Thứ tự và hợp đồng phải sửa:** [00-MASTER-PLAN.md](00-MASTER-PLAN.md) · **Ca nghiệm thu và điểm nền:** [60-CA-VANG-VA-BANG-DIEM.md](60-CA-VANG-VA-BANG-DIEM.md)
> **Mục tiêu:** nhân viên trực chat đọc, ghi thông tin, ra đơn, giao, thu tiền và hẹn việc ngay trong một màn; mọi việc về đúng một `contact_id`; đơn chạy đủ khi Open CRM đứng một mình, và khi nối thì vào Open-Kế toán qua phễu Store Day trước khi ghi sổ.
> **Ngoài phạm vi:** định khoản, đóng ngày, ghi sổ (việc của Open-Kế toán); trợ lý hay quy trình tự gửi tin cho khách; chuyển đơn cho Open Kiot thực hiện (tuỳ chọn, đợt cuối).

## Vị trí trong hệ sinh thái

```text
                    Open Backend (chuẩn, chứng từ, quyền, sự kiện)
                                   │
 Open Kiot ── đơn, thu, trả ──┐    │
                              ├─► Open-Kế toán: khớp khách ─► phễu Store Day ─► người đóng ngày ─► ghi sổ
 Open CRM ─── đơn, thu, trả ──┘
     ▲
 các cổng kênh (Zalo, Messenger, Fanpage): hạ tầng thay được
```

Ba trụ là Open Backend, Open Kiot và Open-Kế toán. Open CRM (repo open-cake, trong mã gọi là Cake) đứng trên ba trụ và làm chủ `contact_id`, danh tính kênh, hội thoại, sổ chạm khách, việc chăm sóc và **đơn do chính nó lập**.

| Chế độ | Gồm | Nghĩa |
|---|---|---|
| **S0** | Open CRM một mình | bán, giao, thu, trả, chăm sóc đủ, không cần app nào khác |
| **S1** | Open CRM → Open-Kế toán | đường chính |
| **S2** | Open CRM và Open Kiot cùng nối Open-Kế toán | hai nguồn song song, mỗi đơn đúng một nguồn |

## Quyết định chủ đã chốt (2027-01-01)

| Mã | Quyết định |
|---|---|
| D020-1 | Trung tâm là hệ sinh thái Open Backend, Open Kiot, Open-Kế toán. Không lấy một sản phẩm ngoài làm thước đo. |
| D020-2 | Trọng tâm là nghiệp vụ và trải nghiệm chat: ghi thông tin, ra đơn, gắn nhãn, chăm sóc, quy trình, đa kênh, tất cả về `contact_id`. |
| D020-3 | Đơn của Open CRM là đơn độc lập, song song với Open Kiot, nối thẳng sang Open-Kế toán. |
| D020-4 | Open-Kế toán có phễu Store Day cho Open CRM như với Open Kiot, nhận theo khung chứng từ và khung khách, trước khi ghi sổ. |
| D020-5 | Gỡ đường Open POS cũ. |
| D020-6 | Open CRM được nộp phiếu bán, phiếu trả, phiếu thu của chính mình; không định khoản, không đóng ngày, không ghi sổ (A1). |
| D020-7 | Đơn COD và phiếu thu của Open CRM chờ đóng ngày mới ghi sổ (A2). |
| D020-8 | Khách chưa khớp chắc thì giữ đơn và chặn đóng ngày; chứng từ chỉ điền chỗ trống của khách đang có; áp cho cả Open Kiot (A3). |
| D020-9 | Doanh số tính ngày bàn giao hàng, tiền tính ngày thu (A4). |

<!-- [2027-01-01 01:34 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — chủ duyệt A1–A4 theo đề xuất -->

D020-3 và D020-6 đổi một phần canon hiện hành. Canon chưa được sửa ở đây; việc sửa là S020-430, câu cần sửa nằm ở [00-MASTER-PLAN §4](00-MASTER-PLAN.md).

## Tài liệu của phase

| Tệp | Nội dung |
|---|---|
| [05 — L0](05-LANE-0-TRUC-CONTACT-360.md) | trục `contact_id`, so kernel khách với kernel sổ của Open-Kế toán, khung khách ở cửa nhận |
| [10 — L1](10-LANE-1-LOI-VA-TIN-CAY.md) | lên lõi 0.9.18, khoá theo đơn vị, sự kiện, máy nộp chứng từ |
| [20 — L2](20-LANE-2-KENH.md) | hợp đồng kênh, ảnh và tệp, gửi bền, cách cắm kênh mới |
| [30 — L3](30-LANE-3-CHAM-SOC-KHACH.md) | một ngày của người trực chat, màn Chăm sóc khách, việc, bàn giao, cuối ngày |
| [40 — L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | đơn, phiếu thu, phiếu trả, báo giá, nộp Kế toán, gỡ Open POS |
| [50 — L5](50-LANE-5-TU-DONG-VAN-HANH.md) | quy trình, báo cáo từ sổ, MCP, sao lưu, đối soát ngày |

Mỗi tệp lane có ma trận từng chức năng: hiện có gì, lõi cho gì, chạy một mình thế nào, khi nối thêm gì, việc nào, mức hiện tại.

## Phát hiện chính

1. **Khách chưa đủ tin để làm nguồn sự thật.** Ghép khách tin lời khai của người bấm, không so số; người xác nhận trên web là một mã cố định; khoá chống ghi song song mới có trong lời chú.
2. **Nhân viên chưa ghi được gì về khách.** Không có thao tác nào lưu số điện thoại hay địa chỉ khách vừa nhắn. Phiếu đặt hàng luôn mở ra trống.
3. **Đổi hội thoại không đổi trạng thái khung chat.** Chữ đang gõ và giỏ hàng có thể đi sang khách khác.
4. **Chưa có đơn bán.** Mã chỉ có "yêu cầu" gửi Open POS; không tìm thấy đầu nhận trong các repo đã đọc.
5. **Thêm Open CRM vào danh sách nguồn của phễu là chưa đủ.** Cổng Store Day cho đơn chưa thu đủ và phiếu thu ghi sổ ngay, nên đơn COD sẽ đi vòng qua phễu. Open Kiot cũng chưa vào phễu.
6. **Open-Kế toán tạo và ghi đè khách theo mã chứng từ, trước cổng Store Day.** Hai nguồn gửi hai mã cho một người sẽ thành hai công nợ.
7. **Chưa lên lõi 0.9.18 ngay được.** Lõi mới đóng dữ liệu khi thiếu đơn vị; đăng nhập, cổng nhận tin và các vòng nền đang đọc ngoài ngữ cảnh đơn vị.
8. **Chưa có sự kiện nào được phát,** nên quy trình tự động, webhook và báo tin chưa có đầu vào.

Các điểm trên đọc từ mã; riêng phần dưới đo trên bản chạy.

### Đo trên bản chạy

<!-- [2027-01-01 01:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — đo open-cake a073c73 chạy API và PostgreSQL thật -->

Bản `a073c73`, API và PostgreSQL thật, dữ liệu giả lập: 302 khách, 3 006 tin, 60 mặt hàng. Trình duyệt chạy bằng kịch bản, mỗi tác vụ ba lần, lấy trung vị; chưa có người trực chat thật dùng thử.

| Tác vụ | Kết quả | Việc |
|---|---|---|
| Gắn nhãn trong chat | 1 bấm, 0,5 giây | — |
| Mở lịch sử khách từ chat | 1 bấm, 0,6 giây | — |
| Tìm hàng, chèn câu báo giá | 2 bấm, 0,6 giây | — |
| Tìm khách theo tên có dấu | 0,8 giây | — |
| Tìm khách gõ không dấu, theo số, theo nội dung tin | không ra kết quả | S020-304 |
| Tìm hàng gõ không dấu | không ra kết quả | chưa có việc; đề xuất gộp vào S020-304 |
| Ra đơn trong chat | nháp: 4 bấm, 2 ô; chốt: bị chặn vì chưa nối Kế toán | S020-413 |
| Đổi sang khách khác | **tái hiện được lỗi**: chữ đang gõ và giỏ hàng đi theo | S020-427 |
| Lưu số khách vừa nhắn, gửi ảnh, hẹn việc | không có nút | S020-309, S020-204, S020-307 |
| Giảm giá, mã voucher | không có | câu hỏi L4-7 |
| Báo cáo | màn ghi chưa có | S020-511, S020-515 |
| Gỡ nhãn | dòng thời gian vẫn ghi "Gắn nhãn" | chưa có việc |
| Dựng bằng `docker compose up -d --build` | **hỏng**: ảnh web chạy `loi-dev.test.ts` nhưng không chép `tools/` | chưa có việc; nên sửa trước S016-7 |

## Câu hỏi cần chủ chốt

**A — cần trước khi làm phần liên quan** (☑ là đã duyệt theo đề xuất, ghi ở D020-6…9)

| # | Câu hỏi | Đề xuất | Chặn |
|---|---|---|---|
| A1 ☑ | Duyệt ADR cho Open CRM nộp phiếu bán, phiếu trả, phiếu thu của chính mình; vẫn không định khoản, không đóng ngày, không ghi sổ? (Q020-L4-1) | Duyệt | Đ4, Đ5 |
| A2 ☑ | Đơn COD và phiếu thu của Open CRM có chờ đóng ngày không? (Q020-L4-2) | Chờ. Đổi lại, công nợ ở Kế toán chậm tới lúc đóng ngày | Đ4 |
| A3 ☑ | Khách mơ hồ: giữ đơn và chặn đóng ngày? Chứng từ chỉ được điền chỗ trống của khách đang có? (Q020-L0-7, -8) | Có cả hai, áp cho cả Kiot; chạy chế độ chỉ báo trước | Đ4 |
| A4 ☑ | Ngày tính doanh số? (Q020-L4-3) | Ngày bàn giao hàng, cắt 00:00 giờ Việt Nam hoặc theo chi nhánh; tiền theo ngày thu | Đ3 |
| A5 | Khi có cả Kiot, Open CRM dùng chi nhánh hoặc kho riêng? (Q020-L4-4) | Riêng. Dùng chung dễ bán hụt | Đ5 |
| A6 | Phí giao hàng khách trả là thu hộ hay doanh thu? (Q020-L4-6) | Thu hộ như Kiot; đợt đầu chỉ nhận giá đã gồm phí giao | Đ3 |
| A7 | Nhân viên bấm "Đây là số của khách" có đủ để dùng số đó làm mã đối tượng? (Q020-L0-1) | Có, ghi tên người bấm | Đ2 |
| A8 | Bỏ đoạn định nghĩa lại hàm khoá đơn vị trong migration 0101 đã phát hành? (Q020-L1-1) | Có | Đ1 |
| A9 | Màn Chăm sóc khách theo khuôn chung của lõi như Kiot và Kế toán? Tệp `deplao.tsx` trong bộ giao diện lấy từ nguồn nào? (Q020-L3-1, Q020-L1-4) | Theo khuôn chung; chủ xác nhận nguồn, đổi tên tệp | Đ0 |
| A10 | Ai cung cấp hai số Zalo, một nick Messenger để thử, và mời 3–5 nhân viên trực chat cho buổi quan sát? (Q020-L2-5, Q020-L3-8) | Tài khoản được uỷ quyền, không dùng số của khách; 60 phút mỗi người | Đ0, Đ6 |

**B — có thể duyệt cả gói theo đề xuất**

| Câu hỏi | Đề xuất |
|---|---|
| Người bán tự ghi thu tiền và nhận trả hàng? (L3-9) | Thu tiền đơn của mình: được. Trả hàng đã thu, huỷ đơn đã giao: trưởng ca |
| Giảm giá trên đơn? (L4-7) | Đợt đầu không |
| Tồn đọc từ đường đang có của Kế toán? (L4-5) | Có, ghi rõ là tồn sổ |
| Hạn trả lời mặc định? (L3-3, L5-3) | Không đặt sẵn, chỉ hiện phút chờ; màn cài đặt gợi ý 15 và 30 phút |
| Đồng nghiệp vừa trả lời thì chặn hay hỏi lại? (L3-4) | Hỏi lại |
| Khách chưa rõ đồng thuận có nhận chiến dịch? (L3-5) | Chỉ khách từng nhắn đúng tài khoản đó |
| Trần gửi tính theo giờ hay ngày, con số nào? (L3-6, L2-3) | Cả hai mức; **chủ chọn con số** trước khi bật |
| Đơn đang giao quá mấy ngày là trễ? (L3-10) | Chủ đặt; chưa đặt thì không gọi là trễ |
| Việc chăm sóc dùng kho việc của lõi? (L3-2) | Có, thêm bảng `care_tasks` |
| Tách nội dung tin khỏi sổ để xoá được; giữ tin thu hồi bao lâu? (L0-3, L2-4) | Tách; giữ ẩn, chỉ quản trị đọc, **chủ chọn hạn xoá** |
| Dùng `entityLinks` của lõi; Open CRM làm chủ `contact_id` (L0-4, -5) | Có; ghi ADR ở lõi |
| Số nước ngoài, mã số thuế 12–13 số (L0-6) | Số nước ngoài lưu nhưng không làm mã; mở rộng mã số thuế ở lõi |
| Đường kênh chính (L2-1, L2-2) | Zalo cá nhân trước; Messenger cá nhân thử nghiệm, tắt mặc định; Fanpage qua Hub; OA sau |
| Nghĩa mã `FACEBOOK_CT`, `FACEBOOK_CN` (L2-6) | Công ty, cá nhân; shop đổi được |
| Lên 0.9.18 ngay; bật CI; tuyến theo cách Kiot; bỏ bốn script cũ (L1-2, -3, -5, -6) | Có cả bốn |
| Hàng gửi theo mẫu Kiot, làm gói rời rồi đề nghị lõi nhận (L1-7, -8) | Có; xoá gói khi lõi có bản chung |
| Quy trình hay trợ lý tự gửi tin; MCP đợt đầu (L5-1, -4) | Không tự gửi; MCP chỉ đọc |
| Khoá API, báo cáo nhân viên, nơi để bản sao lưu (L5-5, -6, -7) | Chủ shop tạo khoá; quản lý trở lên xem; thư mục chủ chọn |
| Cỡ dữ liệu đo tốc độ (L3-7) | 10 000 khách, 300 000 tin, tới khi có số thật |

## Xong khi

1. **S0:** cài mới, chặn mạng ra ngoài, một nhân viên đi hết: khách nhắn → lưu số và địa chỉ → chốt đơn → giao → thu → trả hàng → cuối ngày.
2. **S1:** Open CRM thật và Open-Kế toán thật: chứng từ được nhận, số bút toán trước khi đóng ngày bằng 0, sau khi đóng ngày thì khớp từng đơn.
3. **S2:** một khách mua ở cả Open CRM và Open Kiot ra một đối tượng, hai đơn, không ghi trùng.
4. Các ca ở [60-CA-VANG-VA-BANG-DIEM](60-CA-VANG-VA-BANG-DIEM.md) có bằng chứng; ca bỏ qua không tính là đạt.

## Rủi ro

| Rủi ro | Giảm bằng |
|---|---|
| Bật nộp khi phễu chưa giữ được đơn COD: đơn ghi sổ thẳng | không bật gửi thật trước khi Đ4 xong; kiểm bút toán bằng 0 trước đóng ngày |
| Khách sai đi vào công nợ | sửa ghép khách ở Đ1; `KH-HOLD` đứng trước cổng ngày |
| Lên lõi rồi vòng nền đọc ra 0 dòng mà không báo | test chạy dưới vai ứng dụng trước (S020-101) |
| Gỡ Open POS kéo hỏng kênh chat, vì ba tệp dùng chung hàm ký và mã hoá | dời hàm trước (S020-237), giữ bảng tới sau khi sao lưu |
| Màn hình làm trước khi chủ duyệt hình | việc có màn chờ S020-301 |
| Việc chạm tệp người khác đang giữ ở open-ketoan, open-kiot | giữ chỗ ở `CLAIMS.md` của repo đó trước khi viết mã |
