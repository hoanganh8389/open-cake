◐ |◐ |# PHASE-010-TRUC-CHUNG-TU-MASTER-DATA — checklist

<!-- [2026-11-25 01:58 PM Johnny Chu - Chu Hoàng Anh] NO-CHUAN R-STD-DLV-6 — nguồn trạng thái TỪNG việc của phase (bảng việc docs/phases/BANG-VIEC.md sinh từ đây). Mô tả việc + bằng chứng chi tiết vẫn ở README. -->
<!-- [2026-11-25 06:20 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 — luồng đơn xuyên app: S010-4 chuyển sang open-pos-backend PHASE-003 (trạng thái ở bizcity-platform); thêm S010-7, S010-8. -->

> Ký hiệu: ☐ chưa làm · ◐ đang / có mã một phần · ☑ xong (có bằng chứng ở README) · ⛔ bị chặn. Đổi trạng thái ở đây rồi sinh lại bảng việc: `node ../bizcity-platform/tools/bang-viec.mjs --repo . --write`.
<!-- [2027-01-01 02:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-404 -->
> 2027-01-01 (PHASE-020): đường Open POS đã gỡ. S010-5, S010-6 được thay bằng việc PHASE-020; S010-8 bỏ. Xem README.

| Mã | Việc | Trạng thái |
|---|---|---|
| S010-1 | cake — `cake.order_request` (LD-CAKE-1) | ◐ |
| S010-2 | cake — tạo khách công nợ | ◐ |
| S010-3 | cake — công nợ ở Contact 360 | ◐ |
| S010-4 | open-pos-backend PHASE-003 — đơn chờ (LD-OPB-*) | [→ bizcity-platform](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/phases/PHASE-001-LUONG-DON-CRM-POS-KE-TOAN/CHECKLIST.md) |
| S010-5 | cake — nghe sự kiện POS ⇒ Contact 360 (LD-CAKE-4) — đã gỡ 2027-01-01, thay bằng PHASE-020 S020-413 | ⛔ |
| S010-6 | cake — RC-ORDER-1 + RC-ORDER-3 (LD-CAKE-5) — đã gỡ 2027-01-01, thay bằng PHASE-020 S020-121 / S020-518 | ⛔ |
| S010-7 | cake — đọc tồn Kế Toán, mockup trước (LD-CAKE-2) | ◐ |
| S010-8 | cake — gửi đơn sang POS (LD-CAKE-3) — bỏ 2027-01-01, thay bằng PHASE-020 S020-440…443 | ⛔ |
