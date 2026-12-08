export type CommerceProvider = "shopify" | "demo_erp" | "odoo" | "woocommerce" | "csv" | "sarah";

export type SourceOfTruthDomain =
  | "catalog"
  | "inventory"
  | "purchasing"
  | "accounting_cost"
  | "pricing";

export interface CommerceCapabilities {
  products: boolean;
  variants: boolean;
  inventory: boolean;
  inventoryLocations: boolean;
  suppliers: boolean;
  purchaseOrders: boolean;
  goodsReceipts: boolean;
  supplierInvoices: boolean;
  historicalCosts: boolean;
  salesOrders: boolean;
  refunds: boolean;
  currencies: boolean;
  updateProductCost: boolean;
  updateSellingPrice: boolean;
  incrementalSync: boolean;
  webhooks: boolean;
}

export interface ConnectionHealth {
  ok: boolean;
  status: "connected" | "degraded" | "disconnected" | "error";
  message: string;
  checkedAt: string;
  shopName?: string;
  scopes?: string[];
}

export interface SyncInput {
  cursor?: string | null;
  limit?: number;
  updatedAfter?: string | null;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface Product {
  externalId: string;
  title: string;
  sku: string;
  status: string;
  description?: string | null;
  imageUrl?: string | null;
  variants: ExternalVariant[];
}

export interface ExternalVariant {
  externalId: string;
  externalProductId: string;
  sku: string;
  title: string;
  barcode?: string | null;
  priceMinor: number;
  currency: string;
  unitCostMinor: number | null;
  inventoryItemId?: string | null;
  weightGrams?: number | null;
}

export interface InventoryRecord {
  externalVariantId: string;
  externalLocationId: string;
  locationName?: string;
  onHand: number;
  available: number;
}

export interface ExternalOrder {
  externalId: string;
  number: string;
  channel: string;
  status: string;
  currency: string;
  placedAt: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  lines: {
    externalVariantId: string | null;
    sku: string;
    quantity: number;
    unitPriceMinor: number;
    discountMinor: number;
  }[];
}

export interface Supplier {
  externalId: string;
  name: string;
  email?: string | null;
  country?: string | null;
  currency: string;
}

export interface PurchaseOrder {
  externalId: string;
  number: string;
  supplierExternalId: string | null;
  status: string;
  currency: string;
  orderedAt: string | null;
  lines: {
    externalId: string;
    sku: string;
    description?: string | null;
    quantity: number;
    unitCostMinor: number;
  }[];
}

export interface SupplierInvoice {
  externalId: string;
  number: string;
  supplierExternalId: string | null;
  status: string;
  currency: string;
  issuedAt: string | null;
  totalMinor: number;
  lines: {
    externalId: string;
    sku: string | null;
    description: string;
    quantity: number;
    unitCostMinor: number;
  }[];
}

export interface ProductReference {
  variantId?: string;
  externalVariantId?: string;
  sku?: string;
  connectionId: string;
}

export interface CostSnapshot {
  variantId: string;
  unitCostMinor: number;
  currency: string;
  source: string;
  observedAt: string;
}

export interface ApprovedCostUpdate {
  connectionId: string;
  externalVariantId: string;
  externalInventoryItemId?: string | null;
  newUnitCostMinor: number;
  currency: string;
  expectedCurrentCostMinor?: number | null;
  idempotencyKey: string;
}

export interface ApprovedPriceUpdate {
  connectionId: string;
  externalProductId: string;
  externalVariantId: string;
  newPriceMinor: number;
  currency: string;
  expectedCurrentPriceMinor?: number | null;
  idempotencyKey: string;
}

export interface MutationResult {
  ok: boolean;
  externalId: string;
  operation: "update_cost" | "update_price";
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  error?: string;
  providerResponse?: Record<string, unknown>;
}

export interface CommerceAdapter {
  readonly provider: CommerceProvider;
  readonly connectionId: string;
  getCapabilities(): CommerceCapabilities;
  validateConnection(): Promise<ConnectionHealth>;
  listProducts(input: SyncInput): Promise<Page<Product>>;
  listInventory(input: SyncInput): Promise<Page<InventoryRecord>>;
  listOrders(input: SyncInput): Promise<Page<ExternalOrder>>;
  listPurchaseOrders?(input: SyncInput): Promise<Page<PurchaseOrder>>;
  listSuppliers?(input: SyncInput): Promise<Page<Supplier>>;
  listInvoices?(input: SyncInput): Promise<Page<SupplierInvoice>>;
  getProductCost(input: ProductReference): Promise<CostSnapshot>;
  getVariantPrice?(
    input: ProductReference,
  ): Promise<{ variantId: string; priceMinor: number; currency: string; observedAt: string }>;
  updateProductCost?(input: ApprovedCostUpdate): Promise<MutationResult>;
  updateSellingPrice?(input: ApprovedPriceUpdate): Promise<MutationResult>;
}

export class UnsupportedCapabilityError extends Error {
  constructor(provider: string, capability: string) {
    super(`${provider} does not support ${capability}`);
    this.name = "UnsupportedCapabilityError";
  }
}

export class StaleExternalStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaleExternalStateError";
  }
}