import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { db } from "../db";
import {
  acquisitionExpenses,
  auditEvents,
  commerceConnections,
  costSnapshots,
  externalMappings,
  inventoryBalances,
  inventoryLocations,
  invoiceLines,
  invoices,
  orderLines,
  orders,
  products,
  purchaseOrderLines,
  purchaseOrders,
  refunds,
  suppliers,
  variants,
} from "../db/schema";
import type {
  ApprovedCostUpdate,
  ApprovedPriceUpdate,
  CommerceAdapter,
  CommerceCapabilities,
  ConnectionHealth,
  CostSnapshot,
  ExternalOrder,
  InventoryRecord,
  MutationResult,
  Page,
  Product,
  ProductReference,
  PurchaseOrder,
  Supplier,
  SupplierInvoice,
  SyncInput,
} from "./types";
import { StaleExternalStateError } from "./types";

const CAPABILITIES: CommerceCapabilities = {
  products: true,
  variants: true,
  inventory: true,
  inventoryLocations: true,
  suppliers: true,
  purchaseOrders: true,
  goodsReceipts: true,
  supplierInvoices: true,
  historicalCosts: true,
  salesOrders: true,
  refunds: true,
  currencies: true,
  updateProductCost: true,
  updateSellingPrice: true,
  incrementalSync: true,
  webhooks: false,
};

function pageSlice<T>(items: T[], input: SyncInput): Page<T> {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 250);
  const offset = input.cursor ? Number.parseInt(input.cursor, 10) || 0 : 0;
  const slice = items.slice(offset, offset + limit);
  const nextOffset = offset + slice.length;
  return {
    items: slice,
    nextCursor: nextOffset < items.length ? String(nextOffset) : null,
    hasMore: nextOffset < items.length,
  };
}

/**
 * Persistent reference ERP. It implements the same normalized adapter contract
 * as external providers, backed by Margin's PostgreSQL schema. It is the
 * system of record for purchasing in the public demo and is never presented as
 * a connection to a third-party service.
 */
export class DemoErpAdapter implements CommerceAdapter {
  readonly provider = "demo_erp" as const;
  readonly connectionId: string;
  private readonly orgId: string;

  constructor(input: { orgId: string; connectionId: string }) {
    this.orgId = input.orgId;
    this.connectionId = input.connectionId;
  }

  getCapabilities(): CommerceCapabilities {
    return CAPABILITIES;
  }

  async validateConnection(): Promise<ConnectionHealth> {
    const [connection] = await db
      .select()
      .from(commerceConnections)
      .where(
        and(
          eq(commerceConnections.id, this.connectionId),
          eq(commerceConnections.orgId, this.orgId),
        ),
      )
      .limit(1);
    return {
      ok: Boolean(connection),
      status: connection ? "connected" : "error",
      message: connection ? "Reference ERP is available." : "Connection not found.",
      checkedAt: new Date().toISOString(),
    };
  }

