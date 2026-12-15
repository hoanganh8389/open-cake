# open-cake

<!-- [2026-11-24 02:40 PM Johnny Chu - Chu Hoàng Anh] INIT — chủ (2026-11-24): tạo repo open-cake; web TypeScript cùng khung open-ketoan; trục contact_id; song song với plugin WordPress open-crm. -->
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — chủ 2026-12-07: viết lại theo chuẩn tám mục (opensilk-growth docs/README-STANDARD.vi.md), giọng anh em dev; phần kỹ thuật dời xuống sau mục 7; thêm bản tiếng Anh README.en.md -->

**Tiếng Việt** · [English](README.en.md)

<!-- [2026-12-14 08:36 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — trợ lý AI chỉ nhận link gốc vẫn thấy trang dẫn -->
**Mở gì trước theo việc cần làm:**

| Việc cần làm | Mở trước |
|---|---|
| Viết **tài liệu nghiệp vụ**, đặc tả, flow, mockup: khách hàng, hội thoại, kênh Zalo / Facebook, chăm sóc, chiến dịch, đơn | [AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/](AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) (bắt buộc, có khuôn 20 mục) |
| Sửa mã, viết module | [AGENTS.md](AGENTS.md) |

Không cần biết code. Dán vào ChatGPT hoặc Claude: *"https://github.com/hoanganh8389/open-cake — Research repo này để tạo tài liệu nghiệp vụ chăm sóc khách lâu ngày không mua, theo khuôn 20 mục của repo. Thể hiện flow và mockup, bôi đỏ phần cần bổ sung."*

<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 1: mở đầu nói với anh em dev -->
**CRM web mã nguồn mở trên Open Silk: một khách hàng là một `contact_id`, dù khách đến từ kênh nào.**

Anh em dev giờ nhờ AI dựng một CRM chăm sóc khách nhanh lắm. Cái khó đến sau: cùng một người nhắn Zalo, comment Facebook, gọi điện rồi đặt đơn, app lại sinh ra mấy hồ sơ khác nhau; tin nhắn lặp, ai được xem hội thoại nào thì lộn xộn. open-cake làm sẵn phần lõi khách hàng đó. Anh em giữ mã và dữ liệu trong tay, chỉ viết giao diện, quy trình ngành, module riêng; AI không phải tốn token dựng lại danh bạ, hộp thư, phân quyền; đóng gói bằng Docker là chạy.

> **Open Cake** là bản **web** của Open CRM trong hệ Bizcity: một bản mã, mỗi site một database PostgreSQL, do `bizcity-open-setup` cấp site — cùng khung với [open-ketoan](https://github.com/hoanganh8389/open-ketoan). Trái tim là **sổ chạm khách chỉ thêm** và **`contact_id` là trục duy nhất**: tin nhắn, bình luận, thẻ, việc, đơn, giấy tờ từ **mọi kênh** (Zalo cá nhân, Zalo OA, Facebook cá nhân, Facebook Page, Facebook Group, comment, web, điện thoại) đều rơi về một người.
>
> **Định hướng:** *Lõi khách hàng ổn định — Kênh sống ở Cell — Hợp đồng rõ ràng — Dữ liệu do người dùng kiểm soát.*

<!-- [2026-12-08 12:23 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — bỏ ghi chú nội bộ khỏi README (chủ 2026-12-08) -->
**Đã chạy hôm nay:** máy chủ thật cho đăng nhập, quyền, sổ chạm khách, danh mục, hộp thư và đơn trên PostgreSQL. Kênh Zalo / Facebook là bước tiếp theo trên lộ trình. Cần CRM chạy thật ngay? Plugin WordPress [`open-crm`](https://github.com/hoanganh8389/open-crm) là bản Open CRM khách đang dùng.

<!-- opensilk:campaign:start -->
<p align="center"><a href="https://github.com/hoanganh8389/open-silk"><img src="https://raw.githubusercontent.com/hoanganh8389/opensilk-growth/main/brand/kill-saas-now.svg" alt="KILL SAAS NOW. 10 minutes. 90% already done. If you want. Built for ownership. Powered by reuse. Verified by evidence." width="720"></a></p>

**KILL SAAS NOW. 10 minutes. 90% already done. If you want.** Built for ownership. Powered by reuse. Verified by evidence.

**Kill one SaaS. Own your business.**

- **Own your customers** — [Open Cake](https://github.com/hoanganh8389/open-cake).
- **Own your sales** — [Open-Kiot](https://github.com/hoanganh8389/open-kiot) & [Open POS](https://github.com/hoanganh8389/open-pos).
- **Own your numbers** — [Open-Kế toán](https://github.com/hoanganh8389/open-ketoan).
- **Own your technology** — [OpenSilk](https://github.com/hoanganh8389/open-silk).

**This repo: Kill CRM SaaS. Own Your Customers.**

<sub>Kill means ending a subscription by choice, after you migrate, back up and accept the result. Keep your SaaS if it is the right choice.</sub>
<!-- opensilk:campaign:end -->

<!-- opensilk:value:start -->
> **Agent Less. Build More.** Why pay AI to solve the same problem twice?
>
> - **Less Rebuilding:** reuse the OpenSilk foundation.
> - **Less Rewriting:** reuse capabilities from Open Library.
> - **Less Rediscovery:** reuse business knowledge through Silk Threads.
>
> **This repo — Less Rediscovery:** customer identity and CRM rules.
>
> [Try AgentLess Skill](https://github.com/hoanganh8389/agentless-skill#quick-start) · [OpenSilk](https://github.com/hoanganh8389/open-silk) · [Open Library](https://bizcity.vn/open-library/) · [See the benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks/blob/main/BENCHMARKS.md)
>
> **OpenSilk — The open-source Neuralese framework for AI-built, accounting-connected business software.** Open Neuralese, our open semantic standard for helping AI agents find and reuse business knowledge and capabilities, is a draft today. Correct books. Your own data.
<!-- opensilk:value:end -->

## Nỗi đau và vì sao Dual Trust
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 2: bảng hai trục trích nguyên văn opensilk-growth brand/messaging.json › dualTrust.vi; vai của open-cake theo docs/00-CANON.md (R-CAKE-SIB-2, R-CAKE-MASTER-*) -->

AI hiện nay có thể tạo ra một ứng dụng bán hàng rất nhanh. Nhưng ứng dụng chạy được chưa chắc đã tính đúng tồn kho, công nợ, giá vốn và lợi nhuận.

| Technical Trust · OpenSilk Core | Business Trust · Business Specs + Open-Kế Toán |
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

- **Trục kỹ thuật** lấy từ lõi Open Silk (`@bizcity/platform` 0.8.1): đăng nhập, vai và quyền, tách dữ liệu theo đơn vị bằng RLS, chống gửi lặp, bằng chứng mỗi lần ghi, nâng cấp lõi qua bản phát hành.
- **Trục nghiệp vụ:** open-cake **không tự ghi sổ kế toán**. Báo giá, cơ hội, yêu cầu đặt hàng là chứng từ của Cake; tiền đi `cake.order_request` → POS → Open-Kế Toán ghi sổ. Hàng hoá, đơn vị tính, mã khách đặt đúng khuôn của Open-Kế Toán ngay từ đầu, nên nối kế toán sau không phải làm lại bảng.


## Tiết kiệm được bao nhiêu
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 3: bảng thời gian trích opensilk-growth docs/POSITIONING.vi.md (timeTargets), số đo có ngày + nguồn -->

Thời gian tới bản chạy được đầu tiên của quy trình chính (lưu dữ liệu thật, test nghiệm thu qua):

| Loại phần mềm | Từ đầu (ước tính) | OpenSilk, chưa dùng skill (mục tiêu) | OpenSilk + skill (mục tiêu) |
| --- | --- | --- | --- |
| Kế toán doanh nghiệp | 4–8 tuần | 1–2 tuần | 1–3 ngày |
| Quản lý kho | 2–4 tuần | 3–5 ngày | 4–8 giờ |
| Cửa hàng cầm đồ | 3–5 tuần | khoảng 1 tuần | 1–2 ngày |
| Cửa hàng thời trang, quần áo | 3–6 tuần | khoảng 1 tuần | 1–2 ngày |
| CRM chăm sóc khách hàng | 2–4 tuần | 3–5 ngày | 4–8 giờ |
| Một file Excel thành ứng dụng | 1–2 tuần | 1–2 ngày | 1–2 giờ |
| Một tài liệu nghiệp vụ thành ứng dụng đơn giản | 1–2 tuần | khoảng 1 ngày | 10 phút |

Không gồm: đào tạo nhân viên, nhập dữ liệu ban đầu, tích hợp ngân hàng/thuế/vận chuyển, rà soát của kế toán viên, triển khai máy chủ, kiểm soát an toàn trước khi vận hành thật.

Mục tiêu cho bản chạy được đầu tiên của luồng chính, kể cả con số "90%" của Open Silk. Phương pháp và các lượt chạy: [opensilk-benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks).

Số đo thật của repo này (nguồn: [CHANGELOG](CHANGELOG.md), 2026-12-07): **209 / 209 test** đạt trên PostgreSQL thật. Đánh giá tiến độ đầy đủ: [DANH-GIA-TIEN-DO-2026-11-28](docs/phases/DANH-GIA-TIEN-DO-2026-11-28.md).

<!-- opensilk:scoreboard:start -->
## Vision and scoreboard for AI-built business applications

**Vision:** Anyone can build and own trustworthy software with AI.

**Mission:** Democratize ownership of technology, data and business operations, so people and AI can build, use, replace and upgrade applications independently as one continuous, trusted, self-owned system.

**North Star:** Time and cost to turn a business intent into a correct, safe, verifiable and maintainable result, not lines of code generated.

| North Star metric | D90 target | D365 target |
| --- | ---: | ---: |
| PE03 · Cost per accepted app reduction | ≥ 40 % | ≥ 60 % |
| PE04 · Time to trusted app reduction | ≥ 50 % | ≥ 70 % |
| AD11 · Organic agent selection rate | ≥ 15 % | ≥ 35 % |
| BR03 · Business reuse rate | ≥ 40 % | ≥ 65 % |
| FW01 · Verified learning conversion | ≥ 75 % | ≥ 95 % |
| FW03 · Known error recurrence | ≤ 15 / 1000 runs | ≤ 4 / 1000 runs |
| TR08 · Context continuity task success | ≥ 90 % | ≥ 98 % |
| AP01 · Repeat adoption | ≥ 35 % | ≥ 60 % |
| AP03 · Verified cross-app agent task rate | ≥ 90 % | ≥ 98 % |

<sub>D90 and D365 targets. Live status, evidence and all 59 metrics: [OpenSilk Agent Adoption Scoreboard](https://github.com/hoanganh8389/opensilk-growth/blob/main/reports/scoreboard.md) · strategy: [Bizcity Agent-Centric](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/strategy/BIZCITY-AGENT-CENTRIC-STRATEGY.md).</sub>
<!-- opensilk:scoreboard:end -->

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
| Hợp đồng zod một chỗ, danh mục năng lực, 3 hợp đồng của Cake | có | [packages/contracts](packages/contracts) · [docs/contracts](docs/contracts/README.md) |
| Sổ chạm khách chỉ thêm, `contact_id`, ghép / tách người có bằng chứng | có; còn outbox (S005-6) | [packages/care-kernel](packages/care-kernel) · [PHASE-005](docs/phases/PHASE-005-CARE-KERNEL-SO-CHAM-KHACH/README.md) |
| Máy chủ API trên lõi Open Silk: action → REST, chống gửi lặp, SSE, `/metrics` | có; còn CI và script vận hành | [apps/api](apps/api) · [PHASE-016](docs/phases/PHASE-016-KHUNG-CHAY-PLATFORM-QUAN-SAT/README.md) |
| Người dùng, vai, khoá API, nhật ký kiểm toán hash-chain, RLS | có | [PHASE-004](docs/phases/PHASE-004-NGUOI-DUNG-QUYEN-BANG-CHUNG/README.md) · [40-SECURITY-USERS](docs/architecture/40-SECURITY-USERS.md) |
| Giao diện hộp thư, danh bạ, Contact 360, danh mục, kênh, bảng điều khiển | có, chạy ngay với dữ liệu mẫu; đang nối dần máy chủ thật | [apps/web](apps/web) · [PHASE-007](docs/phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/README.md) |
| Danh mục hàng độc lập theo khuôn Open-Kế Toán | có | [PHASE-017](docs/phases/PHASE-017-DANH-MUC-DOC-LAP-SAN-ANH-XA/README.md) |
| Kênh Zalo qua Cell / Hub (cổng nhận, hàng chờ lệnh gửi) | một phần: phía Cake có, chưa chạy thật đầu-cuối | [PHASE-006](docs/phases/PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) |
| Yêu cầu đặt hàng → POS → Kế Toán | một phần: chạy với POS / Kế Toán giả | [PHASE-010](docs/phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |
| Nơi lưu tệp theo site (đĩa / R2) | một phần | [PHASE-018](docs/phases/PHASE-018-NOI-LUU-TEP/README.md) |
| Facebook Page / cá nhân / Group, gửi hàng loạt, báo cáo, MCP, nhiều site | dự kiến | [docs/phases](docs/phases/README.md) |

## Skill đi kèm và cách dùng
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 6: skill công khai, lệnh cài lấy từ README của từng repo -->

Anh em muốn *build a CRM with AI agents* (Claude Code, Cursor, Codex, Gemini CLI) mà không dựng lại lõi khách hàng thì dùng các skill này:

| Skill | Dùng khi | Lệnh / prompt mẫu |
| --- | --- | --- |
| [opensilk-crm-kit](https://github.com/hoanganh8389/opensilk-crm-kit) | anh em làm CRM riêng và muốn AI dùng lại danh bạ, ghép danh tính, hộp thư, quyền có sẵn | `node tools/opensilk.mjs install-skill --project ../my-crm` rồi hỏi agent: "Lập kế hoạch dùng lại phần CRM có sẵn của OpenSilk cho quy trình chăm sóc khách của tôi" |
| [opensilk-skills](https://github.com/hoanganh8389/opensilk-skills) | anh em muốn agent biết Open Silk có gì trước khi viết mã | `npx skills add hoanganh8389/opensilk-skills --skill opensilk-start` |
| [Clone Everything](https://github.com/hoanganh8389/clone-everything) | anh em có một trang mô tả nghiệp vụ và muốn ra app chạy được | `npx skills add hoanganh8389/clone-everything` rồi: "Dựng ứng dụng từ tài liệu nghiệp vụ docs/cham-soc-khach.md" |
| [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) | danh sách khách, đơn đang nằm trong file Excel | `npx -y github:hoanganh8389/excel-to-anything extract khach-hang.xlsx --out .excel-to-anything` |
| [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) | anh em có ảnh chụp một phần mềm CRM đang dùng và muốn dựng lại | `npx skills add hoanganh8389/screenshot-to-anything` rồi: "Dựng lại màn hộp thư theo ảnh chụp này trên OpenSilk" |

## Các repo liên quan
<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — mục 7: profile core không có khối ecosystem, bảng tay, chỉ repo công khai -->

| Repo | Vai |
| --- | --- |
| [open-silk](https://github.com/hoanganh8389/open-silk) | lõi kỹ thuật `@bizcity/*` mà open-cake chạy trên |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | sổ kế toán, nơi duy nhất ghi tiền |
| [open-kiot](https://github.com/hoanganh8389/open-kiot) | POS bán lẻ, nhận yêu cầu đặt hàng từ Cake |
| [opensilk-crm-kit](https://github.com/hoanganh8389/opensilk-crm-kit) | bộ skill để agent dùng lại phần CRM |
| [opensilk-benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks) | bằng chứng đo thời gian và token |
| [opensilk-growth](https://github.com/hoanganh8389/opensilk-growth) | chuẩn README, thông điệp, từ khoá |

---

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
cp .env.example .env            # đặt JWT_SECRET (bắt buộc — nền chặn khoá mặc định)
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
| [docs/00-CANON.md](docs/00-CANON.md) | bốn câu không phá, luật `R-CAKE-*`, bảng luật kế thừa từ open-ketoan, bản đồ tài liệu |
| [docs/architecture/](docs/architecture/10-ARCHITECTURE.md) | 10 tổng thể · 20 trục dữ liệu · 30 quan sát (Loki · Prometheus · Tempo · Grafana · Redis) · 40 người dùng & bảo mật · 50 triển khai Docker · 60 giao diện · 70 REST nội bộ · 80 React · 90 bài học từ open-ketoan |
| [docs/contracts/](docs/contracts/README.md) | `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1` |
| [docs/phases/](docs/phases/README.md) | lộ trình PHASE-001…019, đường găng, golden case Facebook G1–G8 |
| [docs/ui/](docs/ui/mockup-shots/) | 11 ảnh giao diện chủ duyệt + mã bản mẫu React |
| [docs/reference/open-crm-wp/](docs/reference/open-crm-wp/README.md) | thiết kế gốc của Open CRM bản WordPress (sổ chăm sóc, kernel, UI lean) |
| [docs/adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md](docs/adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md) | vì sao cùng khung open-ketoan, vì sao trục là contact |
| [AGENTS.md](AGENTS.md) | nếp làm việc cho người và agent |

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

Mã: GPL-2.0-or-later ([LICENSE](LICENSE)). Nhãn hiệu BizCity: [TRADEMARK.md](TRADEMARK.md).

<!-- bizcity:silk-value:start -->
## Nghiệp vụ và Silk Thread

Chưa có Silk Thread nào và chưa kiểm kê nghiệp vụ: số nghiệp vụ là UNKNOWN, không phải 0.

**Hiệu quả:** chưa đo. Không suy ra tiết kiệm token hay chi phí từ số sợi.
<!-- bizcity:silk-value:end -->

<!-- opensilk:footer:start -->
---

## [KILL SAAS NOW](https://github.com/hoanganh8389/open-silk)

**10 minutes. 90% already done. If you want.**

Kill one SaaS. Own your business.

- **Own your customers** — [Open Cake](https://github.com/hoanganh8389/open-cake).
- **Own your sales** — [Open-Kiot](https://github.com/hoanganh8389/open-kiot) & [Open POS](https://github.com/hoanganh8389/open-pos).
- **Own your numbers** — [Open-Kế toán](https://github.com/hoanganh8389/open-ketoan).
- **Own your technology** — [OpenSilk](https://github.com/hoanganh8389/open-silk).

Start with 90% done. Aim for up to 90% fewer AI tokens.

Tools of the campaign: [Clone Everything](https://github.com/hoanganh8389/clone-everything) · [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) · [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) · [HTML to Anything](https://github.com/hoanganh8389/html-to-anything) · [AgentLess](https://github.com/hoanganh8389/agentless-skill).

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

⭐ [Star OpenSilk on GitHub](https://github.com/hoanganh8389/open-silk) · [Report an issue](https://github.com/hoanganh8389/open-cake/issues) — Built in the open by the OpenSilk maintainers.

<sub>Built for ownership. Powered by reuse. Verified by evidence.</sub>

## [BỎ SAAS NGAY](https://github.com/hoanganh8389/open-silk)

**10 phút. 90% đã làm sẵn. Nếu bạn muốn.**

Bỏ một SaaS. Làm chủ doanh nghiệp của bạn.

- **Sở hữu khách hàng** — [Open Cake](https://github.com/hoanganh8389/open-cake).
- **Sở hữu bán hàng** — [Open-Kiot](https://github.com/hoanganh8389/open-kiot) & [Open POS](https://github.com/hoanganh8389/open-pos).
- **Sở hữu số liệu** — [Open-Kế toán](https://github.com/hoanganh8389/open-ketoan).
- **Sở hữu công nghệ** — [OpenSilk](https://github.com/hoanganh8389/open-silk).

Bắt đầu với 90% đã làm sẵn. Hướng tới giảm đến 90% token AI.

Công cụ của chiến dịch: [Clone Everything](https://github.com/hoanganh8389/clone-everything) · [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) · [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) · [HTML to Anything](https://github.com/hoanganh8389/html-to-anything) · [AgentLess](https://github.com/hoanganh8389/agentless-skill).

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

⭐ [Star OpenSilk trên GitHub](https://github.com/hoanganh8389/open-silk) · [Báo lỗi](https://github.com/hoanganh8389/open-cake/issues) — Được xây dựng công khai bởi nhóm OpenSilk.

<sub>Xây để sở hữu. Nhanh nhờ dùng lại. Tin nhờ bằng chứng.</sub>
<!-- opensilk:footer:end -->

<!-- opensilk:contact:start -->
**Contact · Liên hệ:** Johnny Chu (Chu Hoàng Anh)

📞 0931576886 · ✉️ [hoanganh.itm@gmail.com](mailto:hoanganh.itm@gmail.com) · [x.com/hlvchu](https://x.com/hlvchu) · [x.com/johnnychubiz](https://x.com/johnnychubiz) · [bizcity.vn](https://bizcity.vn)
<!-- opensilk:contact:end -->
