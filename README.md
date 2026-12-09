# margin

**The autonomous profit engineer for modern commerce.**

Know what every product really costs. Protect every dollar of profit.

Margin connects commerce platforms, reconciles real product costs, detects
profit leaks, proposes corrective actions, waits for human authorization,
executes approved changes, verifies them against the external system, and
schedules a follow-up review.

It is not an ERP replacement, a financial dashboard, or a chatbot. It is an
autonomous agent with a real job.

- **Live demo:** https://margin.patmos.io
- **Demo film:** `artifacts/margin-demo.mp4` (55s, no burned-in captions; subtitles in `artifacts/margin-demo.srt`)
- **Alternate cuts:** `artifacts/margin-performance-31s.mp4`, `artifacts/margin-film-72s.mp4` and `artifacts/margin-story-94s.mp4`
- **Repository:** https://github.com/israelmw/margin

## The problem

Commerce platforms report revenue. They rarely know what a product truly costs
after supplier increases, freight, duties, non-recoverable taxes, payment fees,
shipping subsidies, discounts, returns and advertising.

A product can show a 60% gross margin and still contribute almost nothing.

## Signature scenario: the $25 product that makes $1

1. A supplier invoice arrives for 100 units at $10.00.
2. Margin extracts and reconciles it against the purchase order.
3. Freight ($150), duty ($100) and local transport ($50) produce a landed cost of
   **$13.00/unit**.
4. After shipping, payment fees, advertising and expected returns, contribution
   is **$1.00/unit — a 4% margin**, not the apparent 60%.
5. Margin proposes exact changes: reconcile cost to $13.00 and set price to
   **$30.27** to target a 20% contribution margin.
6. The eve workflow pauses durably. A human approves the exact payload.
7. Margin executes through the commerce adapters, reads the records back,
   verifies them, writes the audit trail, and schedules a follow-up review.

## Architecture

```mermaid
flowchart LR
  Shopify[Shopify] --> Domain[Normalized commerce domain]
  ERP[Reference ERP] --> Domain
  Odoo[Odoo] --> Domain
  CSV[CSV / Excel] --> Domain
  Domain --> DB[(PostgreSQL)]
  Finance[Deterministic financial engine] --> DB
  UI[Next.js app] --> DB
  UI --> Eve[eve Profit Supervisor]
  Eve --> Cost[Cost Intelligence]
  Eve --> Guardian[Margin Guardian]
  Eve --> Pricing[Pricing Strategist]
  Eve --> Tools[Typed tools]
  Tools --> Finance
  Tools --> Domain
  Tools --> Approval[Durable approval]
  Approval --> Verify[Execution + read-after-write verification]
  Verify --> Schedule[Scheduled follow-up]
```

- **Web:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS.
- **Agent:** eve 1.10 with filesystem-first tools, subagents, schedules, native
  approvals and durable sessions.
- **Data:** PostgreSQL, Drizzle ORM, versioned migrations, tenant-scoped schema.
- **Finance:** integer minor units + Decimal.js; exact allocation and explicit
  rounding. LLMs never perform authoritative arithmetic.
- **Storage:** private Vercel Blob for invoice documents when configured.

See `ARCHITECTURE.md`, `DECISIONS.md`, `docs/FINANCIAL_ENGINE.md` and
`docs/INTEGRATIONS.md`.

## Approvals resume on the server

Approving a proposal answers the durable eve interaction from the API route, so
the workflow continues even if the approving tab closes. The browser only
records the decision; it is never the thing keeping the workflow alive.

## Agent cost

The agent model is configurable with `MARGIN_AGENT_MODEL` and
`MARGIN_SUBAGENT_MODEL`. The default is a small, fast model that passed all 32
evaluation gates at roughly one tenth of the previous model cost. Financial
arithmetic stays deterministic in `lib/finance`.

## Ask Margin

The **Ask Margin** screen is a real eve chat session with the same Profit
Supervisor that runs autonomously. It streams tool calls, uses the deterministic
financial engine, and never exposes hidden reasoning. Read-only questions stay
read-only; financial mutations still require an exact approval.

## Shopify connection

The Shopify Admin GraphQL adapter is implemented for products, variants,
inventory, orders, refunds, cost updates and price updates with
read-after-write verification. The Connections screen validates a custom app
token and stores it encrypted server-side. No store is connected in the public
demo: Shopify is **adapter ready**, not a live integration.

## Eve primitives used

- Root supervisor agent and three declared specialist subagents.
- Typed `defineTool` tools with Zod input schemas.
- `approval: always()` on the mutation tool for durable human-in-the-loop.
- Native session streaming and resume across reloads.
- `defineSchedule` daily profitability audit.
- `defineEval` evaluations with deterministic database assertions.
- Runtime usage limits and session timeouts.

## Integrations

| Provider | Status |
| --- | --- |
| Reference ERP | Live in demo, persistent |
| Demo storefront | Simulated data, persistent writes |
| Shopify Admin GraphQL | Real adapter, awaiting credentials |
| Odoo external API | Real read-only adapter, awaiting credentials |
| CSV / Excel | Live |
| WooCommerce, Sarah, NetSuite, Dynamics, SAP B1, QuickBooks, Xero, Square, Mercado Libre, Amazon | Planned extension points |

No integration is presented as connected when it is not.

## Local development

```bash
npm install
cp .env.example .env.local
# Set DATABASE_URL and AI_GATEWAY_API_KEY
npm run db:migrate
npm run demo:seed
npm run dev
```

Open http://localhost:3000 and launch the demo.

## Demo data

The seed creates **Northstar Supply**, a fictional international commerce brand:

- 120 products and variants.
- 40 days of orders and order lines.
- Two warehouses, four suppliers, purchase orders and invoices.
- Seeded anomalies: supplier increases, missing landed costs, an overcharge, a
  duplicate invoice, an unprofitable promotion and a channel price mismatch.
- The signature $25 product scenario.

All headline metrics are derived from the seeded records. Demo data is
synthetic and contains no real merchant information.

## Testing

```bash
npm run typecheck
npm test                 # 37 unit and adapter tests
npx eve eval --url <eve-url>
npx playwright test      # 2 end-to-end tests
```

Coverage includes landed-cost allocation and reconciliation, weighted-average
costing, FX, recoverable taxes, percentage fees, target-price algebra, refunds,
zero revenue, negative margins, Shopify pagination/throttling/errors/stale
writes/webhooks, Odoo auth and capability boundaries, CSV parsing, the full
durable golden path, ambiguous matching, and rejection handling.

## Security

Organization-scoped data, role-based approvals, payload-hash-bound mutations,
expiration, read-after-write verification, private document storage, file
validation, SSRF protections, rate limits and audit history. See `SECURITY.md`.

## Known limitations

- Public demo uses a persistent reference ERP and simulated storefront data.
- Real Shopify/Odoo connections require credentials and are not exercised in
  the public deployment.
- Image invoice OCR is not enabled; image uploads require manual review.
- Demo tenants share a database and are intended for evaluation, not production
  isolation.

## Roadmap

- Production Shopify OAuth and app review.
- Live Odoo and WooCommerce validation.
- Sarah ERP adapter from an official API contract.
- Additional accounting and marketplace providers.
- Deeper demand-aware pricing with explicit uncertainty.

## License

MIT. See `LICENSE`.

Built with [eve](https://eve.dev) for the Builder Challenge. Margin is not
endorsed by Vercel, Shopify, or any other provider.