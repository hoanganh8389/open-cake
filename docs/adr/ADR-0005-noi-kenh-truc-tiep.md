# ADR-0005 — Nối Zalo / Facebook trực tiếp, bỏ đường BizCity Hub

<!-- [2027-01-01 02:21 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — chủ 2027-01-01: "bỏ phương án kết nối bằng bizcity, build việc kết nối zalo, fb trực tiếp vào open cake mà ko cần thông qua bizcity api nữa." -->

**Trạng thái:** Chấp nhận (chủ dự án, 2027-01-01) · **Sửa:** R-CAKE-CELL-1 ở 00-CANON; D-KN-1, D-KN-6 ở 25-KET-NOI-KENH

## Quyết định

1. Open CRM chỉ có **một** đường ra kênh: **máy kết nối** của chính doanh nghiệp (`zalo-hub-connector`: `zca-js` cho Zalo cá nhân, `fbchat-v2` cho Facebook cá nhân), chạy sẵn trong Docker Compose.
2. Bỏ chế độ `hub`, mọi biến `CAKE_HUB_*` và gợi ý BizCity Hub trên màn hình.
3. Giữ nguyên hai hợp đồng `bizcity_touch@1` và `bizcity_channel_command@1` (tên định danh; không phải lời gọi tới BizCity).
4. Máy kết nối dựng từ repo công khai [zalo-hub](https://github.com/hoanganh8389/zalo-hub), ghim đúng commit trong `docker-compose.yml`.

## Hệ quả

- Đơn vị từng dùng Hub: số chuyển sang "ngắt kết nối", đăng nhập lại là khớp theo mã tài khoản kênh; khách, hội thoại, tin, sổ chạm khách giữ nguyên (migration 0110).
- `CAKE_SECRET_KEY` thành bắt buộc; khoá mã hoá phiên đăng nhập dẫn xuất từ nó.
- Fanpage, Zalo OA, nhóm Facebook **chưa** nối được (trước đây định đi qua Hub). Cần một đường trực tiếp bằng Meta app / OA của doanh nghiệp.
- Máy kết nối hiện **chỉ gửi chữ**: gửi ảnh / tệp ra kênh bị chặn tới khi zalo-hub gửi được (bật lại bằng `CAKE_CONNECTOR_ATTACHMENTS=1`).
- Zalo / Facebook cá nhân là đường không chính thức: tài khoản có thể bị kiểm tra hoặc khoá. Dùng tài khoản phụ.
