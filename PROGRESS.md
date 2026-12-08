# Progress

Updated: 2026-12-08

## Verified working

- `npm run typecheck` passes.
- `npm test`: 37 tests pass (financial engine, Shopify, Odoo, CSV).
- `npx eve eval --url ...`: golden-path 21/21 gates, financial-tools 7/7,
  ambiguous-matching 4/4.
- Playwright: 2/2 E2E tests pass, including browser reload during a pending
  durable approval, approval, execution, verification, and scheduled review.
- Manual golden path against the real eve dev server:
  - INV-2401 extracted, reconciled, landed cost $13.00/unit.
  - Finding: contribution margin 4%.
  - Proposal: cost $10.00 → $13.00 and price $25.00 → $30.27.
  - Turn paused on native eve approval.
  - Approval resumed execution; both mutations verified by read-after-write.
  - Follow-up review scheduled.

## Integration status

| Provider | Status |
| --- | --- |
| Reference ERP | Live in demo, persistent |
| Demo storefront | Simulated data, persistent writes |
| Shopify | Real adapter, awaiting credentials |
| Odoo | Real read-only adapter, awaiting credentials |
| CSV / Excel | Live |
| WooCommerce, Sarah, others | Planned |

## Remaining

- Production Vercel deployment and live verification.
- Demo video render and submission assets.
- Public GitHub repository publication.