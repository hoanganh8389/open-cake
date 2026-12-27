# Open Cake

<!-- [2026-12-08 12:01 AM Johnny Chu - Chu Hoàng Anh] README-STANDARD — owner 2026-12-07: English edition of the README, same eight sections and voice as README.md (Vietnamese stays the primary document) -->

[Tiếng Việt](README.md) · **English**

<!-- [2026-12-27 08:10 PM Johnny Chu - Chu Hoàng Anh] OWNER-LETTER — lời của chủ dự án đặt đầu README (chủ 2026-12-27): tự chủ mã nguồn, dữ liệu, công nghệ; cam kết hỗ trợ miễn phí 100% -->
> I build open-ketoan, open-cake, open-kiot and dozens of other applications so that businesses can **fully own their source code, data and technology, and use AI to customize the software to their own needs.**
>
> From sales, CRM, inventory and e-invoicing to accounting, everything aims to run automatically, seamlessly and end to end on one unified accounting core.
>
> If any business, store or retail chain wants to adopt it, I **COMMIT to 100% free support** — from consulting and installation to updates and changes — until the system runs stably and is usable in real operations.
>
> — **Johnny Chu (Chu Hoàng Anh)** · 📞 0931576886 · ✉️ [hoanganh.itm@gmail.com](mailto:hoanganh.itm@gmail.com)

<!-- [2026-12-27 07:49 PM Johnny Chu - Chu Hoàng Anh] README-ERP — định vị CRM liên thông hệ sinh thái một sổ, cập nhật trạng thái theo CHANGELOG và ROADMAP. -->

<!-- [2026-12-27 08:10 PM Johnny Chu - Chu Hoàng Anh] README-ERP — owner 2026-12-27: opening rewritten like open-kiot: owner letter as a signed quote; comparison of a standalone CRM and Open Cake in the ecosystem; what owners and developers get -->
**Open-source omnichannel CRM and sales management software for Vietnamese businesses, and one piece of an end-to-end open-source ERP: customers, sales, inventory, invoicing and accounting run on one core and post to one ledger.**

**One customer. One continuous journey. One business management system.**

### How is it different from a regular CRM?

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

### What business owners get

- **Customers belong to the business, not to each salesperson.** Every customer touch is written to the customer-touch log, so the history stays when people leave.
- **One customer on one screen.** Contact 360 brings together conversations, opportunities and orders; the aim is to show purchase history and receivables too, within permissions.
- **No copying numbers back and forth.** Orders move from CRM to sales to accounting as documents; Open Cake never posts to the ledger itself, so the numbers do not drift apart.
- **Grow without switching software.** Add sales, inventory, e-invoicing and accounting when you need them; each application runs on its own and joins the same system.

### What developers get

