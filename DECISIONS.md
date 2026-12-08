# Architectural Decisions

## ADR-001: Next.js hosts the eve agent

Use `eve/next` in `next.config.ts` so one Vercel project serves the app and
`/eve/v1/*`. This keeps cookies, auth and deployment simple. The agent remains a
separate service in production, not code inside Next.js route handlers.

## ADR-002: Integer minor units + Decimal.js

All authoritative money is integer minor units. Decimal.js handles rates,
percentages and allocation. `allocateMinor` uses largest-remainder rounding so
allocations reconcile exactly. No binary floating point is used for money.

## ADR-003: Reference ERP is a real adapter, not a mock

The demo ERP persists products, purchasing, invoices, inventory and approved
writes in PostgreSQL through the same `CommerceAdapter` contract as external
providers. Demo storefront writes are explicitly labeled simulated and never
call Shopify.

## ADR-004: Approval is bound to a payload hash

Eve's native approval pauses the exact `executeApprovedPlan` call. The database
also records an approval for the proposal's SHA-256 action hash. The tool
refuses execution unless status, hash, expiry and approval record all match.
This prevents self-approval, payload substitution and duplicate execution.

## ADR-005: Subagents for isolation of responsibility

Cost Intelligence, Margin Guardian and Pricing Strategist have separate prompts
and tool sets. They do not inherit root tools. Child work is verified through
persisted records rather than trusting prose.

## ADR-006: Demo tenants are cloned per visitor

Each demo session seeds a fresh organization with deterministic synthetic data.
Sessions expire after 24 hours. This avoids cross-visitor mutation while keeping
the public demo free of external credentials.

## ADR-007: Honest integration statuses

`live`, `demo`, `awaiting_credentials` and `planned` are distinct. No provider
logo implies a connection that does not exist. Shopify and Odoo adapters are
real but unexercised without credentials.