# Kiến trúc open-cake — mục lục

## Khuôn tài liệu của repo

<!-- [2026-12-13 02:51 AM Johnny Chu - Chu Hoàng Anh] BAS-12 — bảng ánh xạ khuôn bizcity:skeleton@1 sang tệp đang có, không chép nội dung -->

Repo giữ tên tệp sẵn có; bảng này nói ô nào của khuôn chung nằm ở tệp nào. Mỗi ô một nguồn, không tạo bản thứ hai.

<!-- bizcity:skeleton@1 — ánh xạ -->
| Ô khuôn | Tệp thật | Ghi chú |
|---|---|---|
| CANON | `docs/00-CANON.md` |  |
| ARCHITECTURE | `docs/architecture/10-ARCHITECTURE.md` |  |
| DOMAIN-MODEL | `docs/architecture/20-DATA-SPINE.md` | trục khách, sổ chạm |
| BUSINESS-SPEC | `docs/phases/PHASE-001-KIEN-TRUC-TRUC-CONTACT-ID/README.md`, `docs/phases/BANG-VIEC.md` | yêu cầu theo phase; chưa có một tệp yêu cầu gộp |
| CAPABILITY-MAP | `docs/CAPABILITY-MAP.md` | nền rút từ import |
| ACCEPTANCE | `docs/nghiem-thu/README.md` |  |
| CONTRIBUTING | `CONTRIBUTING.md` |  |
<!-- /bizcity:skeleton -->

## Các tài liệu kiến trúc

- [open-cake · 10 — Kiến trúc tổng thể](10-ARCHITECTURE.md)
- [open-cake · 15 — Danh mục năng lực, action, và lớp dữ liệu mềm](15-CAPABILITIES-AND-FLEX-DATA.md)
- [open-cake · 20 — Trục dữ liệu: Contact 360 nối với Master Data, Document, Accounting Events](20-DATA-SPINE.md)
- [25 — Kết nối kênh: hai luồng (Tự cài · BizCity Hub), một chuẩn 4 bước](25-KET-NOI-KENH.md)
- [26 — Nơi lưu tệp: một bản mã, nhiều site (nghiên cứu để chuẩn hoá)](26-NOI-LUU-TEP.md)
- [open-cake · 30 — Quan sát: log · metric · trace · chẩn đoán (Loki · Prometheus · Tempo · Grafana · Redis)](30-OBSERVABILITY.md)
- [open-cake · 40 — Người dùng, quyền, bằng chứng, bảo mật](40-SECURITY-USERS.md)
- [open-cake · 50 — Triển khai: Docker, biến môi trường, nhiều site, phát hành](50-DEPLOYMENT.md)
- [open-cake · 60 — Giao diện: 13 màn Deplao trên trục `contact_id`](60-UI.md)
- [open-cake · 70 — Chuẩn REST nội bộ](70-API-REST.md)
- [open-cake · 80 — Chuẩn React trong framework](80-REACT.md)
- [open-cake · 90 — Bài học kế thừa từ open-ketoan](90-LESSONS-FROM-OPEN-KETOAN.md)
