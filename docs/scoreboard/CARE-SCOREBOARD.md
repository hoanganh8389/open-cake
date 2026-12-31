# Bảng điểm chức năng chăm sóc

> Tệp này do `node tools/care-scoreboard.mjs --write` sinh ra. Không sửa tay: `--check` sẽ báo đỏ.

Điểm là trung bình mức của các dòng không hoãn. Mức chỉ tính từ ca test đã khai và đã chạy đạt: 20 hợp đồng / giả lập · 40 test đơn vị · 60 API thật + CSDL · 80 nghiệm thu đầu cuối · 100 người dùng ký. **0 nghĩa là chưa có bằng chứng ở đây, không nghĩa là chưa có mã.**

| Trục | Dòng tính điểm | Hoãn | Có bằng chứng | Điểm |
|---|---|---|---|---|
| Khách và Contact 360 | 28 | 1 | 0 | 0.0 |
| Lõi và tin cậy | 37 | 3 | 0 | 0.0 |
| Kênh | 56 | 5 | 0 | 0.0 |
| Chat và chăm sóc | 70 | 5 | 0 | 0.0 |
| Bán hàng | 43 | 3 | 0 | 0.0 |
| Tự động hoá và vận hành | 84 | 9 | 0 | 0.0 |
| **Tất cả** | 318 | 26 | 0 | 0.0 |

## Dòng có khai ca test

| Mã | Chức năng | Chế độ | Mức |
|---|---|---|---|
| F10-01 | Sao lưu CSDL hằng ngày, giữ 14 bản | S0 | 0 (UNKNOWN phần trên) |
| F10-02 | Sao lưu tệp đính kèm cùng mốc | S0 | 0 (UNKNOWN phần trên) |
| F10-03 | Kiểm khoá mã hoá còn đúng | S0 | 0 (UNKNOWN phần trên) |
| F10-07 | Lưu tệp ở đĩa hoặc bucket S3 | S0 | 0 (UNKNOWN phần trên) |
| F10-08 | Tải lên / tải về có kiểm quyền, chống trùng | S0 | 0 (UNKNOWN phần trên) |
| F10-11 | Lệnh kênh hỏng thì tự thử lại, quá hạn thì báo "chưa rõ đã gửi" | S0 | 0 (UNKNOWN phần trên) |
| F10-14 | Chẩn đoán dữ liệu thật | S0 | 0 (UNKNOWN phần trên) |
| F10-15 | Số đo cho Prometheus | S0 | 0 (UNKNOWN phần trên) |
| F10-18 | Bảng điểm hằng ngày từ bằng chứng | S0 | 0 (UNKNOWN phần trên) |

## UNKNOWN (ca đã khai nhưng không tính được)

- F10-01: mức 40 — chưa chạy: apps/api/test/backup-set.test.ts › giữ N bộ đầy đủ mới nhất
- F10-01: mức 40 — chưa chạy: apps/api/test/backup-set.test.ts › chưa có bộ đầy đủ nào
- F10-02: mức 40 — chưa chạy: apps/api/test/backup-set.test.ts › chụp CSDL SQLite đang mở
- F10-03: mức 40 — chưa chạy: apps/api/test/backup-set.test.ts › đúng khoá ⇒ null
- F10-03: mức 40 — chưa chạy: apps/api/test/backup-set.test.ts › CONNECTOR_ENCRYPTION_KEY đặt tay phải khớp
- F10-07: mức 40 — chưa chạy: apps/api/test/storage.test.ts › khoá theo chuẩn; ghi / đọc / head / xoá
- F10-08: mức 60 — chưa chạy: apps/api/test/files.http.test.ts › tải ảnh lên
- F10-08: mức 60 — chưa chạy: apps/api/test/files.http.test.ts › tải về trong app
- F10-11: mức 60 — chưa chạy: apps/api/test/send.http.test.ts › máy kết nối sập
- F10-11: mức 60 — chưa chạy: apps/api/test/send.http.test.ts › máy kết nối từ chối
- F10-14: mức 60 — chưa chạy: apps/api/test/diagnose.http.test.ts › dữ liệu do kernel ghi
- F10-14: mức 60 — chưa chạy: apps/api/test/diagnose.http.test.ts › làm hỏng ngoài kernel
- F10-15: mức 60 — chưa chạy: apps/api/test/observability.http.test.ts › /metrics: số đo nền
- F10-18: mức 40 — chưa chạy: tools/care-scoreboard.test.mjs › bảng vừa sinh

## Hoãn

- F00-11 Chuyển đơn cho Kiot thực hiện (tuỳ chọn, ưu tiên thấp) — Hoãn theo ma trận PHASE-020
- F00-14 Trao đổi sự kiện có biên nhận với bản cài khác — Hoãn theo ma trận PHASE-020
- F00-34 Một máy chủ phục vụ nhiều site — Hoãn theo ma trận PHASE-020
- F01-22 B · Zalo OA (đường chính thức) — Hoãn theo ma trận PHASE-020
- F01-23 C · Proxy riêng cho từng tài khoản — Hoãn theo ma trận PHASE-020
- F01-24 C · WhatsApp, Instagram, Telegram — Hoãn theo ma trận PHASE-020
- F01-65 Hộp thư WhatsApp, Instagram, Telegram — Hoãn theo ma trận PHASE-020
- F02-29 C · Sticker, tin thoại, chuyển tiếp, danh thiếp — Hoãn theo ma trận PHASE-020
- F02-31 C · Quản trị nhóm, bình chọn, nhóm Facebook — Hoãn theo ma trận PHASE-020
- F03-29 Danh tính WhatsApp, Instagram, Telegram — Hoãn theo ma trận PHASE-020
- F03-43 Tab Nhóm, Lời mời, Lịch sử ở danh bạ — Hoãn theo ma trận PHASE-020
- F03-55 Danh bạ WhatsApp, Instagram, Telegram — Hoãn theo ma trận PHASE-020
- F04-18 Quy trình tự gửi tin cho khách không qua người — Hoãn theo ma trận PHASE-020
- F04-19 Dựng quy trình bằng kéo thả, bằng lời — Hoãn theo ma trận PHASE-020
- F04-20 Quy trình riêng cho WhatsApp / Instagram / Telegram — Hoãn theo ma trận PHASE-020
- F05-44 Chuyển đơn cho Kiot thực hiện — Hoãn theo ma trận PHASE-020
- F05-45 Tự khớp sao kê ngân hàng, tạo vận đơn với hãng, phần mềm bán hàng ngoài hệ — Hoãn theo ma trận PHASE-020
- F05-46 Ra đơn trên WhatsApp, Instagram, Telegram — Hoãn theo ma trận PHASE-020
- F06-11 Chốt ca có kiểm và chữ ký — Hoãn theo ma trận PHASE-020
- F06-12 Đơn nghỉ phép, chấm công — Hoãn theo ma trận PHASE-020
- F06-49 Giá vốn, lãi gộp — Hoãn theo ma trận PHASE-020
- F07-07 Trả lời tự động 24/7 không người duyệt — Hoãn theo ma trận PHASE-020
- F07-08 Chọn nhà cung cấp mô hình ngay trong Cake — Hoãn theo ma trận PHASE-020
- F08-13 App nhúng dùng quyền đã đồng ý — Hoãn theo ma trận PHASE-020
- F09-12 Agent tự dựng quy trình, chiến dịch, đọc tệp Office — Hoãn theo ma trận PHASE-020
- F10-19 Địa chỉ Internet, Google Drive, giải phóng đĩa — Hoãn theo ma trận PHASE-020

## Lượt chạy làm bằng chứng

Chưa có.
