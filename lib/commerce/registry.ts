import type { CommerceProvider } from "./types";

export type IntegrationStatus = "live" | "beta" | "demo" | "planned" | "awaiting_credentials";

export interface IntegrationDefinition {
  provider: CommerceProvider | "netsuite" | "dynamics" | "sap_b1" | "quickbooks" | "xero" | "square" | "mercadolibre" | "amazon";
  name: string;
  category: "commerce" | "erp" | "accounting" | "marketplace" | "import";
  status: IntegrationStatus;
  description: string;
  capabilities: string[];
  setup: string;
  docsUrl?: string;
}

/**
 * Honest integration directory. "live" means the adapter is implemented and
 * exercised in this deployment; "demo" means a persistent reference
 * implementation; "awaiting_credentials" means the real adapter exists but no
 * external account is connected; "planned" means no adapter ships yet.
 */
export const INTEGRATIONS: IntegrationDefinition[] = [
  {
    provider: "shopify",
    name: "Shopify",
    category: "commerce",
    status: "awaiting_credentials",
    description:
      "Admin GraphQL adapter for products, variants, inventory, orders, cost and price mutations with read-after-write verification.",
    capabilities: [
      "Products & variants",
      "Inventory levels",
      "Orders & refunds",
      "Unit cost updates",
      "Price updates",
      "Webhooks",
    ],
    setup: "Create a custom app with read_products, write_products, read_inventory, write_inventory, read_orders and read_locations scopes, then add the shop domain and Admin API token.",
    docsUrl: "https://shopify.dev/docs/api/admin-graphql",
  },
  {
    provider: "demo_erp",
    name: "Margin Reference ERP",
    category: "erp",
    status: "demo",
    description:
      "Persistent reference ERP implementing the full normalized commerce contract: purchasing, suppliers, invoices, inventory valuation and approved writes.",
    capabilities: [
      "Purchase orders",
      "Supplier invoices",
      "Inventory valuation",
      "Cost updates",
      "Price updates",
      "Audit history",
    ],
    setup: "Enabled automatically in demo workspaces. No external credentials required.",
  },
  {
    provider: "csv",
    name: "CSV / Excel import",
    category: "import",
    status: "live",
    description:
      "Import products, suppliers, costs and purchase orders with column mapping, validation, preview and duplicate detection.",
    capabilities: ["Products", "Suppliers", "Costs", "Purchase orders", "Duplicate detection"],
    setup: "Upload a CSV or Excel file from the Connections screen and map columns before importing.",
  },
  {
    provider: "odoo",
    name: "Odoo",
    category: "erp",
    status: "awaiting_credentials",
    description:
      "External API adapter for products, suppliers, purchase orders and vendor bills. Read-only by default; never overwrites posted accounting entries.",
    capabilities: ["Products", "Suppliers", "Purchase orders", "Vendor bills", "Inventory valuation"],
    setup: "Provide the Odoo URL, database, user and API key. External API access depends on your Odoo plan and version.",
    docsUrl: "https://www.odoo.com/documentation/",
  },
  {
    provider: "woocommerce",
    name: "WooCommerce",
    category: "commerce",
    status: "planned",
    description: "Products, variations, orders, refunds and prices. Cost-of-goods support depends on the installed plugin.",
    capabilities: ["Products", "Variations", "Orders", "Refunds", "Prices"],
    setup: "Planned after the core workflow. No adapter ships in this release.",
    docsUrl: "https://developer.woocommerce.com/",
  },
  {
    provider: "sarah",
    name: "Sarah ERP",
    category: "erp",
    status: "planned",
    description: "Extensible adapter specification for Sarah ERP. No private endpoints are assumed.",
    capabilities: ["Adapter contract", "Required API specification"],
    setup: "Provide Sarah's official API contract to implement the adapter.",
  },
  {
    provider: "netsuite",
    name: "NetSuite",
    category: "erp",
    status: "planned",
    description: "Extension point defined by the normalized commerce contract.",
    capabilities: [],
    setup: "Planned.",
  },
  {
    provider: "quickbooks",
    name: "QuickBooks Online",
    category: "accounting",
    status: "planned",
    description: "Accounting cost and bill synchronization extension point.",
    capabilities: [],
    setup: "Planned.",
  },
  {
    provider: "xero",
    name: "Xero",
    category: "accounting",
    status: "planned",
    description: "Accounting cost and bill synchronization extension point.",
    capabilities: [],
    setup: "Planned.",
  },
  {
    provider: "square",
    name: "Square",
    category: "commerce",
    status: "planned",
    description: "Catalog, inventory and orders extension point.",
    capabilities: [],
    setup: "Planned.",
  },
  {
    provider: "mercadolibre",
    name: "Mercado Libre",
    category: "marketplace",
    status: "planned",
    description: "Marketplace listings, orders and fee extension point.",
    capabilities: [],
    setup: "Planned.",
  },
  {
    provider: "amazon",
    name: "Amazon",
    category: "marketplace",
    status: "planned",
    description: "Marketplace listings, orders and fee extension point.",
    capabilities: [],
    setup: "Planned.",
  },
];

export function getIntegration(provider: string): IntegrationDefinition | undefined {
  return INTEGRATIONS.find((integration) => integration.provider === provider);
}