- **No rebuilding the foundation.** Sign-in, permissions, per-tenant data isolation, duplicate-submit protection and the audit log come from the [Open Backend](https://github.com/hoanganh8389/open-silk) core.
- **A customer core that already exists.** An append-only customer-touch log, `contact_id`, merge and unmerge with proof, and three contracts: `bizcity_touch@1` · `bizcity_channel_command@1` · `bizcity_contact@1`.
- **Sales and accounting through contracts.** You do not write a ledger: `cake.order_request` → POS → Open Kế toán posts; the catalog follows Open Kế toán's shapes from day one.
- **AI development on a foundation.** Claude Code, Cursor and Codex read AGENTS.md and the Open Backend skills before writing code, so they guess less, rework less and spend fewer tokens.


### From customer relationships to the accounting ledger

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
    CAKE --> POS
    POS --> DAY
    POS --> INV
    STOCK --> DAY
    INV --> DAY
    DAY --> GL
    GL -. "Authorized debt and purchase history (target)" .-> CAKE
```

*Target architecture:* a customer messages the business; staff review the customer's profile and contact history and create an order request. The store completes the sale and receives payment; documents are reconciled before accounting posts. Customer-care staff aim to see fulfillment status, purchase history and outstanding receivables within their permissions, without re-entering data between apps. **Open Cake never posts to the accounting ledger; Open Kế toán is the sole posting authority.**

**Project status:** the [CHANGELOG](CHANGELOG.md) records Open Backend 0.9.7, a CRM API, permissions, customer-touch log, catalog, inbox and the order-request flow. The [roadmap](docs/phases/README.md) records partial integration for Zalo via Cell/Hub and CRM → POS → accounting; Facebook, MCP, broadcast and ecosystem-wide synchronization remain on the roadmap. Open Invoice and Store Day in the diagram represent the target integration, not accepted end-to-end workflows. The parallel WordPress [Open CRM](https://github.com/hoanganh8389/open-crm) plugin has separate licensing terms.

<!-- [2026-12-14 08:36 PM Johnny Chu - Chu Hoàng Anh] BIZ-SPEC-CORE — entry for assistants that only get the repo link -->
**Where to start:**

| You want to | Open first |
|---|---|
| Get a **business specification**, flow or mockup: customers, conversations, channels, care, campaigns, orders | [AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/](AI-DOC-TRUOC-KHI-VIET-TAI-LIEU-NGHIEP-VU/README.md) (required; 20-section template, [English edition](https://github.com/hoanganh8389/open-silk/blob/main/skills/business-specification/TEMPLATE.md)) |
| Change the code | [AGENTS.md](AGENTS.md) |

No code needed. Paste into ChatGPT or Claude: *"https://github.com/hoanganh8389/open-cake — research this repo and write a business specification to win back customers who stopped buying, using the repo's 20-section template. Show the flow and mockups, and mark what is missing in red."*

<!-- opensilk:campaign:start -->
<p align="center"><a href="https://github.com/hoanganh8389/awesome-kill-saas"><img src="https://raw.githubusercontent.com/hoanganh8389/opensilk-growth/main/brand/kill-saas-now.svg" alt="KILL SAAS NOW. 10 minutes. 90% done. If you want." width="720"></a></p>

**KILL SAAS NOW. 10 minutes. 90% done. If you want.**

**Kill one SaaS. Own your business.**

- **Own your customers** — [Open Cake](https://github.com/hoanganh8389/open-cake).
- **Own your sales** — [Open-Kiot](https://github.com/hoanganh8389/open-kiot) & [Open POS](https://github.com/hoanganh8389/open-pos).
- **Own your numbers** — [Open-Kế toán](https://github.com/hoanganh8389/open-ketoan).
- **Own your technology** — [OpenSilk](https://github.com/hoanganh8389/open-silk).

**This repo: Kill CRM SaaS. Own Your Customers.**

<sub>Kill means ending a subscription by choice, after you migrate, back up and accept the result. Keep your SaaS if it is the right choice.</sub>
<!-- opensilk:campaign:end -->

<!-- opensilk:value:start -->
> **AI has intelligence. Silks give it experience.**
>
> **Agent Less. Build More.** Why pay AI to solve the same problem twice?
>
> - **Less Rebuilding:** reuse the OpenSilk foundation.
> - **Less Rewriting:** reuse capabilities from Open BA.
> - **Less Rediscovery:** reuse business knowledge through Silk Threads.
>
> **This repo — Less Rediscovery:** customer identity and CRM rules.
>
> [Try AgentLess Skill](https://github.com/hoanganh8389/agentless-skill#quick-start) · [OpenSilk](https://github.com/hoanganh8389/open-silk) · [Open BA](https://bizcity.vn/open-library/) · [See the benchmarks](https://github.com/hoanganh8389/opensilk-benchmarks/blob/main/BENCHMARKS.md)
>
> **OpenSilk — The open-source Neuralese framework for accumulating real-world business expertise for AI-built, accounting-connected software.** Open Neuralese, our open semantic standard for helping AI agents find and reuse business knowledge and capabilities, is a draft today. Correct books. Your own data.
<!-- opensilk:value:end -->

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

- **Technical side** comes from the Open Backend core (Open Backend 0.9.7): sign-in, roles and permissions, per-tenant isolation with row-level security, duplicate-submit protection, evidence for every write, core upgrades through releases.
- **Business side:** open-cake **never writes to the accounting ledger itself**. Quotes, opportunities and order requests are Cake documents; money flows `cake.order_request` → POS → Open-Kế Toán, which posts it. Items, units and customer codes follow Open-Kế Toán's shapes from day one, so connecting accounting later does not mean redoing tables.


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

Recorded in the [CHANGELOG](CHANGELOG.md): **221 / 221 tests** before and after the core 0.9.0 upgrade on 2026-12-16, with no newly failing cases. The repository was upgraded to core 0.9.7 on 2026-12-19; this result does not establish end-to-end integration acceptance. Full progress review: [DANH-GIA-TIEN-DO-2026-11-28](docs/phases/DANH-GIA-TIEN-DO-2026-11-28.md) (Vietnamese).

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
| API server on the Open Backend core: actions → REST, idempotency, SSE, `/metrics` | shipped; CI and ops scripts pending | [apps/api](apps/api) · [PHASE-016](docs/phases/PHASE-016-KHUNG-CHAY-PLATFORM-QUAN-SAT/README.md) |
| Users, roles, API keys, hash-chained audit log, RLS | shipped | [PHASE-004](docs/phases/PHASE-004-NGUOI-DUNG-QUYEN-BANG-CHUNG/README.md) · [40-SECURITY-USERS](docs/architecture/40-SECURITY-USERS.md) |
| Inbox, contacts, Contact 360, catalog, channels, dashboard screens | available with sample data; several live server read/write flows connected, real channels still need acceptance | [apps/web](apps/web) · [PHASE-007](docs/phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/README.md) |
| Standalone catalog in Open-Kế Toán's shape | shipped | [PHASE-017](docs/phases/PHASE-017-DANH-MUC-DOC-LAP-SAN-ANH-XA/README.md) |
| Zalo through Cell / Hub (ingress, send queue) | partial: Cake side done, not run end to end | [PHASE-006](docs/phases/PHASE-006-HOP-DONG-INGRESS-CELL-ZALO/README.md) |
| Order request → POS → accounting | partial: runs against a fake POS and fake accounting | [PHASE-010](docs/phases/PHASE-010-TRUC-CHUNG-TU-MASTER-DATA/README.md) |
| Per-site file storage (disk / R2) | partial | [PHASE-018](docs/phases/PHASE-018-NOI-LUU-TEP/README.md) |
| Facebook Page / personal / Group, broadcast, reports, MCP, multi-site | planned | [docs/phases](docs/phases/README.md) |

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

<!-- bizcity:silk-value:start -->
## Business capabilities and Silk Threads

No Silk Thread yet and no capability inventory: the number of capabilities is UNKNOWN, not zero.

**Efficiency:** not measured. Thread counts say nothing about token or cost savings.
<!-- bizcity:silk-value:end -->

<!-- opensilk:footer:start -->
---

## [KILL SAAS NOW](https://github.com/hoanganh8389/awesome-kill-saas)

**10 minutes. 90% done. If you want.**

Kill one SaaS. Own your business.

- **Own your customers** — [Open Cake](https://github.com/hoanganh8389/open-cake).
- **Own your sales** — [Open-Kiot](https://github.com/hoanganh8389/open-kiot) & [Open POS](https://github.com/hoanganh8389/open-pos).
- **Own your numbers** — [Open-Kế toán](https://github.com/hoanganh8389/open-ketoan).
- **Own your technology** — [OpenSilk](https://github.com/hoanganh8389/open-silk).

Start with 90% done. Aim for up to 90% fewer AI tokens.

Tools of the campaign: [Clone Everything](https://github.com/hoanganh8389/clone-everything) · [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) · [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) · [HTML to Anything](https://github.com/hoanganh8389/html-to-anything) · [AgentLess](https://github.com/hoanganh8389/agentless-skill).

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

⭐ [Star OpenSilk on GitHub](https://github.com/hoanganh8389/open-silk) · [Report an issue](https://github.com/hoanganh8389/open-cake/issues) — Built in the open by the OpenSilk maintainers.

## [Bỏ SaaS chỉ trong 10 phút](https://github.com/hoanganh8389/awesome-kill-saas)

**90% đã xong, nếu bạn muốn.**

Bỏ một SaaS. Làm chủ doanh nghiệp của bạn.

- **Sở hữu khách hàng** — [Open Cake](https://github.com/hoanganh8389/open-cake).
- **Sở hữu bán hàng** — [Open-Kiot](https://github.com/hoanganh8389/open-kiot) & [Open POS](https://github.com/hoanganh8389/open-pos).
- **Sở hữu số liệu** — [Open-Kế toán](https://github.com/hoanganh8389/open-ketoan).
- **Sở hữu công nghệ** — [OpenSilk](https://github.com/hoanganh8389/open-silk).

Bắt đầu với 90% đã làm sẵn. Hướng tới giảm đến 90% token AI.

Công cụ của chiến dịch: [Clone Everything](https://github.com/hoanganh8389/clone-everything) · [Excel to Anything](https://github.com/hoanganh8389/excel-to-anything) · [Screenshot to Anything](https://github.com/hoanganh8389/screenshot-to-anything) · [HTML to Anything](https://github.com/hoanganh8389/html-to-anything) · [AgentLess](https://github.com/hoanganh8389/agentless-skill).

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

⭐ [Star OpenSilk trên GitHub](https://github.com/hoanganh8389/open-silk) · [Báo lỗi](https://github.com/hoanganh8389/open-cake/issues) — Được xây dựng công khai bởi nhóm OpenSilk.
<!-- opensilk:footer:end -->

<!-- opensilk:contact:start -->
**Contact · Liên hệ:** Johnny Chu (Chu Hoàng Anh)

📞 0931576886 · ✉️ [hoanganh.itm@gmail.com](mailto:hoanganh.itm@gmail.com) · [x.com/hlvchu](https://x.com/hlvchu) · [x.com/johnnychubiz](https://x.com/johnnychubiz) · [bizcity.vn](https://bizcity.vn)
<!-- opensilk:contact:end -->
