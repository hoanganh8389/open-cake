# Open Cake — giới thiệu chi tiết

<!-- [2026-12-31 11:56 PM Johnny Chu - Chu Hoàng Anh] README-OWNER-FIRST — phần chi tiết chuyển từ README sang đây, giữ nguyên chữ -->

Trang chính: [README](../README.md).

## Khác gì một phần mềm CRM thông thường?

Nhiều doanh nghiệp đang để khách hàng nằm rải rác: tin nhắn ở Zalo, bình luận ở Facebook, số điện thoại trong sổ của nhân viên, đơn hàng ở phần mềm bán hàng, công nợ ở phần mềm kế toán. Nhân viên nghỉ là mất khách, sếp muốn biết một khách đã mua gì và còn nợ bao nhiêu thì phải hỏi ba người.

Open Cake không đứng một mình. Nó được thiết kế để chạy cùng [Open-Kiot](https://github.com/hoanganh8389/open-kiot), [Open Kế toán](https://github.com/hoanganh8389/open-ketoan) và các ứng dụng mã nguồn mở khác như **một hệ thống ERP thống nhất**, với **một sổ kế toán duy nhất cho mỗi pháp nhân**: từ tin nhắn đầu tiên của khách tới doanh thu và công nợ là một mạch, thành phần mềm nghiệp vụ liên thông kế toán (accounting-connected business software).

| | CRM rời | Open Cake trong hệ sinh thái Open |
|---|---|---|
| Dữ liệu khách và mã nguồn | Nằm ở nhà cung cấp | Nằm trên máy chủ của bạn, bạn giữ cả mã nguồn |
| Một khách, nhiều kênh | Mỗi kênh một hồ sơ, ghép bằng tay | Một định danh khách (`contact_id`), lịch sử Zalo, Facebook, đơn hàng gom về một chỗ; không ghép chỉ vì trùng tên |
| Từ hội thoại tới đơn và tiền | Chép đơn sang phần mềm bán hàng, kế toán nhập lại | Yêu cầu đặt hàng đi sang POS, Open Kế toán ghi sổ; không ai nhập lại |
| Người dùng và phân quyền | Khai lại ở từng phần mềm | Hướng tới khai một lần tại nguồn có thẩm quyền, dùng xuyên ứng dụng |
| Sửa theo cách chăm sóc khách của mình | Phụ thuộc lộ trình của nhà cung cấp | Tự sửa, hoặc nhờ AI sửa trên nền có sẵn |
| Chi phí | Thuê bao theo tháng, theo người dùng | Mã nguồn mở GPL-2.0-or-later; tự chịu chi phí máy chủ và vận hành |

## Chủ doanh nghiệp được gì

- **Khách hàng là của doanh nghiệp, không phải của từng nhân viên.** Mọi lần chạm khách được ghi vào sổ chạm khách, nhân viên nghỉ thì lịch sử vẫn còn.
- **Nhìn một khách trên một màn.** Contact 360 gom hội thoại, cơ hội, đơn hàng; mục tiêu là thấy cả lịch sử mua và công nợ theo quyền.
- **Không chép số qua lại.** Đơn từ CRM đi sang bán hàng rồi sang kế toán qua chứng từ, Open Cake không tự ghi sổ, nên số liệu không lệch.
- **Lớn lên không phải đổi phần mềm.** Thêm bán hàng, kho, hóa đơn điện tử, kế toán khi cần; mỗi ứng dụng chạy độc lập và nối vào cùng hệ.

## Anh em dev được gì

- **Không xây lại phần nền.** Đăng nhập, phân quyền, tách dữ liệu theo đơn vị, chống gửi lặp, nhật ký kiểm toán lấy từ lõi [Open Backend](https://github.com/hoanganh8389/open-silk).
- **Lõi khách hàng có sẵn.** Sổ chạm khách chỉ thêm, `contact_id`, ghép và tách người có bằng chứng, ba hợp đồng `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1`.
- **Sổ kế toán để Open Kế toán giữ.** Không phải tự viết sổ cái: Open CRM giữ yêu cầu đặt hàng và khách; danh mục hàng đúng khuôn Open Kế toán từ đầu. Đường nộp đơn thẳng sang Open Kế toán đang được làm, chưa dùng được. <!-- [2027-01-01 02:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-404 -->
- **Dùng AI có nền móng.** Claude Code, Cursor, Codex đọc AGENTS.md và skill Open Backend trước khi viết mã, nên ít đoán, ít sửa đi sửa lại, đỡ tốn token.


## Hệ sinh thái từ khách hàng đến sổ kế toán

```mermaid
flowchart TD
    CH["Zalo · Facebook · Website · Điện thoại"]
    CAKE["Open Cake · CRM · Contact 360"]
    POS["Open-Kiot / Open POS · Đơn bán · Thu tiền"]
    STOCK["Kho · Mua hàng · Chứng từ"]
    INV["Open Invoice · Hóa đơn (định hướng)"]
    DAY["Store Day · Đối soát, chốt ngày (định hướng)"]
    GL["Open Kế toán · Một sổ cái theo pháp nhân"]
    CH --> CAKE
    CAKE -. "Đơn bán nộp thẳng (đang làm)" .-> DAY
    POS --> DAY
    POS --> INV
    STOCK --> DAY
    INV --> DAY
    DAY --> GL
    GL -. "Công nợ, lịch sử mua theo quyền (mục tiêu)" .-> CAKE
```

*Kiến trúc đích:* từ một khách nhắn tin, nhân viên tra hồ sơ và lịch sử chăm sóc, lập đơn; chứng từ được nộp sang Open Kế toán và đối soát theo ngày trước khi ghi sổ. Nhân viên chăm sóc khách hàng hướng tới xem được trạng thái đơn, lịch sử mua và công nợ theo quyền, không phải nhập lại số liệu từ nhiều phần mềm. **Open Cake không tự ghi sổ kế toán; Open Kế toán là nơi ghi sổ duy nhất.**

**Tình trạng dự án:** theo [CHANGELOG](../CHANGELOG.md), Open Cake đã dùng lõi Open Backend 0.9.18 <!-- [2027-01-01 11:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105 -->, có máy chủ CRM, quyền, sổ chạm khách, danh mục, hộp thư và luồng yêu cầu đặt hàng. Theo [ROADMAP](phases/README.md), Zalo qua Cell/Hub và đường nộp đơn sang kế toán chưa có (đường qua Open POS đã gỡ ngày 2027-01-01); Facebook, MCP, gửi hàng loạt và đồng bộ xuyên ứng dụng còn theo lộ trình. Open Invoice và Store Day trong sơ đồ là định hướng liên thông, chưa phải luồng nghiệm thu hoàn tất. Phiên bản plugin WordPress [Open CRM](https://github.com/hoanganh8389/open-crm) là sản phẩm song song có điều kiện cấp phép riêng.

**Mở gì trước theo việc cần làm:**

| Việc cần làm | Mở trước |
|---|---|
| Viết **tài liệu nghiệp vụ**, đặc tả, flow, mockup: khách hàng, hội thoại, kênh Zalo / Facebook, chăm sóc, chiến dịch, đơn | [AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/](../AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) (bắt buộc, có khuôn 20 mục) |
| Sửa mã, viết module | [AGENTS.md](../AGENTS.md) |

Không cần biết code. Dán vào ChatGPT hoặc Claude: *"https://github.com/hoanganh8389/open-cake — Research repo này để tạo tài liệu nghiệp vụ chăm sóc khách lâu ngày không mua, theo khuôn 20 mục của repo. Thể hiện flow và mockup, bôi đỏ phần cần bổ sung."*

## Nỗi đau và vì sao Dual Trust
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 2: bảng hai trục trích nguyên văn opensilk-growth brand/messaging.json › dualTrust.vi; vai của open-cake theo docs/00-CANON.md (R-CAKE-SIB-2, R-CAKE-MASTER-*) -->

AI có thể dựng một CRM rất nhanh. Cái khó là nhiều kênh vẫn nhận đúng một khách hàng, phân quyền chính xác và nối yêu cầu đặt hàng với doanh thu, công nợ có căn cứ.

| Technical Trust · Open Backend Core | Business Trust · Business Specs + Open-Kế Toán |
| --- | --- |
| Bảo mật | Chuẩn nghiệp vụ |
| Toàn vẹn dữ liệu | Đúng số liệu tồn kho |
| Phân quyền | Đúng doanh thu, chi phí |
| An toàn giao dịch | Truy vết chứng từ |
| Khả năng nâng cấp | Đối soát sổ sách |
| Khôi phục hệ thống | Kiểm soát kế toán |
| SelfCheck & SelfFix | Căn cứ báo cáo thuế |

<sub>Mọi phép kiểm đều chạy công khai, anh em xem từng cái trên [Trust Scoreboard](https://github.com/hoanganh8389/open-silk/blob/main/docs/trust/TRUST-SCOREBOARD.md).</sub>

Với CRM, nỗi đau hay gặp nhất là dữ liệu khách rời rạc và tiền bị ghi ở chỗ không phải sổ. open-cake chia việc như sau:

- **Trục kỹ thuật** lấy từ lõi Open Backend (Open Backend 0.9.18): đăng nhập, vai và quyền, tách dữ liệu theo đơn vị bằng RLS, chống gửi lặp, bằng chứng mỗi lần ghi, nâng cấp lõi qua bản phát hành.
- **Trục nghiệp vụ:** open-cake **không tự ghi sổ kế toán**. Báo giá, cơ hội, yêu cầu đặt hàng là chứng từ của Cake; đơn bán sau này nộp sang Open-Kế Toán để Kế Toán ghi sổ (đang làm). Hàng hoá, đơn vị tính, mã khách đặt đúng khuôn của Open-Kế Toán ngay từ đầu, nên nối kế toán sau không phải làm lại bảng.

## Tiết kiệm được bao nhiêu
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 3: bảng thời gian trích opensilk-growth docs/POSITIONING.vi.md (timeTargets), số đo có ngày + nguồn -->

Thời gian tới bản chạy được đầu tiên của quy trình chính (lưu dữ liệu thật, test nghiệm thu qua):

| Loại phần mềm | Từ đầu (ước tính) | Open Backend, chưa dùng skill (mục tiêu) | Open Backend + skill (mục tiêu) |
| --- | --- | --- | --- |
| Kế toán doanh nghiệp | 4–8 tuần | 1–2 tuần | 1–3 ngày |
| Quản lý kho | 2–4 tuần | 3–5 ngày | 4–8 giờ |
| Cửa hàng cầm đồ | 3–5 tuần | khoảng 1 tuần | 1–2 ngày |
| Cửa hàng thời trang, quần áo | 3–6 tuần | khoảng 1 tuần | 1–2 ngày |
| CRM chăm sóc khách hàng | 2–4 tuần | 3–5 ngày | 4–8 giờ |
| Một file Excel thành ứng dụng | 1–2 tuần | 1–2 ngày | 1–2 giờ |
| Một tài liệu nghiệp vụ thành ứng dụng đơn giản | 1–2 tuần | khoảng 1 ngày | 10 phút |

Không gồm: đào tạo nhân viên, nhập dữ liệu ban đầu, tích hợp ngân hàng/thuế/vận chuyển, rà soát của kế toán viên, triển khai máy chủ, kiểm soát an toàn trước khi vận hành thật.

Mục tiêu cho bản chạy được đầu tiên của luồng chính, kể cả con số "90%" của Open Backend. Phương pháp và các lượt chạy: [opensilk-benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks).

Số đo ghi trong [CHANGELOG](../CHANGELOG.md): **221 / 221 test** trước và sau lần lên lõi 0.9.0 ngày 16/12/2026, không có ca mới hỏng. Ngày 19/12 repo cập nhật lên lõi 0.9.7; không dùng kết quả này để suy ra toàn bộ tích hợp đã nghiệm thu. Đánh giá tiến độ đầy đủ: [DANH-GIA-TIEN-DO-2026-11-28](phases/DANH-GIA-TIEN-DO-2026-11-28.md).

## Chạy thử nhanh
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 4: ba lệnh có thật trong package.json; giao diện chạy dữ liệu giả lập, không cần database -->

Cần Node.js 22.12+ (có `corepack`). Không cần database: giao diện có sẵn dữ liệu mẫu.

```bash
corepack enable pnpm
pnpm install
pnpm run web:dev     # mở http://localhost:5173/#/inbox
```

Thêm `?mock=empty|error|denied|slow` để xem bốn trạng thái của màn. Muốn chạy cả API + PostgreSQL bằng Docker: xem [Chạy đầy đủ](#chạy-đầy-đủ-api--postgresql) bên dưới.

## Trụ cột đã có
<!-- [2026-12-08 05:53 PM Johnny Chu - Chu Hoàng Anh] README-STANDARD — chủ 2026-12-08: câu trạng thái viết thành lợi ích -->
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 5: trạng thái theo docs/phases/README.md và DANH-GIA-TIEN-DO-2026-11-28 -->

| Trụ cột | Trạng thái | Ở đâu |
| --- | --- | --- |
| Hợp đồng zod một chỗ, danh mục năng lực, 3 hợp đồng của Cake | có | [packages/contracts](../packages/contracts) · [docs/contracts](contracts/README.md) |
| Sổ chạm khách chỉ thêm, `contact_id`, ghép / tách người có bằng chứng | có; còn outbox (S005-6) | [packages/care-kernel](../packages/care-kernel) · [PHASE-005](phases/PHASE-005-CARE-KERNEL-SO-CHAM-KHACH/README.md) |
| Máy chủ API trên lõi Open Backend: action → REST, chống gửi lặp, SSE, `/metrics` | có; còn CI và script vận hành | [apps/api](../apps/api) · [PHASE-016](phases/PHASE-016-KHUNG-CHAY-PLATFORM-QUAN-SAT/README.md) |
| Người dùng, vai, khoá API, nhật ký kiểm toán hash-chain, RLS | có | [PHASE-004](phases/PHASE-004-NGUOI-DUNG-QUYEN-BANG-CHUNG/README.md) · [40-SECURITY-USERS](architecture/40-SECURITY-USERS.md) |
| Giao diện hộp thư, danh bạ, Contact 360, danh mục, kênh, bảng điều khiển | có, chạy với dữ liệu mẫu; nhiều luồng đọc/ghi máy chủ đã nối, kênh thật còn cần nghiệm thu | [apps/web](../apps/web) · [PHASE-007](phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/README.md) |
| Danh mục hàng độc lập theo khuôn Open-Kế Toán | có | [PHASE-017](phases/PHASE-017-DANH-MUC-DOC-LAP-SAN-ANH-XA/README.md) |
| Kênh Zalo qua Cell / Hub (cổng nhận, hàng chờ lệnh gửi) | một phần: phía Cake có, chưa chạy thật đầu-cuối | [PHASE-006](phases/PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) |
| Yêu cầu đặt hàng → POS → Kế Toán | một phần: chạy với POS / Kế Toán giả | [PHASE-010](phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |
| Nơi lưu tệp theo site (đĩa / R2) | một phần | [PHASE-018](phases/PHASE-018-NOI-LUU-TEP/README.md) |
| Facebook Page / cá nhân / Group, gửi hàng loạt, báo cáo, MCP, nhiều site | dự kiến | [docs/phases](phases/README.md) |

## Skill đi kèm và cách dùng
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 6: skill công khai, lệnh cài lấy từ README của từng repo -->

Anh em muốn *build a CRM with AI agents* (Claude Code, Cursor, Codex, Gemini CLI) mà không dựng lại lõi khách hàng thì dùng các skill này:

| Skill | Dùng khi | Lệnh / prompt mẫu |
| --- | --- | --- |
| [opensilk-crm-kit](https://github.com/hoanganh8389/opensilk-crm-kit) | anh em làm CRM riêng và muốn AI dùng lại danh bạ, ghép danh tính, hộp thư, quyền có sẵn | `node tools/opensilk.mjs install-skill --project ../my-crm` rồi hỏi agent: "Lập kế hoạch dùng lại phần CRM có sẵn của Open Backend cho quy trình chăm sóc khách của tôi" |
| [opensilk-skills](https://github.com/hoanganh8389/opensilk-skills) | anh em muốn agent biết Open Backend có gì trước khi viết mã | `npx skills add hoanganh8389/opensilk-skills --skill opensilk-start` |
| [Clone Everything](https://github.com/hoanganh8389/clone-everything) | anh em có một trang mô tả nghiệp vụ và muốn ra app chạy được | `npx skills add hoanganh8389/clone-everything` rồi: "Dựng ứng dụng từ tài liệu nghiệp vụ docs/cham-soc-khach.md" |
| [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) | danh sách khách, đơn đang nằm trong file Excel | `npx -y github:hoanganh8389/excel-to-anything extract khach-hang.xlsx --out .excel-to-anything` |
| [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) | anh em có ảnh chụp một phần mềm CRM đang dùng và muốn dựng lại | `npx skills add hoanganh8389/screenshot-to-anything` rồi: "Dựng lại màn hộp thư theo ảnh chụp này trên Open Backend" |

## Các repo liên quan

| Ứng dụng / nền tảng | Vai trò |
| --- | --- |
| **[Open Cake](https://github.com/hoanganh8389/open-cake)** / [Open CRM](https://github.com/hoanganh8389/open-crm) | Khách hàng, hội thoại, chăm sóc, cơ hội bán hàng, yêu cầu đặt hàng |
| [Open-Kiot](https://github.com/hoanganh8389/open-kiot) / [Open POS](https://github.com/hoanganh8389/open-pos) | Bán hàng, thanh toán, vận hành cửa hàng |
| [Open Kế toán](https://github.com/hoanganh8389/open-ketoan) | Lõi quản trị kế toán, công nợ, giá vốn, chứng từ, sổ cái và báo cáo |
| Open Invoice (định hướng) | Liên thông phát hành, điều chỉnh, theo dõi hóa đơn điện tử |
| [Open Backend](https://github.com/hoanganh8389/open-silk) | Lõi kỹ thuật dùng chung: quyền, workspace, chứng từ, đồng bộ, Trust |
| [Open BA](https://github.com/hoanganh8389/open-ba) | Thư viện nghiệp vụ và kinh nghiệm cho AI kế thừa |
| [Open Setup](https://github.com/hoanganh8389/bizcity-open-setup) | Nền tảng thiết lập, cấp phát và vận hành hệ thống |
| [Open Backend CRM Kit](https://github.com/hoanganh8389/opensilk-crm-kit) · [Benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks) | Skill tái sử dụng năng lực CRM, bằng chứng đo hiệu quả |
| [Open Backend Growth](https://github.com/hoanganh8389/opensilk-growth) | Chuẩn README và thông điệp hệ sinh thái |

**Không chỉ sở hữu một CRM. Hãy sở hữu khách hàng, dữ liệu, doanh thu và toàn bộ hệ thống phần mềm doanh nghiệp mình.**

Anh em muốn dùng thử hoặc đóng góp nghiệp vụ, vui lòng [mở issue](https://github.com/hoanganh8389/open-cake/issues).

## Phần kỹ thuật

### Chạy đầy đủ (API + PostgreSQL)

<!-- [2026-11-24 08:16 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 — có API + Postgres; danh mục chạy máy chủ thật, màn khác còn giả lập. -->

```bash
corepack enable pnpm   # một lần trên máy (pnpm 9, theo packageManager)
pnpm install
pnpm test           # hợp đồng + bộ giả lập; thêm TEST_DATABASE_URL=postgres://…/cake_test (tên CSDL PHẢI có chữ test — R-STD-SEC-5) để chạy cả test tích hợp API trên Postgres
pnpm run typecheck
pnpm core:link ../open-silk   # máy dev: chạy open-cake trên bản open-silk cạnh bên (bizcity dev link-core của lõi); trả: pnpm core:unlink
pnpm run web:dev     # http://localhost:5173/#/inbox — ?mock=empty|error|denied|slow xem 4 trạng thái
```

Màn: `#/inbox` · `#/contacts` · `#/contacts/01JDAC00000000000000000001` (Contact 360 ca vàng Facebook) · `#/catalog` · `#/channels` · `#/dashboard` · `#/settings`.

**Bằng Docker** — web + api + Postgres (cạnh ketoan / okt-* trên cùng máy):

```bash
cp .env.example .env            # đặt JWT_SECRET và CAKE_SECRET_KEY (bắt buộc; mỗi khoá: openssl rand -hex 32). Máy kết nối Zalo / Facebook tự chạy cùng
docker compose up -d --build    # db · db-migrate (lõi open-core @bizcity/platform + open-cake, gieo dữ liệu GIẢ LẬP) · api · web
# http://127.0.0.1:8110/?api=mix#/catalog   Hàng hoá chạy máy chủ thật, màn khác còn giả lập
# http://127.0.0.1:8110/#/inbox             toàn bộ giả lập (như trước)
# http://127.0.0.1:8120/api/v1/system/health/ready   API trực tiếp
```

`?api=`: không có = giả lập · `mix` = năng lực đã có máy chủ đi API, còn lại giả lập · `http` = mọi màn đi API (màn chưa có máy chủ báo `CAKE_NOT_ON_SERVER`). Ảnh `open-cake-web` chạy lại test + typecheck khi build.

### Đọc theo thứ tự

| Tài liệu | Một câu |
|---|---|
| [**Canon chung ở bizcity-platform**](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/canon/README.md) | **nguyên tắc chung giữa mọi repo Bizcity** (bản chủ ở repo điều phối open-hub; thêm mô hình B2B, hai repo điều phối open-hub / open-setup, chuẩn tái sử dụng năng lực, chuẩn dữ liệu trục cứng + lớp mềm) — vì sao (per-agent, mã mở + dịch vụ), lời hứa thị trường, một app một trục, **bốn trục dữ liệu** (Master Data · Document · Accounting Events · Contact 360), Twin Brain kiểm chứng, hợp đồng `bizcity_*@N`, chuẩn REST / React / quan sát chung, hai bản song song, nghiệm thu hệ |
| [docs/00-CANON.md](00-CANON.md) | bốn câu không phá, luật `R-CAKE-*`, bảng luật kế thừa từ open-ketoan, bản đồ tài liệu |
| [docs/architecture/](architecture/10-ARCHITECTURE.md) | 10 tổng thể · 20 trục dữ liệu · 30 quan sát (Loki · Prometheus · Tempo · Grafana · Redis) · 40 người dùng & bảo mật · 50 triển khai Docker · 60 giao diện · 70 REST nội bộ · 80 React · 90 bài học từ open-ketoan |
| [docs/contracts/](contracts/README.md) | `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1` |
| [docs/phases/](phases/README.md) | lộ trình PHASE-001…019, đường găng, golden case Facebook G1–G8 |
| [docs/ui/](ui/mockup-shots/) | 11 ảnh giao diện chủ duyệt + mã bản mẫu React |
| [docs/reference/open-crm-wp/](reference/open-crm-wp/README.md) | thiết kế gốc của Open CRM bản WordPress (sổ chăm sóc, kernel, UI lean) |
| [docs/adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md](adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md) | vì sao cùng khung open-ketoan, vì sao trục là contact |
| [AGENTS.md](../AGENTS.md) | nếp làm việc cho người và agent |

### Vì sao "Cake"

Mỗi khách hàng là **một chiếc bánh nhiều lớp**: lớp Zalo, lớp Facebook, lớp comment, lớp đơn hàng, lớp công nợ — nhiều lớp nhưng **một chiếc bánh, một `contact_id`**. Dev không phải tự xây lõi hội thoại hay lõi danh tính; dev làm giao diện, quy trình ngành, module. Kernel bảo đảm mỗi lần chạm khách đều ghi sổ, truy vết được, AI (Cell) đọc được qua MCP.

### Ba dự án anh em, một nguyên tắc

| Dự án | Sổ | Trái tim | Trục |
|---|---|---|---|
| Open Kế Toán | sổ cái | bút toán Nợ = Có | `partner_id`, `item_id` |
| Open Kiot / POS | sổ bán lẻ | giao dịch ba chân | `txn_id` |
| **Open Cake** | **sổ chạm khách** | **mỗi lần chạm khách là một dòng** | **`contact_id`** |

Cell Zalo Brain là não điều phối (AI, kịch bản, skill, phiên kênh) — **không** là chủ dữ liệu nào.

### Giấy phép

Mã: GPL-2.0-or-later ([LICENSE](../LICENSE)). Nhãn hiệu BizCity: [TRADEMARK.md](../TRADEMARK.md).