  async listProducts(input: SyncInput): Promise<Page<Product>> {
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.orgId, this.orgId))
      .orderBy(asc(products.createdAt));
    const variantRows = await db
      .select()
      .from(variants)
      .where(eq(variants.orgId, this.orgId))
      .orderBy(asc(variants.createdAt));

    const items: Product[] = rows.map((product) => ({
      externalId: product.id,
      title: product.title,
      sku: product.sku,
      status: product.status,
      description: product.description,
      imageUrl: product.imageUrl,
      variants: variantRows
        .filter((variant) => variant.productId === product.id)
        .map((variant) => ({
          externalId: variant.id,
          externalProductId: product.id,
          sku: variant.sku,
          title: variant.title,
          barcode: variant.barcode,
          priceMinor: variant.priceMinor,
          currency: variant.currency,
          unitCostMinor: variant.reportedCostMinor,
          inventoryItemId: `erp_inv_${variant.id}`,
          weightGrams: variant.weightGrams,
        })),
    }));

    return pageSlice(items, input);
  }

  async listInventory(input: SyncInput): Promise<Page<InventoryRecord>> {
    const rows = await db
      .select({
        variantId: inventoryBalances.variantId,
        locationId: inventoryBalances.locationId,
        locationName: inventoryLocations.name,
        onHand: inventoryBalances.onHand,
        available: inventoryBalances.available,
      })
      .from(inventoryBalances)
      .innerJoin(inventoryLocations, eq(inventoryBalances.locationId, inventoryLocations.id))
      .where(eq(inventoryBalances.orgId, this.orgId))
      .orderBy(asc(inventoryBalances.variantId));

    return pageSlice(
      rows.map((row) => ({
        externalVariantId: row.variantId,
        externalLocationId: row.locationId,
        locationName: row.locationName,
        onHand: row.onHand,
        available: row.available,
      })),
      input,
    );
  }

  async listOrders(input: SyncInput): Promise<Page<ExternalOrder>> {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.orgId, this.orgId))
      .orderBy(asc(orders.placedAt));
    const lineRows = await db
      .select()
      .from(orderLines)
      .where(eq(orderLines.orgId, this.orgId));

    const items: ExternalOrder[] = rows.map((order) => ({
      externalId: order.id,
      number: order.number,
      channel: order.channel,
      status: order.status,
      currency: order.currency,
      placedAt: order.placedAt.toISOString(),
      subtotalMinor: order.subtotalMinor,
      discountMinor: order.discountMinor,
      shippingMinor: order.shippingMinor,
      taxMinor: order.taxMinor,
      totalMinor: order.totalMinor,
      lines: lineRows
        .filter((line) => line.orderId === order.id)
        .map((line) => ({
          externalVariantId: line.variantId,
          sku: line.sku,
          quantity: line.quantity,
          unitPriceMinor: line.unitPriceMinor,
          discountMinor: line.discountMinor,
        })),
    }));

    return pageSlice(items, input);
  }

  async listSuppliers(input: SyncInput): Promise<Page<Supplier>> {
    const rows = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.orgId, this.orgId))
      .orderBy(asc(suppliers.name));
    return pageSlice(
      rows.map((supplier) => ({
        externalId: supplier.id,
        name: supplier.name,
        email: supplier.email,
        country: supplier.country,
        currency: supplier.currency,
      })),
      input,
    );
  }

  async listPurchaseOrders(input: SyncInput): Promise<Page<PurchaseOrder>> {
    const rows = await db
      .select()
      .from(purchaseOrders)
      .where(eq(purchaseOrders.orgId, this.orgId))
      .orderBy(asc(purchaseOrders.createdAt));
    const lineRows = await db
      .select()
      .from(purchaseOrderLines)
      .where(eq(purchaseOrderLines.orgId, this.orgId));

    return pageSlice(
      rows.map((po) => ({
        externalId: po.id,
        number: po.number,
        supplierExternalId: po.supplierId,
        status: po.status,
        currency: po.currency,
        orderedAt: po.orderedAt?.toISOString() ?? null,
        lines: lineRows
          .filter((line) => line.purchaseOrderId === po.id)
          .map((line) => ({
            externalId: line.id,
            sku: line.sku,
            description: line.description,
            quantity: line.quantity,
            unitCostMinor: line.unitCostMinor,
          })),
      })),
      input,
    );
  }

  async listInvoices(input: SyncInput): Promise<Page<SupplierInvoice>> {
    const rows = await db
      .select()
      .from(invoices)
      .where(eq(invoices.orgId, this.orgId))
      .orderBy(asc(invoices.createdAt));
    const lineRows = await db
      .select()
      .from(invoiceLines)
      .where(eq(invoiceLines.orgId, this.orgId));

    return pageSlice(
      rows.map((invoice) => ({
        externalId: invoice.id,
        number: invoice.number,
        supplierExternalId: invoice.supplierId,
        status: invoice.status,
        currency: invoice.currency,
        issuedAt: invoice.issuedAt?.toISOString() ?? null,
        totalMinor: invoice.totalMinor,
        lines: lineRows
          .filter((line) => line.invoiceId === invoice.id)
          .map((line) => ({
            externalId: line.id,
            sku: line.sku,
            description: line.description,
            quantity: line.quantity,
            unitCostMinor: line.unitCostMinor,
          })),
      })),
      input,
    );
  }

  async getProductCost(input: ProductReference): Promise<CostSnapshot> {
    const variantId = input.variantId ?? input.externalVariantId;
    if (!variantId) throw new Error("variantId is required");
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, this.orgId), eq(variants.id, variantId)))
      .limit(1);
    if (!variant) throw new Error(`Variant ${variantId} not found`);
    return {
      variantId: variant.id,
      unitCostMinor: variant.reportedCostMinor,
      currency: variant.currency,
      source: "demo_erp",
      observedAt: new Date().toISOString(),
    };
  }

  async getVariantPrice(
    input: ProductReference,
  ): Promise<{ variantId: string; priceMinor: number; currency: string; observedAt: string }> {
    const variantId = input.variantId ?? input.externalVariantId;
    if (!variantId) throw new Error("variantId is required");
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, this.orgId), eq(variants.id, variantId)))
      .limit(1);
    if (!variant) throw new Error(`Variant ${variantId} not found`);
    return {
      variantId: variant.id,
      priceMinor: variant.priceMinor,
      currency: variant.currency,
      observedAt: new Date().toISOString(),
    };
  }

  async updateProductCost(input: ApprovedCostUpdate): Promise<MutationResult> {
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, this.orgId), eq(variants.id, input.externalVariantId)))
      .limit(1);
    if (!variant) {
      return {
        ok: false,
        externalId: input.externalVariantId,
        operation: "update_cost",
        before: {},
        after: {},
        error: "Variant not found in reference ERP",
      };
    }

    if (
      input.expectedCurrentCostMinor !== undefined &&
      input.expectedCurrentCostMinor !== null &&
      variant.reportedCostMinor !== input.expectedCurrentCostMinor
    ) {
      throw new StaleExternalStateError(
        `Cost changed externally: expected ${input.expectedCurrentCostMinor}, found ${variant.reportedCostMinor}`,
      );
    }

    const before = { unitCostMinor: variant.reportedCostMinor, currency: variant.currency };
    await db
      .update(variants)
      .set({ reportedCostMinor: input.newUnitCostMinor, updatedAt: new Date() })
      .where(eq(variants.id, variant.id));

    await db.insert(costSnapshots).values({
      orgId: this.orgId,
      variantId: variant.id,
      kind: "erp_operational",
      unitCostMinor: input.newUnitCostMinor,
      currency: input.currency,
      sourceType: "approved_action",
      sourceId: input.idempotencyKey,
      note: "Updated through the reference ERP adapter",
    });

    await db.insert(auditEvents).values({
      orgId: this.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: "erp.cost_updated",
      entityType: "variant",
      entityId: variant.id,
      data: { before, after: { unitCostMinor: input.newUnitCostMinor }, idempotencyKey: input.idempotencyKey },
    });

    return {
      ok: true,
      externalId: variant.id,
      operation: "update_cost",
      before,
      after: { unitCostMinor: input.newUnitCostMinor, currency: input.currency },
    };
  }

  async updateSellingPrice(input: ApprovedPriceUpdate): Promise<MutationResult> {
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, this.orgId), eq(variants.id, input.externalVariantId)))
      .limit(1);
    if (!variant) {
      return {
        ok: false,
        externalId: input.externalVariantId,
        operation: "update_price",
        before: {},
        after: {},
        error: "Variant not found in reference ERP",
      };
    }

    if (
      input.expectedCurrentPriceMinor !== undefined &&
      input.expectedCurrentPriceMinor !== null &&
      variant.priceMinor !== input.expectedCurrentPriceMinor
    ) {
      throw new StaleExternalStateError(
        `Price changed externally: expected ${input.expectedCurrentPriceMinor}, found ${variant.priceMinor}`,
      );
    }

    const before = { priceMinor: variant.priceMinor, currency: variant.currency };
    await db
      .update(variants)
      .set({ priceMinor: input.newPriceMinor, updatedAt: new Date() })
      .where(eq(variants.id, variant.id));

    await db.insert(auditEvents).values({
      orgId: this.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: "erp.price_updated",
      entityType: "variant",
      entityId: variant.id,
      data: { before, after: { priceMinor: input.newPriceMinor }, idempotencyKey: input.idempotencyKey },
    });

    return {
      ok: true,
      externalId: variant.id,
      operation: "update_price",
      before,
      after: { priceMinor: input.newPriceMinor, currency: input.currency },
    };
  }
}

