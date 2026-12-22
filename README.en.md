# open-cake

<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — owner 2026-12-07: English edition of the README, same eight sections and voice as README.md (Vietnamese stays the primary document) -->

[Tiếng Việt](README.md) · **English**

<!-- [2026-12-14 08:36 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — entry for assistants that only get the repo link -->
**Where to start:**

| You want to | Open first |
|---|---|
| Get a **business specification**, flow or mockup: customers, conversations, channels, care, campaigns, orders | [AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/](AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) (required; 20-section template, [English edition](https://github.com/hoanganh8389/open-silk/blob/main/skills/business-specification/TEMPLATE.md)) |
| Change the code | [AGENTS.md](AGENTS.md) |

No code needed. Paste into ChatGPT or Claude: *"https://github.com/hoanganh8389/open-cake — research this repo and write a business specification to win back customers who stopped buying, using the repo's 20-section template. Show the flow and mockups, and mark what is missing in red."*

**An open-source web CRM on Open Silk: one customer is one `contact_id`, whatever channel they come from.**

With AI, you can stand up a customer-care CRM very fast. The trouble comes later: the same person messages you on Zalo, comments on Facebook, calls, then places an order, and your app ends up with several profiles for them; messages get duplicated and nobody is sure who may read which conversation. open-cake ships that customer core already built. You keep the code and the data, and you write only your screens, your industry workflow and your own modules; your AI does not burn tokens rebuilding contacts, inboxes and permissions; and it packages with Docker.

> **Open Cake** is the **web** edition of Open CRM in the Bizcity ecosystem: one codebase, one PostgreSQL database per site, sites provisioned by `bizcity-open-setup`, on the same stack as [open-ketoan](https://github.com/hoanganh8389/open-ketoan). Its heart is an **append-only customer-touch log** with **`contact_id` as the only axis**: messages, comments, tags, tasks, orders and documents from **every channel** (personal Zalo, Zalo OA, personal Facebook, Facebook Page, Facebook Group, comments, web, phone) all land on one person.
>
> **Direction:** *a stable customer core, channels live in the Cell, clear contracts, data controlled by the user.*

<!-- [2026-12-08 12:23 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — bỏ ghi chú nội bộ khỏi README (chủ 2026-12-08) -->
**What runs today:** a real server for sign-in, permissions, the touch log, catalog, inbox and orders on PostgreSQL. Zalo and Facebook channels are next on the roadmap. Need a CRM in production right now? The WordPress plugin [`open-crm`](https://github.com/hoanganh8389/open-crm) is the Open CRM edition customers use today.

## The pain, and why Dual Trust

AI can build a sales app very fast. But an app that runs is not necessarily correct about stock, debt, cost of goods and profit.

| Technical Trust · OpenSilk Core | Business Trust · Business Specs + Open-Kế Toán |
| --- | --- |
| Security | Business standards |
| Data integrity | Correct stock figures |
| Permissions | Correct revenue and expenses |
| Transaction safety | Document traceability |
| Upgradability | Ledger reconciliation |
| System recovery | Accounting controls |
| SelfCheck & SelfFix | Basis for tax reports |

<sub>Every check runs in the open: see each one on the [Trust Scoreboard](https://github.com/hoanganh8389/open-silk/blob/main/docs/trust/TRUST-SCOREBOARD.md).</sub>

In a CRM the usual pain is scattered customer data, and money recorded somewhere that is not a ledger. open-cake splits the work like this:

- **Technical side** comes from the Open Silk core (`@bizcity/platform` 0.8.1): sign-in, roles and permissions, per-tenant isolation with row-level security, duplicate-submit protection, evidence for every write, core upgrades through releases.
- **Business side:** open-cake **never writes to the accounting ledger itself**. Quotes, opportunities and order requests are Cake documents; money flows `cake.order_request` → POS → Open-Kế Toán, which posts it. Items, units and customer codes follow Open-Kế Toán's shapes from day one, so connecting accounting later does not mean redoing tables.


## How much time you save

Time to a first working version of the main workflow (real persistence, acceptance tests passing):

| Software | From scratch (estimate) | OpenSilk, no skill (target) | OpenSilk + skill (target) |
| --- | --- | --- | --- |
| Business accounting | 4–8 weeks | 1–2 weeks | 1–3 days |
| Inventory management | 2–4 weeks | 3–5 days | 4–8 hours |
| Pawn shop | 3–5 weeks | about 1 week | 1–2 days |
| Fashion and clothing store | 3–6 weeks | about 1 week | 1–2 days |
| CRM and customer care | 2–4 weeks | 3–5 days | 4–8 hours |
| One Excel file into an app | 1–2 weeks | 1–2 days | 1–2 hours |
| One business document into a simple app | 1–2 weeks | about 1 day | 10 minutes |

Not included: staff training, initial data entry, bank/tax/shipping integrations, accountant review, server deployment, safety controls before real operations.

Targets for the first working version of the main workflow, Open Silk's "90%" included. Method and runs: [opensilk-benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks).

Measured in this repo (source: [CHANGELOG](CHANGELOG.md), 2026-12-07): **209 / 209 tests** pass on real PostgreSQL. Full progress review: [DANH-GIA-TIEN-DO-2026-11-28](docs/phases/DANH-GIA-TIEN-DO-2026-11-28.md) (Vietnamese).

## Quick start

You need Node.js 22.12+ (with `corepack`). No database needed: the UI ships with sample data.

```bash
corepack enable pnpm
pnpm install
pnpm run web:dev     # open http://localhost:5173/#/inbox
```

Add `?mock=empty|error|denied|slow` to see the four screen states. To run the API and PostgreSQL with Docker, see [Full run](#full-run-api--postgresql) below.

## Pillars already in place
<!-- [2026-12-08 05:53 PM Johnny Chu - Chu Hoàng Anh] README-STANDARD — chủ 2026-12-08: câu trạng thái viết thành lợi ích -->

| Pillar | Status | Where |
| --- | --- | --- |
| One zod contract set, capability catalog, three Cake contracts | shipped | [packages/contracts](packages/contracts) · [docs/contracts](docs/contracts/README.md) |
| Append-only touch log, `contact_id`, merge / unmerge with proof | shipped; outbox pending (S005-6) | [packages/care-kernel](packages/care-kernel) · [PHASE-005](docs/phases/PHASE-005-CARE-KERNEL-SO-CHAM-KHACH/README.md) |
| API server on the Open Silk core: actions → REST, idempotency, SSE, `/metrics` | shipped; CI and ops scripts pending | [apps/api](apps/api) · [PHASE-016](docs/phases/PHASE-016-KHUNG-CHAY-PLATFORM-QUAN-SAT/README.md) |
| Users, roles, API keys, hash-chained audit log, RLS | shipped | [PHASE-004](docs/phases/PHASE-004-NGUOI-DUNG-QUYEN-BANG-CHUNG/README.md) · [40-SECURITY-USERS](docs/architecture/40-SECURITY-USERS.md) |
| Inbox, contacts, Contact 360, catalog, channels, dashboard screens | shipped, runs with sample data out of the box; wiring to the real server in progress | [apps/web](apps/web) · [PHASE-007](docs/phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/README.md) |
| Standalone catalog in Open-Kế Toán's shape | shipped | [PHASE-017](docs/phases/PHASE-017-DANH-MUC-DOC-LAP-SAN-ANH-XA/README.md) |
| Zalo through Cell / Hub (ingress, send queue) | partial: Cake side done, not run end to end | [PHASE-006](docs/phases/PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) |
| Order request → POS → accounting | partial: runs against a fake POS and fake accounting | [PHASE-010](docs/phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |
| Per-site file storage (disk / R2) | partial | [PHASE-018](docs/phases/PHASE-018-NOI-LUU-TEP/README.md) |
| Facebook Page / personal / Group, broadcast, reports, MCP, multi-site | planned | [docs/phases](docs/phases/README.md) |

## Skills and how to use them

If you want to build a CRM with AI agents (Claude Code, Cursor, Codex, Gemini CLI) without rebuilding the customer core, use these:

| Skill | Use it when | Command / sample prompt |
| --- | --- | --- |
| [opensilk-crm-kit](https://github.com/hoanganh8389/opensilk-crm-kit) | you build your own CRM and want the agent to reuse contacts, identity merging, inbox and permissions | `node tools/opensilk.mjs install-skill --project ../my-crm`, then ask: "Plan how to reuse OpenSilk's CRM parts for my customer-care workflow" |
| [opensilk-skills](https://github.com/hoanganh8389/opensilk-skills) | you want the agent to know what Open Silk has before it writes code | `npx skills add hoanganh8389/opensilk-skills --skill opensilk-start` |
| [Clone Everything](https://github.com/hoanganh8389/clone-everything) | you have one page describing your business and want a working app | `npx skills add hoanganh8389/clone-everything`, then: "Build the app from the business document docs/customer-care.md" |
| [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) | your customer and order lists live in Excel | `npx -y github:hoanganh8389/excel-to-anything extract customers.xlsx --out .excel-to-anything` |
| [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) | you have screenshots of the CRM you use today and want to rebuild it | `npx skills add hoanganh8389/screenshot-to-anything`, then: "Rebuild this inbox screen on OpenSilk from the screenshot" |

## Related repositories

| Repository | Role |
| --- | --- |
| [open-silk](https://github.com/hoanganh8389/open-silk) | the `@bizcity/*` technical core open-cake runs on |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | the accounting ledger, the only place money is posted |
| [open-kiot](https://github.com/hoanganh8389/open-kiot) | retail POS, receives order requests from Cake |
| [opensilk-crm-kit](https://github.com/hoanganh8389/opensilk-crm-kit) | skill kit so agents reuse the CRM parts |
| [opensilk-benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks) | evidence for time and token measurements |
| [opensilk-growth](https://github.com/hoanganh8389/opensilk-growth) | README standard, messaging, keywords |

---

## Technical details

### Full run (API + PostgreSQL)

```bash
corepack enable pnpm   # once per machine (pnpm 9, per packageManager)
pnpm install
pnpm test              # contracts + mock suite; add TEST_DATABASE_URL=postgres://…/cake_test (the database name MUST contain "test", R-STD-SEC-5) to run the API integration tests on Postgres
pnpm run typecheck
pnpm core:link ../open-silk   # dev machine: run open-cake on a sibling open-silk checkout (bizcity dev link-core); undo: pnpm core:unlink
pnpm run web:dev       # http://localhost:5173/#/inbox
```

Screens: `#/inbox` · `#/contacts` · `#/contacts/01JDAC00000000000000000001` (Contact 360, Facebook golden case) · `#/catalog` · `#/channels` · `#/dashboard` · `#/settings`.

**With Docker** (web + api + Postgres):

```bash
cp .env.example .env            # set JWT_SECRET (required: the core refuses the default key)
docker compose up -d --build    # db · db-migrate (core @bizcity/platform + open-cake, seeds MOCK data) · api · web
# http://127.0.0.1:8110/?api=mix#/catalog   catalog on the real server, other screens mock
# http://127.0.0.1:8110/#/inbox             all mock
# http://127.0.0.1:8120/api/v1/system/health/ready   API directly
```

`?api=`: none = mock · `mix` = capabilities that have a server go to the API, the rest stay mock · `http` = every screen goes to the API (screens without a server answer `CAKE_NOT_ON_SERVER`). The `open-cake-web` image reruns tests and typecheck at build time.

### Read in this order (documents are in Vietnamese)

| Document | One line |
|---|---|
| [Shared canon in bizcity-platform](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/canon/README.md) | principles shared by every Bizcity repo: four data axes, `bizcity_*@N` contracts, shared REST / React / observability standards |
| [docs/00-CANON.md](docs/00-CANON.md) | the four unbreakable sentences, `R-CAKE-*` rules, rules inherited from open-ketoan |
| [docs/architecture/](docs/architecture/10-ARCHITECTURE.md) | overview, data axes, observability, users and security, Docker deployment, UI, REST, React, lessons from open-ketoan |
| [docs/contracts/](docs/contracts/README.md) | `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1` |
| [docs/phases/](docs/phases/README.md) | roadmap PHASE-001…019, Facebook golden cases G1–G8 |
| [docs/ui/](docs/ui/mockup-shots/) | 11 owner-approved UI shots + React prototype code |
| [docs/adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md](docs/adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md) | why the open-ketoan stack, why the axis is the contact |
| [AGENTS.md](AGENTS.md) | working rules for people and agents |

### Why "Cake"

Every customer is **a layered cake**: a Zalo layer, a Facebook layer, a comments layer, an orders layer, a debts layer. Many layers, but **one cake, one `contact_id`**. You do not build the conversation core or the identity core yourself; you build screens, industry workflows and modules. The kernel makes sure every customer touch is logged, traceable, and readable by AI (the Cell) through MCP.

### Three sibling projects, one principle

| Project | Log | Heart | Axis |
|---|---|---|---|
| Open Kế Toán | general ledger | debit = credit entries | `partner_id`, `item_id` |
| Open Kiot / POS | retail log | three-legged transaction | `txn_id` |
| **Open Cake** | **customer-touch log** | **every touch is one row** | **`contact_id`** |

The Zalo Brain Cell is the orchestrating brain (AI, scenarios, skills, channel sessions); it owns **no** data.

### License

Code: GPL-2.0-or-later ([LICENSE](LICENSE)). BizCity trademark: [TRADEMARK.md](TRADEMARK.md).

---

## [Clone Everything](https://github.com/hoanganh8389/clone-everything)

<!-- [2026-12-22 02:28 PM Johnny Chu - Chu Hoàng Anh] KSN — chủ 2026-12-22: "10 phút" / "90% đã xong" là tuyên bố, bỏ (target) / (mục tiêu) -->
**Start with 90% done.**

One Business Document. One App. 10 Minutes.

- 90% of the foundation ready (target).
- Focus on your unique business logic.
- Build with trust.
- Connect applications by design.
- Own your code. Own your data.

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

⭐ [Star OpenSilk on GitHub](https://github.com/hoanganh8389/open-silk) · [Report an issue](https://github.com/hoanganh8389/open-cake/issues) — Built in the open by the OpenSilk maintainers.

<sub>The 90% figure is a design target, not a measured result.</sub>

**Contact · Liên hệ:** Johnny Chu (Chu Hoàng Anh)

📞 0931576886 · ✉️ [hoanganh.itm@gmail.com](mailto:hoanganh.itm@gmail.com) · [x.com/hlvchu](https://x.com/hlvchu) · [x.com/johnnychubiz](https://x.com/johnnychubiz) · [bizcity.vn](https://bizcity.vn)

<!-- bizcity:silk-value:start -->
## Business capabilities and Silk Threads

No Silk Thread yet and no capability inventory: the number of capabilities is UNKNOWN, not zero.

**Efficiency:** not measured. Thread counts say nothing about token or cost savings.
<!-- bizcity:silk-value:end -->
