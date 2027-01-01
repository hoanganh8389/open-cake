# PHASE-020 — checklist

<!-- [2027-01-01 01:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — nguồn trạng thái từng việc; thứ tự dòng là thứ tự làm trong đợt -->

> Ký hiệu: ☐ chưa làm · ◐ có mã một phần · ☑ xong, có bằng chứng · ⛔ bị chặn. Đổi trạng thái ở đây rồi sinh lại bảng việc: `node ../bizcity-platform/tools/bang-viec.mjs --repo . --write`.
> Điều kiện "Xong khi", tệp chạm và phụ thuộc nằm ở mục danh sách việc của tệp lane. Lý do xếp đợt: [00-MASTER-PLAN](00-MASTER-PLAN.md).

## Đ0 — Duyệt hình và quan sát

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-301 | Mockup HTML năm vùng: 4 tab danh sách, khung chat, thẻ gợi ý lưu, hồ sơ 360, 6 sheet, đơn ở mọi mốc, Cuối ngày, Kết nối Kế toán, 6 trạng thái, điện thoại | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ✔ chủ duyệt 2027-01-01 |
| S020-302 | Quan sát 3–5 người trực chat, đếm lại T1–T20 | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |

## Đ1 — Sửa chỗ ghi sai, gỡ Open POS

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-427 | Đổi hội thoại là đổi trạng thái màn; máy chủ từ chối đổi khách của đơn có sẵn | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-005 | Ghép theo bằng chứng thật: máy chủ chỉ nhận số, email khi có sự việc `identity.conflict` của cặp khách (trước S020-006 chưa có sự việc này, nên mọi lần ghép tay là `human`); người xác nhận lấy từ phiên; giữ `proof` gốc của danh tính; báo cáo lần ghép cũ đáng ngờ | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-002 | Khoá theo `doc_key` và theo khách | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-001 | `recordRefTouch`; ngữ pháp nguồn §6.8, hết `user:user:`; kiểm nguồn được ghi loại nào | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-205 | Cổng từ chối tệp khi chưa gửi được | zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-206 | Báo đúng `unknown`, giữ khoá khi mơ hồ | zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-214 | Không bỏ tin khi tài khoản chưa đăng ký xong | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-101 | Test chạy dưới vai ứng dụng; bộ dựng RLS đóng | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-102 | Gắn đơn vị khi đăng nhập | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-103 | Gắn đơn vị ở cổng máy kết nối, cấp khoá nối, gieo dữ liệu | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-104 | Gỡ hàm RLS khỏi 0101 | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-237 | Dùng hàm ký, băm, cách ly, kho bí mật của lõi. Làm trước khi gỡ đường Open POS | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-401 | Chép chi nhánh, đóng yêu cầu dở, màn liệt kê | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-402 | Gỡ mã theo bảng §4.9, không xoá bảng | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-404 | Cập nhật tài liệu và trạng thái PHASE-010 | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |

## Đ2 — Lõi 0.9.18 và kernel khách tin được

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-105 | Lên lõi 0.9.18, khai phạm vi hệ thống | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-106 | Diễn tập nâng cấp và lùi | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-107 | Đăng nhập bằng email và mật khẩu, tạo chủ đầu tiên | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-110 | Đường phát outbox | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-111 | Chuyển bí mật sang kho của lõi | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-112 | Quét sai đơn vị và sai quyền trên mọi action | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-116 | Chốt danh sách action chưa làm | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-403 | Bỏ `pos_links`, cột gửi, chỉ mục | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-003 | Trigger cho `contacts`, `touch_events`, `contact_identities`; tách không xoá dòng | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-025 | Chuỗi ghép nhiều chặng, thứ tự tách, khách của tin nhóm, gợi ý có lý do | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-429 | Đơn, công nợ gồm khách đã ghép | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-004 | `normalizeIdentity` cho số, email, MST theo dạng của trụ; dùng ở mọi cửa; nhánh `tax_code` | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-006 | `contact_facts`, `recordFacts`, `confirmIdentity`, hai action; nền cho S020-309, 320, 321, 323 của L3 | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-228 | Chống lặp không phụ thuộc đường nối | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-014 | SC-CAKE-9…16, lệnh dựng lại, cách sửa, phiên bản kernel | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-540 | Dịch vụ compose sao lưu CSDL hằng ngày | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-541 | Sao lưu tệp và dấu khoá | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-542 | Móc kiểm nghiệp vụ, diễn tập, sổ tay máy mới | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-550 | Tệp năng lực máy đọc + script tính mức | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-551 | Báo cáo ngày: thay đổi, hồi quy, S0–S2, cổng P0 | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-303 | Giữ nháp theo hội thoại; mất mạng; nút Nhắn tin mở đúng hội thoại; hồ sơ và sheet lên URL | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |

## Đ3 — Chat ghi được, đơn bán chạy một mình (S0)

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-201 | Hợp đồng kênh 0.3 | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-202 | Kernel lưu tệp đính kèm, điền lại tin cũ | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-203 | Tải tệp của kênh về kho của Cake | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-204 | Khung chat: xem ảnh, tải tệp, khay đính kèm (phần còn lại của S007-3) | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-207 | Cổng gửi ảnh, tệp; dùng `threadKind`; phát video, thoại vào | zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-208 | Cổng phát `account.status` kèm năng lực | zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-209 | Cake áp trạng thái, báo người trực, đăng nhập lại tại chỗ | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-210 | Chặn và hiện nút theo năng lực | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-211 | Gửi ngoài giao dịch bằng bộ giao của lõi | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-213 | Cổng trả lời `command.status`, dọn khoá treo | zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-212 | Vòng dọn `accepted` quá hạn; hỏi trước khi gửi lại tin "chưa rõ" | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-238 | Mã kênh bán: đặt theo tài khoản, chụp vào đơn, chọn tay khi không có hội thoại | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-304 | Danh sách: tìm không dấu và theo số, chờ lâu nhất trước, đọc theo người, ghim, nhiều tài khoản, lọc trước khi phân trang (tách 2 PR: truy vấn, rồi màn) | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-309 | Nhận dạng và lưu số, địa chỉ, hồ sơ từ tin | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-311 | Ghi chú nội bộ + nhắc tên | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-318 | Mọi màn đọc nhãn từ `cake.label`; rồi làm NỢ-007-1 | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-410 | Hàm thuần `nextOrderStatus`, `allowed[]`, vectors | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-411 | Bảng, bốn loại chứng từ phản chiếu | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-412 | Dòng hàng đủ khuôn, tách thuế; đề nghị `priceLine` cho lõi | open-cake, open-backend | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-413 | Lưu, chốt, bàn giao, giao, huỷ; mã kênh; dấu chạm; phát sự kiện | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-414 | Phiếu thu, COD, lời khách báo, phí giao | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-415 | Phiếu trả, giao hỏng, hoàn tiền | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-416 | Nháp ở máy chủ, điền sẵn, lập lại từ đơn cũ | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-417 | Báo giá | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-418 | Báo giá thành đơn, liên kết `source` | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-419 | Đọc vòng đời cho Contact 360 | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-310 | Sheet đơn điền sẵn từ hồ sơ, nút chính là Chốt đơn | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-326 | Dòng đơn trong chat: giao, thu tiền, trả hàng, huỷ, dấu Kế toán | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-118 | Mở cài đặt và chuông báo của lõi cho các lane | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |

## Đ4 — Phễu nhiều nguồn ở Open-Kế toán

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-119 | Đề nghị lõi máy nộp chứng từ: chữ ký, danh sách tệp tách, bộ ca kiểm | open-backend | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-530 | Gửi các đề xuất ở §4.10 | open-backend, open-ketoan | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-430 | ADR mới, sửa canon | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-021 | ADR và hợp đồng khung khách §6.9; sửa câu "CRM không gửi đơn bán" (chung với L4) | open-ketoan | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-431 | Sửa hợp đồng nguồn bán (kênh, ngày, luật giữ), tài liệu 06, STORE-DAY §7 | open-ketoan | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-432 | Sửa ORDER-FLOW và schema | bizcity-platform | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-433 | KT-1, -2, -3, -8: phạm vi theo nguồn, loại, luật giữ | open-ketoan | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-022 | `decidePartner` + phát hiện `IN-MD-006…009`, chung cho tiền kiểm và cửa nạp; chứng từ chỉ điền chỗ trống | open-ketoan | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-434 | KT-4, -5: nhiều cổng nguồn, ô trung tính | open-ketoan | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-023 | Giữ `KH-HOLD`, màn chọn khách, nhớ lựa chọn, chặn đóng ngày, báo về nguồn | open-ketoan | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-435 | KT-6: nhận bảng kê | open-ketoan | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-436 | KT-7: BH31 lọc Nguồn | open-ketoan | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |

## Đ5 — Nối thẳng Kế toán (S1), rồi song song Kiot (S2)

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-120 | Gói rời `ledger-delivery`: hàng đợi, máy trạng thái, gọi API, huỷ, gửi lại | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-121 | Đối soát ngày của nguồn CRM | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-008 | Chuyển `contact_links` sang `entityLinks` | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-009 | Handler `lookup`, `resolve`, `link` | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-011 | Hợp đồng đọc 360, view `bizcity_read`, chuyển hướng khách đã ghép, con trỏ, `docRef`, che trường | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-013 | Khối công nợ theo khuôn mới, nhiều mã đối tượng (bổ sung S010-3) | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-024 | Hai nguồn gửi cùng `extra.customer` | open-cake, open-kiot | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-440 | `decideLedgerSubmit` và vectors | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-441 | Đổi ba loại chứng từ, kiểm trước khi gửi | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-442 | Kết nối theo đơn vị, mốc cắt chuyển, thay khoá môi trường | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-443 | Nối sự kiện đơn vào hàng gửi; sửa, trả, huỷ sau khi nộp | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-444 | Chụp khối khách (mã, `basis`) vào đơn lúc chốt; hiện trạng thái `KH-HOLD` | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-445 | Tồn từ đường có thật, trừ phần chưa ghi sổ | open-cake | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-329 | Màn Kết nối Kế toán thay `PosLinkSettings.tsx`; bỏ chữ "cửa hàng" theo nghĩa Open POS ở web, i18n và bản giả lập | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-328 | Khối đơn 360 gộp hai nguồn | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-327 | Màn Cuối ngày cho người bán và trưởng ca | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-515 | Doanh số theo ngày, kênh, nhân viên, mặt hàng | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-516 | Báo cáo cuối ngày, tiền thu theo kênh × hình thức | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-517 | Khoá bảng kê có phiên bản, gửi Kế toán | open-cake + open-ketoan | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-518 | Màn đối soát CRM ↔ Kế toán, nhắc cuối ngày | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-012 | Khối mua hàng: quyền đọc hẹp ở Kiot, đầu đọc ở Cake | open-kiot, open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-018 | ADR "chủ trục khách khi nối nhiều app" | open-backend | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-446 | E2E CRM thật + Kế toán thật, có đóng ngày | open-cake, open-ketoan | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-447 | S2: CRM và Kiot song song | cả ba | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-019 | Chuỗi vàng SC-SPINE-6 bản mới: khách → mã đối tượng → đơn CRM → chứng từ ở Kế toán → đóng ngày → bút toán → công nợ ở 360; chạy kèm một đơn Kiot của cùng khách | bizcity-platform, open-cake, open-kiot, open-ketoan | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |

## Đ6 — Việc chăm sóc, bàn giao, kênh bền

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-305 | PR lõi: `createTask`, `updateTask`, `closeTask`, `registerTaskOwner` | open-backend | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-306 | Hợp đồng việc: hàm thuần, 25 ca chuyển, vector; chạy thử gọi handler việc của lõi trong giao dịch Cake | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-307 | Bảng `care_tasks`, action, sheet hẹn / xong việc, dải việc kế tiếp, tab Đến hạn; ngưng nhân viên thì trả việc (tách PR API và PR màn) | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-308 | SLA trả lời, vòng nhắc hạn, chuông báo | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-312 | Nút giao hội thoại; kiểm người nhận còn hoạt động và thấy được kênh | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-313 | Bàn giao ca | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-314 | Chống trả lời trùng + ai đang soạn | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-315 | Tin mẫu `/mã` có biến | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-316 | Bố cục điện thoại | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-317 | Bảng lệnh + phím nghiệp vụ | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-319 | Phân khúc | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-320 | Nhập (chạy thử) và xuất danh bạ | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-321 | Giai đoạn và người chăm sóc của khách | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-322 | Gợi ý việc sau mua | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-323 | Đồng thuận nhận tin | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-325 | Đo thao tác + p95 | open-cake | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ☐ |
| S020-215 | Tin ra mở đầu hội thoại về đúng khách | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-216 | Cảm xúc, thu hồi, đã xem từ kênh; kết quả từng lệnh | zalo-hub, open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-217 | Lưu cảm xúc trên tin, bỏ tin rỗng | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-219 | Trả lời trích dẫn; sau đó @nhắc và định dạng | open-cake, zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-221 | Hồ sơ kênh, bỏ tên viết cứng, tra tài khoản kèm `channel` | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-222 | Bộ kiểm chuẩn cổng và hướng dẫn thêm kênh | open-cake, zalo-hub | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-223 | Đánh dấu tin quan trọng lên hồ sơ | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-224 | Kho ảnh, tệp theo khách | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-227 | Đối soát số tin theo ngày, danh sách tin không vào được | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-229 | Tạm dừng, gỡ, chặn quét nhầm số, một phiên mỗi số | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-231 | Cảnh báo và ghi nhận đồng ý cho Zalo | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-232 | Đo mã người dùng Zalo giữa hai số; ca G02 | zalo-hub, open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-236 | Nghiệm thu trên tài khoản được uỷ quyền: Zalo, rồi Messenger | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-015 | Tách nội dung khỏi sổ sự việc, che dữ liệu cá nhân, dọn dữ liệu cũ | open-cake, open-backend (`redactActivity`) | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-016 | Đo và cộng dồn trạng thái; "chưa trả lời" theo hội thoại; mốc hiệu năng | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-113 | Chứng minh tắt và bật lại một module tuỳ chọn | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-114 | Khai đủ manifest; bật OpenAPI | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |
| S020-115 | Bỏ bản chép: khoá API, bộ sinh mã, đường trả lời khoá cũ | open-cake | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | ☐ |

## Đ7 — Quy trình tự động và báo cáo từ sổ

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-502 | Danh mục quy trình, tham số có phiên bản, quyền bật | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-503 | Quy trình 1–2: quá hạn trả lời | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-510 | Bảng nháp và handler `cake.message.draft` + dải nháp | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-504 | Quy trình 3, 4, 6: từ khoá ⇒ nhãn, nháp | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-509 | Mô phỏng, xem lượt chạy, chạy lại | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-505 | Quy trình 5: chia hội thoại | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-506 | Quy trình 7–9 theo bước đơn của CRM | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-507 | Quy trình 10–11 theo lịch ngày | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-508 | Quy trình 12 nhắc nợ, đọc `aging-due` mỗi sáng | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-512 | Danh sách dòng sổ `cake.touch.list` + chỉ mục theo thời gian | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-511 | Báo cáo tin, khách mới, nhãn, kết quả quy trình (nối S012-1, S012-2) | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-513 | Phản hồi đầu, tồn chờ, theo nhân viên | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-514 | Phễu đơn → giao, việc quá hạn | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-543 | Bảng hàng chờ + số đo hàng chờ | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |

## Đ8 — Mở rộng: Fanpage, MCP, đồng bộ khách, tuỳ chọn

| Mã | Việc | Repo | Chi tiết | Trạng thái |
|---|---|---|---|---|
| S020-010 | Trục `contact`: feed, digest, nhận thay đổi từ trụ qua sổ nhận | open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-017 | Theo đối tượng đã gộp ở Kế toán | open-ketoan (S029-20), open-cake | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-020 | Kiot phát `kiot.customer.changed` (chỉ mã băm và phiên bản) | open-kiot | [L0](05-LANE-0-TRUC-CONTACT-360.md) | ☐ |
| S020-233 | Page thiếu mốc 24 giờ thì chặn | open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-234 | Nguồn quảng cáo, bài viết; ẩn, sửa, xoá bình luận | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-218 | Album và video | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-220 | Sticker, thoại, chuyển tiếp, danh thiếp (mỗi thứ một PR) | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-225 | Đo rồi mới làm lấy lịch sử cũ | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-226 | Báo đã xem lên kênh, tắt mặc định | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-230 | Quét QR qua Hub ngay trong Cake | Hub, open-cake | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-235 | Zalo OA | cả hai | [L2](20-LANE-2-KENH.md) | ☐ |
| S020-324 | Nhãn hai chiều | open-cake + hợp đồng kênh | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | ⛔ |
| S020-525 | Dùng khoá API của lõi, thêm phạm vi hẹp | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-520 | Mở công cụ đọc qua MCP (nối S013-1, S013-2) | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-523 | Màn kết nối agent + trạng thái "chưa nối trợ lý" | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-524 | OpenAPI dựng từ hợp đồng | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-526 | Bật tra cứu theo mã yêu cầu cho quản trị | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-521 | Nháp và gửi qua MCP có người duyệt; test chèn lệnh (nối S013-6) | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-522 | Nháp và gửi qua MCP có người duyệt; test chèn lệnh (nối S013-6) | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-527 | Gửi sự kiện ra app đã nối (nối S013-3) | open-cake | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | ☐ |
| S020-448 | Chuyển đơn cho Kiot thực hiện | open-cake, open-kiot | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
| S020-449 | Đường chỉ đọc lịch sử mua cho khoá máy | open-kiot | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | ☐ |
