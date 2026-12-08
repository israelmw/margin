import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { auditEvents, channelPrices, variants } from "../db/schema";
import { DemoErpAdapter } from "./demo-erp";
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
  SyncInput,
} from "./types";
import { StaleExternalStateError } from "./types";

const CAPABILITIES: CommerceCapabilities = {
  products: true,
  variants: true,
  inventory: true,
  inventoryLocations: false,
  suppliers: false,
  purchaseOrders: false,
  goodsReceipts: false,
  supplierInvoices: false,
  historicalCosts: false,
  salesOrders: true,
  refunds: true,
  currencies: true,
  updateProductCost: true,
  updateSellingPrice: true,
  incrementalSync: false,
  webhooks: false,
};

/**
 * Clearly-labeled demo implementation of a Shopify storefront. It persists
 * channel prices in PostgreSQL so approved actions produce real stored
 * changes in the public demo. It never calls Shopify and is never presented
 * as a live store connection.
 */
export class DemoStorefrontAdapter implements CommerceAdapter {
  readonly provider = "shopify" as const;
  readonly connectionId: string;
  private readonly orgId: string;
  private readonly delegate: DemoErpAdapter;

  constructor(input: { orgId: string; connectionId: string }) {
    this.orgId = input.orgId;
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
      message: "Demo storefront records are available. No live Shopify store is connected.",
      checkedAt: new Date().toISOString(),
      shopName: "Northstar Supply (demo data)",
    };
  }

  listProducts(input: SyncInput): Promise<Page<Product>> {
    return this.delegate.listProducts(input);
  }

  listInventory(input: SyncInput): Promise<Page<InventoryRecord>> {
    return this.delegate.listInventory(input);
  }

  listOrders(input: SyncInput): Promise<Page<ExternalOrder>> {
    return this.delegate.listOrders(input);
  }

  async getProductCost(input: ProductReference): Promise<CostSnapshot> {
    return this.delegate.getProductCost(input);
  }

  async getVariantPrice(
    input: ProductReference,
  ): Promise<{ variantId: string; priceMinor: number; currency: string; observedAt: string }> {
    const variantId = input.variantId ?? input.externalVariantId;
    if (!variantId) throw new Error("variantId is required");
    const [price] = await db
      .select()
      .from(channelPrices)
      .where(
        and(
          eq(channelPrices.orgId, this.orgId),
          eq(channelPrices.variantId, variantId),
          eq(channelPrices.channel, "online_store"),
        ),
      )
      .limit(1);
    if (price) {
      return {
        variantId,
        priceMinor: price.priceMinor,
        currency: price.currency,
        observedAt: price.observedAt.toISOString(),
      };
    }
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, this.orgId), eq(variants.id, variantId)))
      .limit(1);
    if (!variant) throw new Error(`Variant ${variantId} not found`);
    return {
      variantId,
      priceMinor: variant.priceMinor,
      currency: variant.currency,
      observedAt: new Date().toISOString(),
    };
  }

  async updateProductCost(input: ApprovedCostUpdate): Promise<MutationResult> {
    return this.delegate.updateProductCost(input);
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
        error: "Variant not found in demo storefront",
      };
    }

    const current = await this.getVariantPrice({
      connectionId: this.connectionId,
      variantId: variant.id,
    });
    if (
      input.expectedCurrentPriceMinor !== undefined &&
      input.expectedCurrentPriceMinor !== null &&
      current.priceMinor !== input.expectedCurrentPriceMinor
    ) {
      throw new StaleExternalStateError(
        `Demo storefront price changed: expected ${input.expectedCurrentPriceMinor}, found ${current.priceMinor}`,
      );
    }

    await db
      .insert(channelPrices)
      .values({
        orgId: this.orgId,
        variantId: variant.id,
        connectionId: this.connectionId,
        channel: "online_store",
        priceMinor: input.newPriceMinor,
        currency: input.currency,
        observedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [channelPrices.orgId, channelPrices.variantId, channelPrices.channel],
        set: { priceMinor: input.newPriceMinor, observedAt: new Date() },
      });

    await db
      .update(variants)
      .set({ priceMinor: input.newPriceMinor, updatedAt: new Date() })
      .where(eq(variants.id, variant.id));

    await db.insert(auditEvents).values({
      orgId: this.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: "demo_storefront.price_updated",
      entityType: "variant",
      entityId: variant.id,
      data: {
        before: { priceMinor: current.priceMinor },
        after: { priceMinor: input.newPriceMinor },
        idempotencyKey: input.idempotencyKey,
      },
    });

    const verified = await this.getVariantPrice({
      connectionId: this.connectionId,
      variantId: variant.id,
    });
    const ok = verified.priceMinor === input.newPriceMinor;
    return {
      ok,
      externalId: variant.id,
      operation: "update_price",
      before: { priceMinor: current.priceMinor, currency: current.currency },
      after: { priceMinor: verified.priceMinor, currency: verified.currency },
      error: ok ? undefined : "Read-after-write verification failed",
    };
  }
}