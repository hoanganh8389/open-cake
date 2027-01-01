# Open Cake — details

<!-- [2026-12-31 11:56 PM Johnny Chu - Chu Hoàng Anh] README-OWNER-FIRST — phần chi tiết chuyển từ README sang đây, giữ nguyên chữ -->

Main page: [README](../README.en.md).

## How is it different from a regular CRM?

Many businesses keep their customers scattered: messages in Zalo, comments on Facebook, phone numbers in each salesperson's notebook, orders in the POS, receivables in the accounting software. When a salesperson leaves, the customers leave too, and finding out what one customer bought and still owes means asking three people.

Open Cake does not stand alone. It is designed to run with [Open-Kiot](https://github.com/hoanganh8389/open-kiot), [Open Kế toán](https://github.com/hoanganh8389/open-ketoan) and the other open-source applications as **one unified ERP**, with **one authoritative accounting ledger per legal entity**: from a customer's first message to revenue and receivables is one flow, which makes it accounting-connected business software.

| | Standalone CRM | Open Cake in the Open ecosystem |
|---|---|---|
| Customer data and source code | Held by the vendor | On your own server, and you keep the source code |
| One customer, many channels | One profile per channel, merged by hand | One customer identity (`contact_id`) gathering Zalo, Facebook and order history; never merged just because names match |
| From conversation to order and money | Copy the order into the POS, the accountant re-enters it | The order request goes to the POS and Open Kế toán posts it, with no re-entry |
| Users and permissions | Set up again in every tool | Aim: set up once at the authoritative source and use across applications |
| Changing it to fit how you care for customers | Depends on the vendor's roadmap | Change it yourself, or have AI change it on an existing foundation |
| Cost | Monthly subscription per user | Open source, GPL-2.0-or-later; you pay for your own servers and operations |

## What business owners get

- **Customers belong to the business, not to each salesperson.** Every customer touch is written to the customer-touch log, so the history stays when people leave.
- **One customer on one screen.** Contact 360 brings together conversations, opportunities and orders; the aim is to show purchase history and receivables too, within permissions.
- **No copying numbers back and forth.** Orders move from CRM to sales to accounting as documents; Open Cake never posts to the ledger itself, so the numbers do not drift apart.
- **Grow without switching software.** Add sales, inventory, e-invoicing and accounting when you need them; each application runs on its own and joins the same system.

## What developers get

- **No rebuilding the foundation.** Sign-in, permissions, per-tenant data isolation, duplicate-submit protection and the audit log come from the [Open Backend](https://github.com/hoanganh8389/open-silk) core.
- **A customer core that already exists.** An append-only customer-touch log, `contact_id`, merge and unmerge with proof, and three contracts: `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1`.
- **The ledger stays in Open Kế toán.** You do not write a ledger: Open CRM keeps customers and order requests, and the catalog follows Open Kế toán's shapes from day one. Submitting orders straight to Open Kế toán is being built and is not usable yet. <!-- [2027-01-01 02:48 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-404 -->
- **AI development on a foundation.** Claude Code, Cursor and Codex read AGENTS.md and the Open Backend skills before writing code, so they guess less, rework less and spend fewer tokens.


## From customer relationships to the accounting ledger

```mermaid
flowchart TD
    CH["Zalo · Facebook · Websites · Phone"]
    CAKE["Open Cake · CRM · Contact 360"]
    POS["Open-Kiot / Open POS · Sales · Payments"]
    STOCK["Inventory · Purchasing · Documents"]
    INV["Open Invoice · Invoicing (target)"]
    DAY["Store Day · Day-end reconciliation (target)"]
    GL["Open Kế toán · One ledger per legal entity"]
    CH --> CAKE
    CAKE -. "Sales orders submitted directly (in progress)" .-> DAY
    POS --> DAY
    POS --> INV
    STOCK --> DAY
    INV --> DAY
    DAY --> GL
    GL -. "Authorized debt and purchase history (target)" .-> CAKE
```

*Target architecture:* a customer messages the business; staff review the customer's profile and contact history and create an order; documents are submitted to Open Kế toán and reconciled per day before accounting posts. Customer-care staff aim to see fulfillment status, purchase history and outstanding receivables within their permissions, without re-entering data between apps. **Open Cake never posts to the accounting ledger; Open Kế toán is the sole posting authority.**

**Project status:** the [CHANGELOG](../CHANGELOG.md) records Open Backend 0.9.18 <!-- [2027-01-01 11:16 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105 -->, a CRM API, permissions, customer-touch log, catalog, inbox and the order-request flow. The [roadmap](phases/README.md) records partial integration for Zalo via Cell/Hub and an order path to accounting that does not exist yet (the Open POS path was removed on 2027-01-01); Facebook, MCP, broadcast and ecosystem-wide synchronization remain on the roadmap. Open Invoice and Store Day in the diagram represent the target integration, not accepted end-to-end workflows. The parallel WordPress [Open CRM](https://github.com/hoanganh8389/open-crm) plugin has separate licensing terms.

**Where to start:**

| You want to | Open first |
|---|---|
| Get a **business specification**, flow or mockup: customers, conversations, channels, care, campaigns, orders | [AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/](../AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) (required; 20-section template, [English edition](https://github.com/hoanganh8389/open-silk/blob/main/skills/business-specification/TEMPLATE.md)) |
| Change the code | [AGENTS.md](../AGENTS.md) |

No code needed. Paste into ChatGPT or Claude: *"https://github.com/hoanganh8389/open-cake — research this repo and write a business specification to win back customers who stopped buying, using the repo's 20-section template. Show the flow and mockups, and mark what is missing in red."*

## The pain, and why Dual Trust

AI can build a CRM very fast. The hard part is identifying the same customer across channels, enforcing permissions and connecting orders to reliable revenue and receivable figures.

| Technical Trust · Open Backend Core | Business Trust · Business Specs + Open-Kế Toán |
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

- **Technical side** comes from the Open Backend core (Open Backend 0.9.18): sign-in, roles and permissions, per-tenant isolation with row-level security, duplicate-submit protection, evidence for every write, core upgrades through releases.
- **Business side:** open-cake **never writes to the accounting ledger itself**. Quotes, opportunities and order requests are Cake documents; sales orders will later be submitted to Open-Kế Toán, which posts them (in progress). Items, units and customer codes follow Open-Kế Toán's shapes from day one, so connecting accounting later does not mean redoing tables.

## How much time you save

Time to a first working version of the main workflow (real persistence, acceptance tests passing):

| Software | From scratch (estimate) | Open Backend, no skill (target) | Open Backend + skill (target) |
| --- | --- | --- | --- |
| Business accounting | 4–8 weeks | 1–2 weeks | 1–3 days |
| Inventory management | 2–4 weeks | 3–5 days | 4–8 hours |
| Pawn shop | 3–5 weeks | about 1 week | 1–2 days |
| Fashion and clothing store | 3–6 weeks | about 1 week | 1–2 days |
| CRM and customer care | 2–4 weeks | 3–5 days | 4–8 hours |
| One Excel file into an app | 1–2 weeks | 1–2 days | 1–2 hours |
| One business document into a simple app | 1–2 weeks | about 1 day | 10 minutes |

Not included: staff training, initial data entry, bank/tax/shipping integrations, accountant review, server deployment, safety controls before real operations.

Targets for the first working version of the main workflow, Open Backend's "90%" included. Method and runs: [opensilk-benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks).

Recorded in the [CHANGELOG](../CHANGELOG.md): **221 / 221 tests** before and after the core 0.9.0 upgrade on 2026-12-16, with no newly failing cases. The repository was upgraded to core 0.9.7 on 2026-12-19; this result does not establish end-to-end integration acceptance. Full progress review: [DANH-GIA-TIEN-DO-2026-11-28](phases/DANH-GIA-TIEN-DO-2026-11-28.md) (Vietnamese).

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
| One zod contract set, capability catalog, three Cake contracts | shipped | [packages/contracts](../packages/contracts) · [docs/contracts](contracts/README.md) |
| Append-only touch log, `contact_id`, merge / unmerge with proof | shipped; outbox pending (S005-6) | [packages/care-kernel](../packages/care-kernel) · [PHASE-005](phases/PHASE-005-CARE-KERNEL-SO-CHAM-KHACH/README.md) |
| API server on the Open Backend core: actions → REST, idempotency, SSE, `/metrics` | shipped; CI and ops scripts pending | [apps/api](../apps/api) · [PHASE-016](phases/PHASE-016-KHUNG-CHAY-PLATFORM-QUAN-SAT/README.md) |
| Users, roles, API keys, hash-chained audit log, RLS | shipped | [PHASE-004](phases/PHASE-004-NGUOI-DUNG-QUYEN-BANG-CHUNG/README.md) · [40-SECURITY-USERS](architecture/40-SECURITY-USERS.md) |
| Inbox, contacts, Contact 360, catalog, channels, dashboard screens | available with sample data; several live server read/write flows connected, real channels still need acceptance | [apps/web](../apps/web) · [PHASE-007](phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/README.md) |
| Standalone catalog in Open-Kế Toán's shape | shipped | [PHASE-017](phases/PHASE-017-DANH-MUC-DOC-LAP-SAN-ANH-XA/README.md) |
| Zalo through Cell / Hub (ingress, send queue) | partial: Cake side done, not run end to end | [PHASE-006](phases/PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) |
| Order request → POS → accounting | partial: runs against a fake POS and fake accounting | [PHASE-010](phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |
| Per-site file storage (disk / R2) | partial | [PHASE-018](phases/PHASE-018-NOI-LUU-TEP/README.md) |
| Facebook Page / personal / Group, broadcast, reports, MCP, multi-site | planned | [docs/phases](phases/README.md) |

## Skills and how to use them

If you want to build a CRM with AI agents (Claude Code, Cursor, Codex, Gemini CLI) without rebuilding the customer core, use these:

| Skill | Use it when | Command / sample prompt |
| --- | --- | --- |
| [opensilk-crm-kit](https://github.com/hoanganh8389/opensilk-crm-kit) | you build your own CRM and want the agent to reuse contacts, identity merging, inbox and permissions | `node tools/opensilk.mjs install-skill --project ../my-crm`, then ask: "Plan how to reuse Open Backend's CRM parts for my customer-care workflow" |
| [opensilk-skills](https://github.com/hoanganh8389/opensilk-skills) | you want the agent to know what Open Backend has before it writes code | `npx skills add hoanganh8389/opensilk-skills --skill opensilk-start` |
| [Clone Everything](https://github.com/hoanganh8389/clone-everything) | you have one page describing your business and want a working app | `npx skills add hoanganh8389/clone-everything`, then: "Build the app from the business document docs/customer-care.md" |
| [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) | your customer and order lists live in Excel | `npx -y github:hoanganh8389/excel-to-anything extract customers.xlsx --out .excel-to-anything` |
| [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) | you have screenshots of the CRM you use today and want to rebuild it | `npx skills add hoanganh8389/screenshot-to-anything`, then: "Rebuild this inbox screen on Open Backend from the screenshot" |

## Related repositories

| Application / foundation | Role |
| --- | --- |
| **[Open Cake](https://github.com/hoanganh8389/open-cake)** / [Open CRM](https://github.com/hoanganh8389/open-crm) | Customers, conversations, care, opportunities and order requests |
| [Open-Kiot](https://github.com/hoanganh8389/open-kiot) / [Open POS](https://github.com/hoanganh8389/open-pos) | Sales, payments and store operations |
| [Open Kế toán](https://github.com/hoanganh8389/open-ketoan) | Accounting foundation, receivables, cost of goods, documents, ledger and reports |
| Open Invoice (target) | Connected electronic invoice issuance, adjustments and tracking |
| [Open Backend](https://github.com/hoanganh8389/open-silk) | Shared technical core: permissions, workspaces, documents, synchronization and Trust |
| [Open BA](https://github.com/hoanganh8389/open-ba) | Business knowledge and experience for AI to reuse |
| [Open Setup](https://github.com/hoanganh8389/bizcity-open-setup) | System setup, provisioning and operation |
| [Open Backend CRM Kit](https://github.com/hoanganh8389/opensilk-crm-kit) · [Benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks) | CRM reuse skills and efficiency evidence |
| [Open Backend Growth](https://github.com/hoanganh8389/opensilk-growth) | README standard and ecosystem messaging |

**Own more than a CRM. Own your customers, data, revenue and all of your business software.**

To try the software or contribute business knowledge, [open an issue](https://github.com/hoanganh8389/open-cake/issues).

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
cp .env.example .env            # set JWT_SECRET and CAKE_SECRET_KEY (both required: openssl rand -hex 32). The Zalo / Facebook connector starts with the stack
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
| [docs/00-CANON.md](00-CANON.md) | the four unbreakable sentences, `R-CAKE-*` rules, rules inherited from open-ketoan |
| [docs/architecture/](architecture/10-ARCHITECTURE.md) | overview, data axes, observability, users and security, Docker deployment, UI, REST, React, lessons from open-ketoan |
| [docs/contracts/](contracts/README.md) | `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1` |
| [docs/phases/](phases/README.md) | roadmap PHASE-001…019, Facebook golden cases G1–G8 |
| [docs/ui/](ui/mockup-shots/) | 11 owner-approved UI shots + React prototype code |
| [docs/adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md](adr/ADR-0001-cung-khung-open-ketoan-truc-contact.md) | why the open-ketoan stack, why the axis is the contact |
| [AGENTS.md](../AGENTS.md) | working rules for people and agents |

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

Code: GPL-2.0-or-later ([LICENSE](../LICENSE)). BizCity trademark: [TRADEMARK.md](../TRADEMARK.md).
