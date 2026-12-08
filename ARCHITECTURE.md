# Architecture

## Overview

Margin is a Next.js application with an eve agent mounted on the same origin.
Pages and API routes are served by Next.js; `/eve/v1/*` is served by the eve
agent service. Both deploy as one Vercel project through `eve/next`.

```mermaid
flowchart LR
  subgraph Channels
    Shopify[Shopify adapter]
    ERP[Reference ERP adapter]
    Odoo[Odoo adapter]
    CSV[CSV / Excel import]
  end
  subgraph Margin
    Domain[Normalized commerce domain]
    Finance[Deterministic financial engine]
    DB[(PostgreSQL)]
    UI[Next.js application]
  end
  subgraph Eve[Eve agent runtime]
    Supervisor[Profit Supervisor]
    Cost[Cost Intelligence]
    Guardian[Margin Guardian]
    Pricing[Pricing Strategist]
    Tools[Typed tools]
    Approval[Native durable approval]
    Schedule[Schedules]
  end
  Shopify --> Domain
  ERP --> Domain
  Odoo --> Domain
  CSV --> Domain
  Domain --> DB
  Finance --> DB
  UI --> DB
  Supervisor --> Cost
  Supervisor --> Guardian
  Supervisor --> Pricing
  Supervisor --> Tools
  Tools --> Domain
  Tools --> Finance
  Tools --> Approval
  Tools --> Schedule
  UI -->|session stream| Supervisor
```

## Key decisions

- **Eve is the execution engine.** Investigations are durable sessions with
  checkpointed steps. `executeApprovedPlan` uses `approval: always()` so the
  turn parks until a human decision and resumes afterward.
- **The LLM never does arithmetic.** Money is integer minor units; rates and
  allocations use Decimal.js with explicit rounding and exact reconciliation.
- **Provider-independent domain.** `CommerceAdapter` exposes capabilities.
  Unsupported operations throw `UnsupportedCapabilityError`.
- **Tenant isolation.** Every tenant record has `orgId`; demo visitors get a
  fresh organization, user, membership and session cookie.
- **Defense in depth for mutations.** The UI records an approval bound to a
  SHA-256 payload hash; the mutation tool re-validates status, hash, expiry and
  approval record before executing. Adapters perform read-after-write checks.

## Data model

Organizations, users, memberships, app sessions, commerce connections, external
mappings, products, variants, channel prices, suppliers, purchase orders and
lines, invoices and lines, acquisition expenses, allocations, cost snapshots,
inventory locations and balances, orders and lines, refunds, variable expenses,
FX rates, financial policies, margin snapshots, agent runs/events, findings,
proposals, approvals, executions, verification results, scheduled reviews,
audit events, webhook receipts, sync checkpoints and CSV imports.

## Agent topology

- `agent/` — Profit Supervisor (root).
- `agent/subagents/cost-intelligence` — invoice extraction, matching,
  reconciliation, landed cost.
- `agent/subagents/margin-guardian` — anomaly detection and findings.
- `agent/subagents/pricing-strategist` — target price and trade-offs.
- `agent/schedules/daily-profit-audit.ts` — scheduled audit.

## Observability

Every tool writes `agent_events` with run id, sequence, tool name, summary,
duration and structured evidence. The activity UI renders these events and the
live eve session stream, including approvals and subagent delegations.