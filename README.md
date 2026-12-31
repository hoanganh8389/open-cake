# Open Cake

<!-- [2026-12-31 11:56 PM Johnny Chu - Chu Hoàng Anh] README-OWNER-FIRST — viết lại cho chủ doanh nghiệp theo khuôn open-kiot: tự chủ, cách chọn và bắt đầu; phần chi tiết chuyển sang docs/GIOI-THIEU-CHI-TIET.md -->

**Tiếng Việt** · [English](README.en.md)

_Hệ sinh thái giúp nhiều doanh nghiệp Việt Nam nhất có khả năng tự làm chủ công nghệ._

<!-- [2026-12-27 08:10 PM Johnny Chu - Chu Hoàng Anh] OWNER-LETTER — lời của chủ dự án đặt đầu README (chủ 2026-12-27): tự chủ mã nguồn, dữ liệu, công nghệ; cam kết hỗ trợ miễn phí 100% -->
> Mình phát triển bộ mã nguồn open-ketoan, open-cake, open-kiot và hàng chục ứng dụng khác với mong muốn doanh nghiệp có thể **hoàn toàn tự chủ mã nguồn, dữ liệu, công nghệ và sử dụng AI để tùy chỉnh phần mềm theo nhu cầu của mình.**
>
> Từ bán hàng, CRM, kho, hóa đơn điện tử đến kế toán, tất cả hướng tới vận hành tự động, liền mạch và xuyên suốt trên một lõi kế toán thống nhất.
>
> Nếu doanh nghiệp, cửa hàng hoặc chuỗi bán lẻ nào muốn áp dụng, mình **CAM KẾT hỗ trợ miễn phí 100%** — từ tư vấn, cài đặt đến cập nhật, chỉnh sửa — cho tới khi hệ thống chạy ổn định và sử dụng được trong thực tế thì thôi.
>
> — **Johnny Chu (Chu Hoàng Anh)** · 📞 0931576886 · ✉️ [hoanganh.itm@gmail.com](mailto:hoanganh.itm@gmail.com)

**Phần mềm CRM và quản lý bán hàng đa kênh mã nguồn mở cho doanh nghiệp Việt Nam, và là một mảnh của bộ ERP mã nguồn mở xuyên suốt: khách hàng, bán hàng, kho, hóa đơn và kế toán chạy trên cùng một lõi, ghi về cùng một sổ.**

**Một khách hàng. Một hành trình xuyên suốt. Một hệ thống quản trị.**

