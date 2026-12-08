# Margin — Execution Plan

## Milestone 1 — Foundation ✅
- Verify eve docs and scaffold with `eve init`.
- Next.js App Router + TypeScript strict + Tailwind.
- PostgreSQL (Neon) + Drizzle migrations.
- Normalized commerce domain and demo tenant architecture.

## Milestone 2 — Commerce + financial engine ✅
- Persistent reference ERP adapter.
- Shopify Admin GraphQL adapter (read/write, pagination, throttling,
  verification) — awaiting merchant credentials.
- CSV/Excel import with mapping, preview and duplicate detection.
- Deterministic decimal financial engine and 25+ unit tests.
- Signature scenario seed: 120 products, 40 days of orders, invoices,
  anomalies, and the $25 product that makes $1.

## Milestone 3 — Eve autonomous workflow ✅
- Profit Supervisor root agent with cost-intelligence, margin-guardian and
  pricing-strategist subagents.
- Typed tools for investigation, deterministic finance, findings, proposals,
  execution, verification and scheduling.
- Native eve durable approval (`always()`) and session resume.
- Daily profitability schedule.

## Milestone 4 — Product experience ✅
- Landing, overview, profitability explorer, product detail with simulator,
  inbox, findings, agent activity, approval center, connections, settings.
- Isolated public demo sessions with reset.

## Milestone 5 — Additional integrations
- Odoo adapter (read-only) with contract tests — implemented, awaiting
  credentials.
- CSV/Excel live.
- WooCommerce / Sarah / others documented as planned extension points.

## Milestone 6 — Hardening + deployment
- Unit, adapter, eval and Playwright E2E suites.
- Security review and env documentation.
- Vercel production deployment and live verification.

## Milestone 7 — Video + submission
- Playwright recording of the real deployment.
- Remotion composition, captions, thumbnail, MP4.
- README, SUBMISSION.md, X launch post and YouTube metadata.