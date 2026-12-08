import { and, asc, eq } from "drizzle-orm";
import { db } from "../db";
import { products, variants } from "../db/schema";
import { DemoErpAdapter } from "./demo-erp";
import { parseCsv, previewCsv, type CsvColumnMapping } from "./csv-parse";

export { parseCsv, previewCsv, type CsvColumnMapping, type CsvPreviewRow } from "./csv-parse";
import type {
  CommerceAdapter,
  CommerceCapabilities,
  ConnectionHealth,
  CostSnapshot,
  ExternalOrder,
  InventoryRecord,
  Page,
  Product,
  ProductReference,
  PurchaseOrder,
  Supplier,
  SyncInput,
} from "./types";

const CAPABILITIES: CommerceCapabilities = {
  products: true,
  variants: true,
  inventory: false,
  inventoryLocations: false,
  suppliers: true,
  purchaseOrders: true,
  goodsReceipts: false,
  supplierInvoices: true,
  historicalCosts: false,
  salesOrders: false,
  refunds: false,
  currencies: true,
  updateProductCost: false,
  updateSellingPrice: false,
  incrementalSync: false,
  webhooks: false,
};

/**
 * Read-only adapter over records imported from CSV/Excel. Imports are parsed,
 * validated and persisted by the import pipeline; this adapter exposes them
 * through the same normalized contract as API-backed providers.
 */
export class CsvAdapter implements CommerceAdapter {
  readonly provider = "csv" as const;
  readonly connectionId: string;
  private readonly delegate: DemoErpAdapter;

  constructor(input: { orgId: string; connectionId: string }) {
    this.connectionId = input.connectionId;
    this.delegate = new DemoErpAdapter(input);
  }

  getCapabilities(): CommerceCapabilities {
    return CAPABILITIES;
  }

  async validateConnection(): Promise<ConnectionHealth> {
    return {
      ok: true,
      status: "connected",
      message: "CSV import source is available.",
      checkedAt: new Date().toISOString(),
    };
  }

  listProducts(input: SyncInput): Promise<Page<Product>> {
    return this.delegate.listProducts(input);
  }

  async listInventory(): Promise<Page<InventoryRecord>> {
    return { items: [], nextCursor: null, hasMore: false };
  }

  async listOrders(): Promise<Page<ExternalOrder>> {
    return { items: [], nextCursor: null, hasMore: false };
  }

  listPurchaseOrders(input: SyncInput): Promise<Page<PurchaseOrder>> {
    return this.delegate.listPurchaseOrders(input);
  }

  listSuppliers(input: SyncInput): Promise<Page<Supplier>> {
    return this.delegate.listSuppliers(input);
  }

  getProductCost(input: ProductReference): Promise<CostSnapshot> {
    return this.delegate.getProductCost(input);
  }
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: { rowNumber: number; message: string }[];
}

/**
 * Persist validated product rows. Duplicate SKUs within the file and against
 * existing records are reported rather than silently overwritten.
 */
export async function importProductRows(input: {
  orgId: string;
  rows: Record<string, string>[];
  mapping: CsvColumnMapping;
}): Promise<ImportResult> {
  const errors: { rowNumber: number; message: string }[] = [];
  const seen = new Set<string>();
  let imported = 0;
  let skipped = 0;

  const existing = await db
    .select({ sku: variants.sku })
    .from(variants)
    .where(eq(variants.orgId, input.orgId));
  const existingSkus = new Set(existing.map((row) => row.sku));

  for (let index = 0; index < input.rows.length; index += 1) {
    const row = input.rows[index];
    const rowNumber = index + 2;
    const sku = (row[input.mapping.sku] ?? "").trim();
    if (!sku) {
      errors.push({ rowNumber, message: "Missing SKU" });
      skipped += 1;
      continue;
    }
    if (seen.has(sku) || existingSkus.has(sku)) {
      errors.push({ rowNumber, message: `Duplicate SKU "${sku}" skipped` });
      skipped += 1;
      continue;
    }
    seen.add(sku);

    const title = input.mapping.title ? row[input.mapping.title]?.trim() || sku : sku;
    const price = input.mapping.price ? Number.parseFloat(row[input.mapping.price] ?? "0") : 0;
    const cost = input.mapping.cost ? Number.parseFloat(row[input.mapping.cost] ?? "0") : 0;
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(cost) || cost < 0) {
      errors.push({ rowNumber, message: "Invalid price or cost" });
      skipped += 1;
      continue;
    }

    const [product] = await db
      .insert(products)
      .values({ orgId: input.orgId, sku, title })
      .returning();
    await db.insert(variants).values({
      orgId: input.orgId,
      productId: product.id,
      sku,
      title: "Default",
      priceMinor: Math.round(price * 100),
      reportedCostMinor: Math.round(cost * 100),
      landedCostMinor: Math.round(cost * 100),
      currency: input.mapping.currency ? row[input.mapping.currency]?.trim() || "USD" : "USD",
    });
    imported += 1;
  }

  return { imported, skipped, errors };
}

export async function findImportedSku(orgId: string, sku: string) {
  const [row] = await db
    .select()
    .from(variants)
    .where(and(eq(variants.orgId, orgId), eq(variants.sku, sku)))
    .limit(1);
  return row ?? null;
}

export { asc };