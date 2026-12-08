# Financial Engine

Margin's financial engine is deterministic and independent of LLMs. Agents call
it through typed tools; they never calculate authoritative amounts themselves.

## Representation

- Money: integer minor units (cents for USD, zero decimals for JPY).
- Rates and percentages: Decimal.js with 40-digit precision and explicit
  half-up rounding.
- Percentages in storage: basis points (1% = 100 bps).
- Allocation: largest-remainder method so allocations sum exactly to the source
  amount after rounding.

## Concepts

| Concept | Meaning |
| --- | --- |
| Supplier unit cost | Price on the purchase order or invoice |
| Landed acquisition cost | Supplier cost + non-recoverable freight, duty, insurance, handling |
| Weighted-average cost | Inventory valuation across receipts |
| Historical COGS | Cost recorded on the order line at sale time |
| Replacement cost | What it costs to acquire the item now |
| Gross profit | Net sales − COGS |
| Contribution profit | Net sales − landed cost − variable selling expenses |
| Estimated profit | Projection using estimates (ads, returns); never called realized |

Markup is not margin. Margin is profit divided by net sales.

## Landed cost allocation

Supported methods: `by_quantity`, `by_value`, `by_weight`, `by_volume`,
`manual`. Recoverable taxes are excluded. Missing weight/volume falls back to
quantity with a warning. If manual allocations do not reconcile, the residual is
distributed evenly and a warning is returned.

### Signature example

100 units at $10.00 = $1,000 merchandise.

- International shipping: $150
- Customs duties: $100
- Local transport: $50

Total landed: $1,300 → $13.00/unit.

Selling price $25.00 with $4.00 shipping, $1.00 payment fee, $5.00 attributed
advertising and $1.00 expected returns:

- Reported gross margin: ($25 − $10) / $25 = **60%**
- Actual gross margin: ($25 − $13) / $25 = **48%**
- Contribution profit: $25 − $13 − $11 = **$1.00**
- Contribution margin: **4%**

Advertising and returns are estimates, not accounting facts.

## Required price algebra

When a percentage fee applies to net sales and a discount applies to list price:

```
net = list × (1 − discount)
contribution = net − fixed − fee × net
contribution / net = target
net = fixed / (1 − fee − target)
list = net / (1 − discount)
```

Example: fixed costs $23.00, fee 4%, target 20%:

```
net = 23 / (1 − 0.04 − 0.20) = 30.263… → $30.27
```

The result is rounded according to policy and constrained by min/max price and
maximum-change rules. Infeasible targets return `feasible: false` rather than an
invented price.

## Tests

`tests/finance/` covers allocation reconciliation, zero-decimal currencies,
recoverable taxes, FX conversion, weighted averages, refunds, zero revenue,
negative contribution, percentage fees, target price, rounding and infeasible
targets.