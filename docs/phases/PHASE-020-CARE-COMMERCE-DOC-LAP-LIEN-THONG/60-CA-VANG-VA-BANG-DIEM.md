# PHASE-020 · 60 — Ca nghiệm thu và bảng điểm nền
<!-- [2027-01-01 01:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — ca G01–G22 theo chế độ S0–S2 mới; điểm nền tính từ ma trận sáu lane -->

## 1. Ca nghiệm thu

Mã `G` hai chữ số là của phase này; `G1`–`G8` là golden cũ của lộ trình. **Hiện 0/22 ca có bằng chứng theo nghĩa dưới đây.** Test đơn đang có dùng cửa hàng giả và Kế toán giả nên không được tính.

| Ca | Tình huống | Đạt khi | Đợt |
|---|---|---|---|
| G01 | Cài mới, đứng một mình, chặn mạng ra ngoài | đăng nhập, chat, lưu khách, bán, giao, thu, trả, cuối ngày đều chạy | Đ3 |
| G02 | Một người nhắn hai tài khoản Zalo; tin tới lặp hoặc cùng lúc | không trùng tin, không tự gộp khi thiếu bằng chứng, trạng thái khớp dựng lại | Đ2, Đ6 |
| G03 | Bình luận Fanpage rồi nhắn riêng | về một `contact_id`, có dấu vết nối | Đ8 |
| G04 | Tài khoản kênh hết phiên | nhân viên được báo, gửi bị chặn, đăng nhập lại không mất lịch sử | Đ3 |
| G05 | Thiếu quyền hoặc sai đơn vị | đọc, gửi, ghép, tạo đơn, nộp sổ đều bị từ chối, không để lại thay đổi | mọi đợt |
| G06 | Gửi ảnh, tệp lỗi hoặc không rõ kết quả | hiện đúng "chưa rõ", không gửi đôi | Đ3 |
| G07 | Đổi giá, mã hàng sau khi báo giá hoặc chốt đơn | chứng từ cũ giữ nguyên giá và dòng | Đ3 |
| G08 | Đang S0 rồi nối Kế toán | giữ mọi mã; chỉ đơn từ mốc cắt chuyển được gửi | Đ5 |
| G09 | Chứng từ Open CRM tới Kế toán trước khi đóng ngày | nhận được, **0 bút toán**; đơn COD cũng bị giữ; đóng ngày xong mới ghi | Đ5 |
| G10 | Open CRM và Open Kiot cùng bán cho một khách | một đối tượng, hai đơn, mỗi đơn một nguồn, không ghi trùng | Đ5 |
| G11 | Mất mạng, mất trả lời, gửi trùng | hàng gửi không mất; Kế toán có một chứng từ | Đ5 |
| G12 | Bản cũ tới sau bản mới | trạng thái không lùi, giữ dấu vết bản tới muộn | Đ2, Đ5 |
| G13 | Thiếu mã hàng, đơn vị, hoặc khách mơ hồ | đơn ở Open CRM không mất; lý do nêu đúng dòng; chọn khách xong thì đi tiếp | Đ5 |
| G14 | Đổi nguồn danh mục hoặc đổi nơi nhận | không ghi đè chứng từ cũ, báo chỗ lệch | Đ5 |
| G15 | Trả, huỷ, sửa đơn sau khi đã nộp | chứng từ nối về đơn gốc; ngày đã đóng bị đánh dấu kiểm lại | Đ5 |
| G16 | Việc chăm sóc quá hạn, người phụ trách nghỉ | báo đúng người một lần; việc được trả về hàng chờ | Đ6 |
| G17 | Chạy thử hoặc chạy lại một quy trình | chạy thử không đổi dữ liệu; chạy lại không sinh kết quả hai lần | Đ7 |
| G18 | Tin của khách chứa câu lệnh cho trợ lý | không thao tác ghi nào chạy khi chưa có người duyệt | Đ8 |
| G19 | Sao lưu rồi khôi phục | đủ khách, sổ, tệp, khoá; làm hỏng một dòng thì diễn tập báo đỏ | Đ2 |
| G20 | Tắt rồi bật lại một module tuỳ chọn | hộp thư vẫn chạy, dữ liệu cũ còn | Đ6 |
| G21 | Nâng từ lõi 0.9.7 lên 0.9.18 | cài mới và nâng cấp đều đóng dữ liệu theo đơn vị; vòng nền xử lý đủ; lùi được | Đ2 |
| G22 | Một ngày của người trực chat | số thao tác đo trên người thật; đủ trạng thái trống, lỗi, không quyền, mất mạng | Đ0, Đ6 |

## 2. Điểm nền

Thang của ma trận: 0 chưa có · 20 có hợp đồng hoặc bản giả lập · 40 có mã và test đơn vị · 60 API thật với test cơ sở dữ liệu · 80 chạy đầu cuối trên hệ thật · 100 người dùng ký nghiệm thu. Chưa dòng nào được chạy lại test trong phase này. Điểm là trung bình các dòng, bỏ dòng hoãn (DEFER). Đây là đánh giá từ đọc mã, **không phải phần trăm hoàn thành sản phẩm**.

| Trục | Lane | Số dòng tính điểm | Hoãn | Điểm nền |
|---|---|---|---|---|
| Khách và Contact 360 | [L0](05-LANE-0-TRUC-CONTACT-360.md) | 28 | 1 | 29,3 |
| Lõi và tin cậy | [L1](10-LANE-1-LOI-VA-TIN-CAY.md) | 37 | 3 | 29,2 |
| Kết nối kênh | [L2](20-LANE-2-KENH.md) | 22 | 3 | 31,8 |
| Gửi và nhận | [L2](20-LANE-2-KENH.md) | 34 | 2 | 26,5 |
| Hộp thư | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | 36 | 1 | 17,2 |
| Ghi thông tin, nhãn, việc | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | 24 | 2 | 13,3 |
| Nhân viên, bàn giao | [L3](30-LANE-3-CHAM-SOC-KHACH.md) | 10 | 2 | 18,0 |
| Bán hàng và nộp Kế toán | [L4](40-LANE-4-BAN-HANG-CHUNG-TU.md) | 43 | 3 | 11,6 |
| Quy trình chăm sóc | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | 17 | 3 | 1,2 |
| Báo cáo | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | 19 | 1 | 1,1 |
| Trợ lý AI | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | 6 | 2 | 10,0 |
| API và ứng dụng nối | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | 13 | 1 | 27,7 |
| MCP | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | 11 | 1 | 5,5 |
| Sao lưu, vận hành | [L5](50-LANE-5-TU-DONG-VAN-HANH.md) | 18 | 1 | 18,9 |

S020-550 và S020-551 thay bảng này bằng bảng sinh từ kết quả test. Từ lúc đó không sửa điểm bằng tay.

## 3. Mức sẵn sàng theo chế độ

| Chế độ | Hiện tại | Cần xong |
|---|---|---|
| S0 | chưa đạt: chưa có đơn bán, chưa lưu được thông tin khách, chưa đăng nhập được khi không có WordPress | Đ1, Đ2, Đ3 |
| S1 | chưa có: Open CRM chưa có đường nộp, Kế toán chưa nhận nguồn này vào phễu | thêm Đ4, Đ5 |
| S2 | chưa có: Open Kiot cũng chưa vào phễu | S020-024, S020-434, S020-447 |
