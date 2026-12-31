# PHASE-020 · 00 — Kế hoạch tổng
<!-- [2027-01-01 01:32 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — ghép sáu lane: thứ tự đợt, trụ nào cho gì, hợp đồng phải sửa, chỗ hoà giải -->

> Trạng thái từng việc ở [CHECKLIST.md](CHECKLIST.md). Điều kiện "Xong khi" ở danh sách việc của từng lane.

## 1. Thứ tự làm

```text
Đ0 Duyệt hình ─────────────┐
Đ1 Sửa chỗ ghi sai, gỡ POS ─► Đ2 Lõi 0.9.18, kernel khách ─► Đ3 Chat + đơn S0 ─┬─► Đ5 Nối Kế toán: S1, S2
                             Đ4 Phễu nhiều nguồn ở Kế toán (chạy song song) ──┘
                                                      Đ3 ─► Đ6 Việc chăm sóc ─► Đ7 Quy trình, báo cáo ─► Đ8 Mở rộng
```

| Đợt | Người dùng thấy gì khi xong | Vì sao ở chỗ này | Mốc kiểm |
|---|---|---|---|
| Đ0 | mockup màn Chăm sóc khách, đơn, cuối ngày, kết nối Kế toán | luật repo: hình duyệt trước mã; quan sát người thật sửa lại số thao tác | chủ duyệt |
| Đ1 | đổi hội thoại không lẫn chữ và giỏ; ghép khách có bằng chứng; hết màn cửa hàng cũ | dữ liệu ghi sai không sửa được về sau; gỡ POS làm việc lên lõi nhẹ hơn | không còn lời gọi ra cửa hàng; đơn cũ đọc được đủ |
| Đ2 | cài mới đăng nhập được không cần WordPress; có sao lưu diễn tập | mọi đợt sau cần sự kiện, kho bí mật, khoá theo đơn vị | nâng và lùi phiên bản tự động; dựng lại trạng thái khách khớp |
| Đ3 | xem và gửi ảnh; lưu số, địa chỉ từ tin; chốt, giao, thu, trả trong chat | **đây là S0**, có ích ngay cả khi không nối gì | ca S0 của phần "Xong khi" |
| Đ4 | Kế toán có màn chọn khách mơ hồ, lọc theo nguồn | hợp đồng và phễu phải có trước khi nguồn mới gửi | đơn COD của nguồn `cake` bị giữ; đơn nợ tại quầy vẫn như cũ |
| Đ5 | dấu "Đã ghi sổ" thật trên đơn; đối soát cuối ngày; Contact 360 thấy cả hai nguồn | cần Đ3 và Đ4 | E2E app thật, không dùng bản giả |
| Đ6 | hẹn việc, bàn giao ca, chống trả lời trùng, phân khúc | cần thông tin khách và đơn | kịch bản một ngày của bốn vai |
| Đ7 | nhắc theo quy trình, báo cáo truy về dòng sổ | cần sự kiện và việc | chạy lại không sinh việc hai lần |
| Đ8 | Fanpage, MCP chỉ đọc, đồng bộ khách, tuỳ chọn | không chặn S0–S2 | theo từng việc |

**Đường ngắn nhất tới S1:** Đ1 → S020-105, 110, S005-6, 111, 004, 006 → S020-238, 410–415, 326 → S020-120, 440–444, 329, 443; song song S020-430 → 021 + 431 → 432, 433 → 022 → 434 → 023 → 435; rồi 121, 446. Các việc khác của Đ3 làm kèm, không chặn S1.

**Làm nối tiếp, không song song:** S020-433, 022, 023 (cùng `store-day/gate.ts`); S020-237 → 401 → 402 (cùng `orders/`).

**Fanpage** dùng mã cũ S008-1…5, xếp ở Đ8; chủ muốn Fanpage sớm hơn thì đưa lên sau Đ3 được, vì chỉ cần S020-201 và S020-210.

## 2. Mỗi trụ cho gì, Open CRM thêm gì

| Phần | Lấy từ trụ | Open CRM làm | Khi đứng một mình | Khi nối |
|---|---|---|---|---|
| Khách | `partner.code`; `entityLinks` của lõi | `contact_id`, danh tính kênh, `contact_facts`, ghép và tách | đủ | Kế toán khớp khách trước khi ghi sổ |
| Sổ chạm khách | khuôn một cửa ghi, dòng đảo, dựng lại của kernel Kế toán | `touch_ledger`, `contact_state` | đủ | app khác tham chiếu qua `docRef` |
| Kênh | hàm ký, chống lặp, cách ly của lõi | hợp đồng touch và lệnh 0.3, bộ kiểm chuẩn cổng | máy kết nối tự cài | qua Hub |
| Đơn, thu, trả | khung chứng từ của lõi; cách tính dòng của Kiot; 14 mã kênh bán chung | `cake.order`, `cake.receipt`, `cake.return`, `cake.quote` | đủ vòng đời | thành `sale`, `customer_payment`, `sale_return` |
| Nộp sổ | hàng gửi và đối soát của Kiot; cửa nạp, Store Day của Kế toán | gói `ledger-delivery`, `decideLedgerSubmit` | không chạy | chờ đóng ngày rồi ghi |
| Hàng, giá, tồn | danh mục và tồn của Kế toán | danh mục riêng (PHASE-017) | "Chưa biết tồn" | tồn sổ trừ phần chưa ghi |
| Việc, nhắc | `entity_tasks`, chuông báo, lịch của lõi | `care_tasks`, hẹn, bàn giao | đủ | nhắc nợ đọc từ Kế toán |
| Quy trình, báo cáo | outbox, việc hẹn giờ, `defineReport` của lõi | 12 quy trình mẫu, báo cáo từ sổ | 11 trên 12 quy trình | thêm nhắc nợ, đối soát |

## 3. Hoà giải giữa các lane

| Chỗ trùng hoặc lệch | Chốt trong phase |
|---|---|
| S020-501 trùng đường phát sự kiện | bỏ; dùng S020-110 (đường phát) và S005-6 (tên, trường) |
| S020-108 và S020-211 cùng là gửi tin ngoài giao dịch | giữ S020-211; điều kiện xong gồm cả "dừng máy chủ giữa chừng không gửi đôi" |
| S020-117 và S020-540…542 cùng là sao lưu | giữ S020-540…542 |
| S020-114 và S020-524 | 114 khai manifest và tuyến; 524 dựng OpenAPI từ hợp đồng |
| S020-115 và S020-525 | 525 chuyển khoá API; 115 bỏ hai bản chép còn lại |
| S020-303 và S020-427 | 427 tách trạng thái theo hội thoại và chặn đổi khách ở máy chủ; 303 giữ nháp qua F5, mất mạng, URL |
| S020-429 cần ghép nhiều chặng | làm sau S020-025, không ở chặng gỡ POS như bảng của lane 4 |
| Hạn trả lời khách | không đặt sẵn; màn cài đặt chỉ gợi ý |
| Tên chứng từ đơn | `cake.order:`, trùng tên sự kiện `cake.order.*` |
| Khuôn bảng kê ngày | `groups[]` cho đơn, `receipts[]` cho tiền, `openCod` |
| Ngày bán, mốc cắt ngày | theo câu hỏi A4 |

S020-109 đã bỏ từ trước vì đường Open POS bị gỡ.

## 4. Canon và hợp đồng phải sửa

Chưa tệp nào dưới đây được sửa. Nội dung chi tiết: [lane 4 §4.11](40-LANE-4-BAN-HANG-CHUNG-TU.md), [lane 0 §6.9](05-LANE-0-TRUC-CONTACT-360.md).

| Repo | Tệp | Sửa gì | Việc |
|---|---|---|---|
| open-cake | ADR mới; R-CAKE-SIB-2, H-CAKE-LEDGER-INTAKE, ADR-0004 mục 7, câu 4 của `AGENTS.md` và 00-CANON | được nộp `sale`, `sale_return`, `customer_payment` của chính mình; vẫn không định khoản, không đóng ngày, không ghi sổ | S020-430 |
| open-ketoan | `BIZCITY-RETAIL-SOURCE-v1` §7, `06-NGUON-BAN-HANG` §3.2 và §5.1, STORE-DAY §7 | nhận Open CRM là nguồn bán không quầy; luật giữ theo nguồn; khung khách | S020-021 và S020-431, một PR |
| bizcity-platform | BIZCITY-ORDER-FLOW và schema đơn | phần yêu cầu đặt hàng sang POS thôi áp cho Open CRM | S020-432 |
| open-backend | ADR chủ trục khách; đề nghị máy nộp chứng từ; hàm việc | theo từng đề nghị | S020-018, 119, 305, 530 |

## 5. Việc của phase cũ

Giữ nguyên mã cũ: S005-6, S008-1…5, S011-1…4, S012-1…3, S013-1…6, S014-1…4, S016-5, S016-7, S016-9, S018-5, S018-6, S019-2. Riêng S016-7 (CI) làm ngay sau S020-101.

Đề xuất đổi trạng thái, chưa sửa tệp nào:

| Việc | Đổi | Lý do |
|---|---|---|
| S005-2, S005-3, S005-4, S005-5 | ☑ → ◐ | khoá, nhánh mã số thuế, bảng đọc theo khách và lệnh dựng lại chưa có trong mã ([lane 0 §4.1](05-LANE-0-TRUC-CONTACT-360.md)) |
| S010-5 | thay bằng S020-413 | trạng thái đơn do Open CRM giữ |
| S010-6 | thay bằng S020-121, S020-518 | đối soát với Kế toán |
| S010-8 | bỏ, thay bằng S020-440…443 | gỡ Open POS |
| S010-4 | thôi là phụ thuộc của open-cake | như trên |

## 6. Kiểm trước khi bắt đầu mỗi đợt

1. `docs/phases/CLAIMS.md` của repo sẽ chạm: có ai đang giữ tệp không. PR đổi bảng dữ liệu sang DataGrid của lõi đang mở ở open-cake chạm cùng nhóm màn với Đ1 và Đ3.
2. Việc có màn: mockup đã duyệt.
3. Sự thật về mã trong tệp lane đọc ở mốc ghi đầu tệp; mã đã đổi thì đọc lại trước khi sửa.