export async function getAdapterForConnection(input: {
  orgId: string;
  connectionId: string;
}): Promise<CommerceAdapter> {
  const [connection] = await db
    .select()
    .from(commerceConnections)
    .where(
      and(
        eq(commerceConnections.id, input.connectionId),
        eq(commerceConnections.orgId, input.orgId),
      ),
    )
    .limit(1);
  if (!connection) throw new Error("Commerce connection not found");

  switch (connection.provider) {
    case "demo_erp":
      return new DemoErpAdapter(input);
    case "shopify": {
      if (connection.config?.mode === "demo") {
        const { DemoStorefrontAdapter } = await import("./demo-storefront");
        return new DemoStorefrontAdapter({ orgId: input.orgId, connectionId: input.connectionId });
      }
      const { ShopifyAdapter } = await import("./shopify");
      const config = { ...connection.config };
      if (typeof config.accessTokenEncrypted === "string") {
        const { decryptSecret } = await import("../security/encryption");
        config.accessToken = decryptSecret(config.accessTokenEncrypted);
        delete config.accessTokenEncrypted;
      }
      return new ShopifyAdapter({ orgId: input.orgId, connectionId: input.connectionId, config });
    }
    case "odoo": {
      const { OdooAdapter } = await import("./odoo");
      return new OdooAdapter({ orgId: input.orgId, connectionId: input.connectionId, config: connection.config });
    }
    case "csv": {
      const { CsvAdapter } = await import("./csv");
      return new CsvAdapter({ orgId: input.orgId, connectionId: input.connectionId });
    }
    default:
      throw new Error(`Unsupported provider: ${connection.provider}`);
  }
}

export { inArray, gt };