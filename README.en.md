# Open Cake

<!-- [2026-12-31 11:56 PM Johnny Chu - Chu Hoàng Anh] README-OWNER-FIRST — rewritten for business owners, same shape as open-kiot; details moved to docs/DETAILS.en.md -->

[Tiếng Việt](README.md) · **English**

_An ecosystem that empowers as many Vietnamese businesses as possible to become capable of owning and controlling their technology._

<!-- [2026-12-27 08:10 PM Johnny Chu - Chu Hoàng Anh] OWNER-LETTER — lời của chủ dự án đặt đầu README (chủ 2026-12-27): tự chủ mã nguồn, dữ liệu, công nghệ; cam kết hỗ trợ miễn phí 100% -->
> I build open-ketoan, open-cake, open-kiot and dozens of other applications so that businesses can **fully own their source code, data and technology, and use AI to customize the software to their own needs.**
>
> From sales, CRM, inventory and e-invoicing to accounting, everything aims to run automatically, seamlessly and end to end on one unified accounting core.
>
> If any business, store or retail chain wants to adopt it, I **COMMIT to 100% free support** — from consulting and installation to updates and changes — until the system runs stably and is usable in real operations.
>
> — **Johnny Chu (Chu Hoàng Anh)** · 📞 0931576886 · ✉️ [hoanganh.itm@gmail.com](mailto:hoanganh.itm@gmail.com)

**Open-source omnichannel CRM and sales management software for Vietnamese businesses, and one piece of an end-to-end open-source ERP: customers, sales, inventory, invoicing and accounting run on one core and post to one ledger.**

**One customer. One continuous journey. One business management system.**

**[Try it](#get-started)** · **[Ways to use it](#ways-to-use-it)**

> **In development (31 Dec 2026).** Try it with sample data. Contact us for support before using it in a real business.

## How is it different from a regular CRM?

Many businesses keep their customers scattered: messages in Zalo, comments on Facebook, phone numbers in each salesperson's notebook, orders in the POS, receivables in the accounting software. When a salesperson leaves, the customers leave too, and finding out what one customer bought and still owes means asking three people.

With Open Cake, the source code (GPL-2.0-or-later) and customer data live on your own server, and you change it yourself or with AI. One customer is one identity (`contact_id`), never merged just because names match. **Open Cake never posts to the ledger itself; Open Kế Toán is the only place that does.**

## Ways to use it

| Way | What you get | Status | Guide (Vietnamese) |
|---|---|---|---|
| **Cake on its own (CRM)** | Inbox, contacts, Contact 360, catalog, customer-touch log | UI runs on sample data; some flows are wired to the server, real channels still need acceptance | [Get started](#get-started) |
| **Cake + Zalo / Facebook** | Receive and answer customers, connected directly from your own server (no relay service) | **Partial**: QR login works after install; real messages not yet accepted; text only for now | [Channel setup](docs/architecture/25-KET-NOI-KENH.md) |
| **Cake + Open-Kiot / POS + Open Kế Toán** | Order requests go to sales, accounting posts them | **Partial**: runs against mock POS / accounting | [PHASE-010](docs/phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |

You do not have to install the whole system. The WordPress plugin [Open CRM](https://github.com/hoanganh8389/open-crm) is a parallel product with its own licence terms.

## Get started

Needs Node.js 22.12+ (with `corepack`). No database: the UI ships with sample data.

```bash
git clone https://github.com/hoanganh8389/open-cake.git && cd open-cake
corepack enable pnpm
pnpm install
pnpm run web:dev     # open http://localhost:5173/#/inbox
```

Full API + PostgreSQL with Docker: [guide](docs/DETAILS.en.md#technical-details).

## Features and progress

- **Available:** append-only customer-touch log, `contact_id`, merge and unmerge with proof; users, roles, API keys, audit log; catalog in Open Kế Toán shapes.
- **Partial:** API server, UI wired to it, Zalo, order flow to POS and accounting.
- **Planned:** Facebook, bulk sending, reports, MCP, multi-site, e-invoicing and day close.

Details: [CHANGELOG](CHANGELOG.md) · [Roadmap](docs/phases/README.md) · [Pillars](docs/DETAILS.en.md#pillars-already-in-place)

## Learn more and take part

- [Details](docs/DETAILS.en.md): what owners and developers get, ecosystem diagram, architecture, skills, related repositories.
- [AGENTS.md](AGENTS.md) · [Business specification guide](AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) · [Silk Threads](docs/silk/README.md)
- [Open Kế Toán](https://github.com/hoanganh8389/open-ketoan) · [Open-Kiot](https://github.com/hoanganh8389/open-kiot) · [Open Backend](https://github.com/hoanganh8389/open-backend) · [Issues](https://github.com/hoanganh8389/open-cake/issues)
- [GPL-2.0-or-later](LICENSE): no licence fee; servers, operations, AI and partners cost what you choose. [TRADEMARK.md](TRADEMARK.md)
