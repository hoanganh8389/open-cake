# Sao lưu, diễn tập và dựng lại trên máy mới

<!-- [2027-01-01 02:56 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-540/541/542: sổ tay sao lưu của bản tự cài -->

## Có gì chạy sẵn

`docker compose up -d` chạy thêm dịch vụ `backup`:

- mỗi 24 giờ tạo một **bộ sao lưu**, giữ 14 bộ đầy đủ mới nhất;
- mỗi 7 ngày **diễn tập**: khôi phục bộ mới nhất vào một CSDL tạm, kiểm, rồi xoá CSDL tạm (CSDL đang chạy không bị đụng);
- `docker compose ps` báo `unhealthy` khi bộ mới nhất quá cũ, thiếu tệp đính kèm, hoặc diễn tập gần nhất không đạt.

Một bộ gồm:

| Thành phần | Trong thư mục sao lưu |
|---|---|
| CSDL (`pg_dump`) + số dòng từng bảng, sha256 | `cake-<giờ UTC>.dump`, `.dump.manifest.json` |
| Danh sách tệp, dấu vân khoá, phiên kênh | `.dump.cake.json` |
| Ảnh chụp volume máy kết nối (`cake-connector-data`, trừ nhật ký) | `cake-<giờ UTC>.connector/` |
| Tệp đính kèm (chung cho mọi bộ, không sửa, không xoá) | `files/` |

## Việc bạn phải tự làm

1. **Cất tệp `.env` ở nơi khác máy này**, nhất là `CAKE_SECRET_KEY` (và `CONNECTOR_ENCRYPTION_KEY` nếu có đặt). Bộ sao lưu chỉ chứa dấu vân (HMAC) của khoá, không chứa khoá. Mất khoá thì phải dán lại khoá cửa hàng và đăng nhập lại mọi kênh.
2. **Đưa bộ sao lưu ra khỏi máy.** Mặc định nó nằm ở volume `cake-backups` trên chính máy đó, mất máy là mất luôn. Đặt `CAKE_BACKUP_DIR` tới ổ khác, hoặc chép định kỳ:
   `docker compose cp backup:/backups ./ban-sao`
3. **Bộ sao lưu chưa được mã hoá** và chứa dữ liệu khách cùng phiên đăng nhập kênh. Chỉ để ở nơi bạn kiểm soát.

Tệp ở bucket S3 (`STORAGE_DRIVER=s3`) cũng được tải về `files/`. Đường này chưa được diễn tập trên bucket thật.

## Lệnh

```bash
docker compose exec backup node --conditions=cake-dist dist/cli/backup.js run      # sao lưu ngay
docker compose exec backup node --conditions=cake-dist dist/cli/backup.js check    # kiểm bộ mới nhất, không cần CSDL
docker compose exec backup node --conditions=cake-dist dist/cli/backup.js drill    # diễn tập ngay
docker compose exec backup node --conditions=cake-dist dist/cli/backup.js status
docker compose logs backup
```

Diễn tập in một dòng cho mỗi phép: `RESTORE` (lược đồ và số dòng khớp), `FILES` (đủ tệp, đúng sha256), `CONNECTOR`, `DATA` (đơn vị, khách, dòng sổ lớn hơn 0), `SC-CAKE-2..5` (sổ và trạng thái khách nhất quán), `ISOLATION` (đơn vị này không đọc được đơn vị khác), `KEY`, `SEALED` (mở được khoá đã mã hoá). Bản cài mới chưa có khách nào thì `DATA` đỏ.

## Dựng lại trên máy mới

1. Cài Docker, lấy mã **cùng phiên bản** với máy cũ.
2. Chép `.env` cũ vào thư mục mã. Giữ `CAKE_SEED_DEV=0` cho bản thật.
3. Đặt bộ sao lưu vào thư mục và khai `CAKE_BACKUP_DIR` trong `.env` trỏ tới nó (cả `files/` và các tệp `cake-*`; thư mục phải ghi được bởi uid 1000).
4. Chỉ bật CSDL, khôi phục, rồi bật tất cả:

```bash
docker compose build
docker compose up -d --wait db
docker compose run --rm --no-deps backup node --conditions=cake-dist dist/cli/backup.js restore --latest
docker compose up -d
```

Khôi phục chỉ chạy vào CSDL **trống**. Nếu đã lỡ `docker compose up` trước, CSDL đã có bảng và lệnh sẽ từ chối, không ghi đè. Thay `--latest` bằng tên tệp `cake-….dump` để chọn bộ cũ hơn.

Lệnh từ chối khi khoá không khớp, tệp thiếu hoặc sai sha256, hoặc bản dump khác manifest.

Tin còn đang chờ gửi trong bản sao bị chuyển thành **"chưa rõ đã gửi"** (có thể nó đã được gửi sau lúc sao lưu). Xem lại hội thoại rồi tự bấm gửi lại nếu cần. Mọi thứ xảy ra sau lúc sao lưu đều mất.

## Phiên Zalo / Facebook khi khôi phục

Mặc định **không** trả lại phiên kênh: sau khôi phục, đăng nhập lại (quét mã) từng kênh.

Thêm `--with-channel-sessions` vào lệnh `restore` để trả lại volume máy kết nối. Trước khi dùng, hiểu rằng:

- **Máy cũ phải tắt hẳn.** Hai máy cùng giữ một phiên sẽ đá nhau và có thể khiến tài khoản bị kênh chặn.
- Phiên là thông tin đăng nhập. Ai có bộ sao lưu và khoá là dùng được tài khoản.
- Phiên trong bản cũ có thể đã hết hạn hoặc bị kênh huỷ. Khi đó vẫn phải quét lại.
- Cần đúng `CAKE_SECRET_KEY` (hoặc `CONNECTOR_ENCRYPTION_KEY`) cũ.
- Chỉ ghi vào volume còn trống.

**Chưa kiểm chứng:** diễn tập mới chứng minh CSDL của máy kết nối mở được sau khi chép. Chưa thử với tài khoản Zalo / Facebook thật xem phiên khôi phục có đăng nhập lại được không.
