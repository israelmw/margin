# Integrations

Margin's commerce domain is provider-independent. Adapters implement the
`CommerceAdapter` contract in `lib/commerce/types.ts` and expose capability
metadata. Business logic never lives inside provider-specific API calls.

## Status

| Provider | Status | Notes |
| --- | --- | --- |
| Reference ERP | Live in demo | Persistent PostgreSQL implementation |
| Demo storefront | Demo | Simulated Shopify data; never calls Shopify |
| Shopify | Adapter ready | Admin GraphQL 2026-10; needs credentials |
| Odoo | Adapter ready | Read-only external API; needs credentials |
| CSV / Excel | Live | Mapping, preview, validation, duplicate detection |
| WooCommerce | Planned | No adapter ships |
| Sarah ERP | Specification | See below |
| NetSuite, Dynamics, SAP B1, QuickBooks, Xero, Square, Mercado Libre, Amazon | Planned | Extension points only |

## Shopify

`lib/commerce/shopify.ts` implements:

- Cursor pagination for products, variants and orders.
- Inventory levels with `available` and `on_hand` quantities.
- `InventoryItem.unitCost` reads.
- `inventoryItemUpdate` for approved cost writes (`write_inventory`).
- `productVariantsBulkUpdate` for approved price writes (`write_products`).
- GraphQL error handling, throttling retries and timeouts.
- Expected-current-value checks to reject stale writes.
- Read-after-write verification.
- HMAC webhook signature verification helper.

Required scopes: `read_products`, `write_products`, `read_inventory`,
`write_inventory`, `read_orders`, `read_locations`.

A development store can be used for authorized demonstration writes. Production
app distribution requires Shopify app review and OAuth, which is not included.

## Odoo

`lib/commerce/odoo.ts` uses the documented JSON-RPC external API:

- `common.authenticate` with database, username and API key.
- `object.execute_kw` for `search_read` and `read`.
- Models: `product.product`, `res.partner`, `purchase.order`,
  `purchase.order.line`, `account.move`.

The adapter is read-only. It never writes `standard_price`, inventory valuation
or posted journal entries. Model and field availability depends on Odoo version,
installed modules and subscription.

## CSV / Excel

Upload CSV, XLSX or XLS (5 MB max). The importer:

1. Parses headers and suggests mappings.
2. Previews rows and validation errors.
3. Requires a SKU mapping.
4. Imports new SKUs and reports duplicates instead of overwriting.

## Sarah ERP adapter specification

No private Sarah endpoints are assumed. To implement a real adapter, provide:

- Base URL and authentication mechanism.
- Product/variant list operation with stable external IDs and SKUs.
- Inventory balances by location.
- Supplier list.
- Purchase orders and lines with unit costs.
- Supplier invoices / vendor bills.
- Historical cost or valuation read operation.
- Optional approved cost/price mutation operations with idempotency and
  read-after-write verification.
- Pagination, rate-limit and error contracts.

Until then, `sarah` remains a documented extension point, not a fake
integration.