**[Bắt đầu chạy thử](#bắt-đầu-sử-dụng)** · **[Chọn cách sử dụng](#chọn-cách-sử-dụng)**

> **Đang phát triển (31/12/2026).** Dùng để thử trên dữ liệu mẫu. Muốn đưa vào doanh nghiệp thật, liên hệ hỗ trợ trước.

## Khác gì một phần mềm CRM thông thường?

Nhiều doanh nghiệp đang để khách hàng nằm rải rác: tin nhắn ở Zalo, bình luận ở Facebook, số điện thoại trong sổ của nhân viên, đơn hàng ở phần mềm bán hàng, công nợ ở phần mềm kế toán. Nhân viên nghỉ là mất khách, sếp muốn biết một khách đã mua gì và còn nợ bao nhiêu thì phải hỏi ba người.

Với Open Cake, mã nguồn (GPL-2.0-or-later) và dữ liệu khách nằm trên máy chủ của bạn, bạn tự sửa hoặc nhờ AI sửa. Một khách là một định danh (`contact_id`), không ghép chỉ vì trùng tên. **Open Cake không tự ghi sổ kế toán; Open Kế toán là nơi ghi sổ duy nhất.**

## Chọn cách sử dụng

| Cách dùng | Bạn được gì | Hiện trạng | Hướng dẫn |
|---|---|---|---|
| **Cake dùng riêng (CRM)** | Hộp thư, danh bạ, Contact 360, danh mục, sổ chạm khách | Giao diện chạy với dữ liệu mẫu; một phần luồng đã nối máy chủ, kênh thật còn cần nghiệm thu | [Bắt đầu](#bắt-đầu-sử-dụng) |
| **Cake + Zalo / Facebook** | Nhận tin và gửi trả khách, nối thẳng từ máy của bạn (không qua dịch vụ trung gian) | **Một phần**: cài xong là quét QR được; tin thật chưa nghiệm thu; mới gửi được chữ | [Kết nối kênh](docs/architecture/25-KET-NOI-KENH.md) |
| **Cake + Open-Kiot / POS + Open Kế Toán** | Yêu cầu đặt hàng sang bán hàng, kế toán ghi sổ | **Một phần**: chạy với POS / Kế Toán giả | [PHASE-010](docs/phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |

Không bắt buộc cài cả hệ. Phiên bản plugin WordPress [Open CRM](https://github.com/hoanganh8389/open-crm) là sản phẩm song song, có điều kiện cấp phép riêng.

## Bắt đầu sử dụng

Cần Node.js 22.12+ (có `corepack`). Không cần database: giao diện có sẵn dữ liệu mẫu.

```bash
git clone https://github.com/hoanganh8389/open-cake.git && cd open-cake
corepack enable pnpm
pnpm install
pnpm run web:dev     # mở http://localhost:5173/#/inbox
```

Chạy đủ API + PostgreSQL bằng Docker: [hướng dẫn](docs/GIOI-THIEU-CHI-TIET.md#phần-kỹ-thuật).

## Tính năng và tiến độ

- **Đã có:** sổ chạm khách chỉ thêm, `contact_id`, ghép / tách người có bằng chứng; người dùng, vai, khoá API, nhật ký kiểm toán; danh mục hàng theo khuôn Open-Kế Toán.
- **Một phần:** máy chủ API, giao diện nối máy chủ, Zalo, luồng đơn sang POS và kế toán.
- **Dự kiến:** Facebook, gửi hàng loạt, báo cáo, MCP, nhiều site, hoá đơn điện tử và chốt ngày.

Chi tiết: [CHANGELOG](CHANGELOG.md) · [Lộ trình](docs/phases/README.md) · [Bảng trụ cột](docs/GIOI-THIEU-CHI-TIET.md#trụ-cột-đã-có)

## Tìm hiểu thêm và tham gia

- [Giới thiệu chi tiết](docs/GIOI-THIEU-CHI-TIET.md): chủ doanh nghiệp và dev được gì, sơ đồ hệ sinh thái, kiến trúc, skill, các repo liên quan.
- Mở gì trước theo việc cần làm: viết **tài liệu nghiệp vụ** → [AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/](AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) (bắt buộc, khuôn 20 mục); sửa mã → [AGENTS.md](AGENTS.md); nghiệp vụ và Silk → [docs/silk](docs/silk/README.md).
- Không cần biết code. Dán vào ChatGPT hoặc Claude: *"https://github.com/hoanganh8389/open-cake — Research repo này để tạo tài liệu nghiệp vụ chăm sóc khách lâu ngày không mua, theo khuôn 20 mục của repo. Thể hiện flow và mockup, bôi đỏ phần cần bổ sung."*
- [Open Kế Toán](https://github.com/hoanganh8389/open-ketoan) · [Open-Kiot](https://github.com/hoanganh8389/open-kiot) · [Open Backend](https://github.com/hoanganh8389/open-backend)
- Góp ý, báo lỗi: [Issues](https://github.com/hoanganh8389/open-cake/issues)
- [Giấy phép GPL-2.0-or-later](LICENSE): không phí bản quyền; máy chủ, vận hành, AI, đối tác là chi phí theo lựa chọn của bạn. Nhãn hiệu: [TRADEMARK.md](TRADEMARK.md).
