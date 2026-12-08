import { createHmac, timingSafeEqual } from "node:crypto";
import { fromMinor, toMinor } from "../finance/money";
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
import { StaleExternalStateError, UnsupportedCapabilityError } from "./types";

export const SHOPIFY_API_VERSION = "2026-10";

export const REQUIRED_SCOPES = [
  "read_products",
  "write_products",
  "read_inventory",
  "write_inventory",
  "read_orders",
  "read_locations",
];

const CAPABILITIES: CommerceCapabilities = {
  products: true,
  variants: true,
  inventory: true,
  inventoryLocations: true,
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
  incrementalSync: true,
  webhooks: true,
};

interface ShopifyConfig {
  shopDomain?: string;
  accessToken?: string;
  apiVersion?: string;
}

interface GraphQLError {
  message: string;
  extensions?: { code?: string };
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: GraphQLError[];
  extensions?: { cost?: { throttleStatus?: { currentlyAvailable: number; restoreRate: number } } };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toGid(kind: string, id: string): string {
  return id.startsWith("gid://") ? id : `gid://shopify/${kind}/${id}`;
}

function numericId(gid: string): string {
  return gid.split("/").pop() ?? gid;
}

export function verifyShopifyWebhook(input: {
  rawBody: string;
  hmacHeader: string;
  secret: string;
}): boolean {
  const digest = createHmac("sha256", input.secret).update(input.rawBody, "utf8").digest();
  let provided: Buffer;
  try {
    provided = Buffer.from(input.hmacHeader, "base64");
  } catch {
    return false;
  }
  if (provided.length !== digest.length) return false;
  return timingSafeEqual(digest, provided);
}

export class ShopifyAdapter implements CommerceAdapter {
  readonly provider = "shopify" as const;
  readonly connectionId: string;
  private readonly orgId: string;
  private readonly shopDomain: string;
  private readonly accessToken: string;
  private readonly apiVersion: string;

  constructor(input: { orgId: string; connectionId: string; config: Record<string, unknown> }) {
    this.orgId = input.orgId;
    this.connectionId = input.connectionId;
    const config = input.config as ShopifyConfig;
    this.shopDomain = (config.shopDomain ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
    this.accessToken = config.accessToken ?? "";
    this.apiVersion = config.apiVersion ?? SHOPIFY_API_VERSION;
  }

  getCapabilities(): CommerceCapabilities {
    return CAPABILITIES;
  }

  private endpoint(): string {
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(this.shopDomain)) {
      throw new Error("Invalid Shopify shop domain. Use the store's *.myshopify.com domain.");
    }
    return `https://${this.shopDomain}/admin/api/${this.apiVersion}/graphql.json`;
  }

  private async graphql<T>(query: string, variables: Record<string, unknown>, attempt = 0): Promise<T> {
    if (!this.shopDomain || !this.accessToken) {
      throw new Error("Shopify connection is missing shopDomain or accessToken");
    }

    const response = await fetch(this.endpoint(), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-shopify-access-token": this.accessToken,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(20000),
    });

    if (response.status === 429 || response.status >= 500) {
      if (attempt >= 4) throw new Error(`Shopify API unavailable (HTTP ${response.status})`);
      await sleep(Math.min(2 ** attempt * 500, 8000));
      return this.graphql<T>(query, variables, attempt + 1);
    }

    if (!response.ok) {
      throw new Error(`Shopify API error (HTTP ${response.status})`);
    }

    const payload = (await response.json()) as GraphQLResponse<T>;
    const throttled = payload.errors?.some((error) => error.extensions?.code === "THROTTLED");
    if (throttled) {
      if (attempt >= 4) throw new Error("Shopify API throttled repeatedly");
      await sleep(Math.min(2 ** attempt * 700, 8000));
      return this.graphql<T>(query, variables, attempt + 1);
    }
    if (payload.errors?.length) {
      throw new Error(`Shopify GraphQL error: ${payload.errors.map((error) => error.message).join("; ")}`);
    }
    if (!payload.data) throw new Error("Shopify GraphQL response contained no data");
    return payload.data;
  }

  async validateConnection(): Promise<ConnectionHealth> {
    try {
      const data = await this.graphql<{
        shop: { name: string; currencyCode: string; plan?: { displayName: string } };
      }>(
        `query ShopHealth { shop { name currencyCode plan { displayName } } }`,
        {},
      );
      return {
        ok: true,
        status: "connected",
        message: `Connected to ${data.shop.name} (${data.shop.currencyCode}).`,
        checkedAt: new Date().toISOString(),
        shopName: data.shop.name,
        scopes: REQUIRED_SCOPES,
      };
    } catch (error) {
      return {
        ok: false,
        status: "error",
        message: error instanceof Error ? error.message : "Shopify connection failed",
        checkedAt: new Date().toISOString(),
      };
    }
  }

  async listProducts(input: SyncInput): Promise<Page<Product>> {
    const data = await this.graphql<{
      products: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: {
          id: string;
          title: string;
          handle: string;
          status: string;
          description: string;
          featuredImage: { url: string } | null;
          variants: {
            nodes: {
              id: string;
              title: string;
              sku: string | null;
              barcode: string | null;
              price: string;
              inventoryQuantity: number | null;
              inventoryItem: {
                id: string;
                unitCost: { amount: string; currencyCode: string } | null;
              } | null;
            }[];
          };
        }[];
      };
    }>(
      `query Products($cursor: String, $limit: Int!) {
        products(first: $limit, after: $cursor, sortKey: UPDATED_AT) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id title handle status description
            featuredImage { url }
            variants(first: 100) {
              nodes {
                id title sku barcode price inventoryQuantity
                inventoryItem { id unitCost { amount currencyCode } }
              }
            }
          }
        }
      }`,
      { cursor: input.cursor ?? null, limit: Math.min(input.limit ?? 50, 100) },
    );

    const items: Product[] = data.products.nodes.map((product) => ({
      externalId: product.id,
      title: product.title,
      sku: product.handle,
      status: product.status.toLowerCase(),
      description: product.description,
      imageUrl: product.featuredImage?.url ?? null,
      variants: product.variants.nodes.map((variant) => ({
        externalId: variant.id,
        externalProductId: product.id,
        sku: variant.sku ?? "",
        title: variant.title,
        barcode: variant.barcode,
        priceMinor: toMinor(variant.price, variant.inventoryItem?.unitCost?.currencyCode ?? "USD"),
        currency: variant.inventoryItem?.unitCost?.currencyCode ?? "USD",
        unitCostMinor:
          variant.inventoryItem?.unitCost != null
            ? toMinor(
                variant.inventoryItem.unitCost.amount,
                variant.inventoryItem.unitCost.currencyCode,
              )
            : null,
        inventoryItemId: variant.inventoryItem?.id ?? null,
        weightGrams: null,
      })),
    }));

    return {
      items,
      nextCursor: data.products.pageInfo.endCursor,
      hasMore: data.products.pageInfo.hasNextPage,
    };
  }

  async listInventory(input: SyncInput): Promise<Page<InventoryRecord>> {
    const data = await this.graphql<{
      productVariants: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: {
          id: string;
          inventoryItem: {
            id: string;
            inventoryLevels: {
              nodes: {
                location: { id: string; name: string };
                quantities: { name: string; quantity: number }[];
              }[];
            };
          } | null;
        }[];
      };
    }>(
      `query Inventory($cursor: String, $limit: Int!) {
        productVariants(first: $limit, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id
            inventoryItem {
              id
              inventoryLevels(first: 25) {
                nodes {
                  location { id name }
                  quantities(names: ["available", "on_hand"]) { name quantity }
                }
              }
            }
          }
        }
      }`,
      { cursor: input.cursor ?? null, limit: Math.min(input.limit ?? 50, 100) },
    );

    const items: InventoryRecord[] = [];
    for (const variant of data.productVariants.nodes) {
      for (const level of variant.inventoryItem?.inventoryLevels.nodes ?? []) {
        const available = level.quantities.find((q) => q.name === "available")?.quantity ?? 0;
        const onHand = level.quantities.find((q) => q.name === "on_hand")?.quantity ?? 0;
        items.push({
          externalVariantId: variant.id,
          externalLocationId: level.location.id,
          locationName: level.location.name,
          onHand,
          available,
        });
      }
    }

    return {
      items,
      nextCursor: data.productVariants.pageInfo.endCursor,
      hasMore: data.productVariants.pageInfo.hasNextPage,
    };
  }

  async listOrders(input: SyncInput): Promise<Page<ExternalOrder>> {
    const query = input.updatedAfter ? `updated_at:>'${input.updatedAfter}'` : null;
    const data = await this.graphql<{
      orders: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: {
          id: string;
          name: string;
          displayFinancialStatus: string | null;
          processedAt: string;
          currencyCode: string;
          sourceName: string | null;
          subtotalPriceSet: { shopMoney: { amount: string } };
          totalDiscountsSet: { shopMoney: { amount: string } };
          totalShippingPriceSet: { shopMoney: { amount: string } };
          totalTaxSet: { shopMoney: { amount: string } };
          totalPriceSet: { shopMoney: { amount: string } };
          lineItems: {
            nodes: {
              sku: string | null;
              quantity: number;
              originalUnitPriceSet: { shopMoney: { amount: string } };
              totalDiscountSet: { shopMoney: { amount: string } };
              variant: { id: string } | null;
            }[];
          };
        }[];
      };
    }>(
      `query Orders($cursor: String, $limit: Int!, $query: String) {
        orders(first: $limit, after: $cursor, sortKey: UPDATED_AT, query: $query) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id name displayFinancialStatus processedAt currencyCode sourceName
            subtotalPriceSet { shopMoney { amount } }
            totalDiscountsSet { shopMoney { amount } }
            totalShippingPriceSet { shopMoney { amount } }
            totalTaxSet { shopMoney { amount } }
            totalPriceSet { shopMoney { amount } }
            lineItems(first: 100) {
              nodes {
                sku quantity
                originalUnitPriceSet { shopMoney { amount } }
                totalDiscountSet { shopMoney { amount } }
                variant { id }
              }
            }
          }
        }
      }`,
      { cursor: input.cursor ?? null, limit: Math.min(input.limit ?? 50, 100), query },
    );

    const money = (value: string) => toMinor(value, "USD");
    const items: ExternalOrder[] = data.orders.nodes.map((order) => ({
      externalId: order.id,
      number: order.name,
      channel: order.sourceName ?? "online_store",
      status: (order.displayFinancialStatus ?? "paid").toLowerCase(),
      currency: order.currencyCode,
      placedAt: order.processedAt,
      subtotalMinor: money(order.subtotalPriceSet.shopMoney.amount),
      discountMinor: money(order.totalDiscountsSet.shopMoney.amount),
      shippingMinor: money(order.totalShippingPriceSet.shopMoney.amount),
      taxMinor: money(order.totalTaxSet.shopMoney.amount),
      totalMinor: money(order.totalPriceSet.shopMoney.amount),
      lines: order.lineItems.nodes.map((line) => ({
        externalVariantId: line.variant?.id ?? null,
        sku: line.sku ?? "",
        quantity: line.quantity,
        unitPriceMinor: money(line.originalUnitPriceSet.shopMoney.amount),
        discountMinor: money(line.totalDiscountSet.shopMoney.amount),
      })),
    }));

    return {
      items,
      nextCursor: data.orders.pageInfo.endCursor,
      hasMore: data.orders.pageInfo.hasNextPage,
    };
  }

  async getProductCost(input: ProductReference): Promise<CostSnapshot> {
    const variantGid = input.externalVariantId ?? input.variantId;
    if (!variantGid) throw new Error("externalVariantId is required");
    const data = await this.graphql<{
      productVariant: {
        id: string;
        inventoryItem: { id: string; unitCost: { amount: string; currencyCode: string } | null } | null;
      } | null;
    }>(
      `query VariantCost($id: ID!) {
        productVariant(id: $id) {
          id
          inventoryItem { id unitCost { amount currencyCode } }
        }
      }`,
      { id: toGid("ProductVariant", variantGid) },
    );
    const cost = data.productVariant?.inventoryItem?.unitCost;
    return {
      variantId: variantGid,
      unitCostMinor: cost ? toMinor(cost.amount, cost.currencyCode) : 0,
      currency: cost?.currencyCode ?? "USD",
      source: "shopify",
      observedAt: new Date().toISOString(),
    };
  }

  async getInventoryItemId(variantGid: string): Promise<string | null> {
    const data = await this.graphql<{
      productVariant: { id: string; inventoryItem: { id: string } | null } | null;
    }>(
      `query VariantInventoryItem($id: ID!) {
        productVariant(id: $id) { id inventoryItem { id } }
      }`,
      { id: toGid("ProductVariant", variantGid) },
    );
    return data.productVariant?.inventoryItem?.id ?? null;
  }

  async getVariantPrice(
    input: ProductReference,
  ): Promise<{ variantId: string; priceMinor: number; currency: string; observedAt: string }> {
    const variantGid = input.externalVariantId ?? input.variantId;
    if (!variantGid) throw new Error("externalVariantId is required");
    const data = await this.graphql<{
      productVariant: { id: string; price: string } | null;
    }>(
      `query VariantPrice($id: ID!) { productVariant(id: $id) { id price } }`,
      { id: toGid("ProductVariant", variantGid) },
    );
    if (!data.productVariant) throw new Error("Shopify variant not found");
    return {
      variantId: variantGid,
      priceMinor: toMinor(data.productVariant.price, "USD"),
      currency: "USD",
      observedAt: new Date().toISOString(),
    };
  }

  async updateProductCost(input: ApprovedCostUpdate): Promise<MutationResult> {
    if (!input.externalInventoryItemId) {
      return {
        ok: false,
        externalId: input.externalVariantId,
        operation: "update_cost",
        before: {},
        after: {},
        error: "Shopify cost updates require an inventory item ID",
      };
    }

    const current = await this.getProductCost({ connectionId: this.connectionId, externalVariantId: input.externalVariantId });
    if (
      input.expectedCurrentCostMinor !== undefined &&
      input.expectedCurrentCostMinor !== null &&
      current.unitCostMinor !== input.expectedCurrentCostMinor
    ) {
      throw new StaleExternalStateError(
        `Shopify cost changed externally: expected ${input.expectedCurrentCostMinor}, found ${current.unitCostMinor}`,
      );
    }

    const data = await this.graphql<{
      inventoryItemUpdate: {
        inventoryItem: { id: string; unitCost: { amount: string; currencyCode: string } | null } | null;
        userErrors: { field: string[] | null; message: string }[];
      };
    }>(
      `mutation UpdateCost($id: ID!, $input: InventoryItemInput!) {
        inventoryItemUpdate(id: $id, input: $input) {
          inventoryItem { id unitCost { amount currencyCode } }
          userErrors { field message }
        }
      }`,
      {
        id: toGid("InventoryItem", input.externalInventoryItemId),
        input: { cost: fromMinor(input.newUnitCostMinor, input.currency) },
      },
    );

    const errors = data.inventoryItemUpdate.userErrors;
    if (errors.length > 0) {
      return {
        ok: false,
        externalId: input.externalInventoryItemId,
        operation: "update_cost",
        before: { unitCostMinor: current.unitCostMinor },
        after: {},
        error: errors.map((error) => error.message).join("; "),
      };
    }

    const verified = await this.getProductCost({
      connectionId: this.connectionId,
      externalVariantId: input.externalVariantId,
    });
    const ok = verified.unitCostMinor === input.newUnitCostMinor;
    return {
      ok,
      externalId: input.externalInventoryItemId,
      operation: "update_cost",
      before: { unitCostMinor: current.unitCostMinor, currency: current.currency },
      after: { unitCostMinor: verified.unitCostMinor, currency: verified.currency },
      error: ok ? undefined : "Read-after-write verification failed",
    };
  }

  async updateSellingPrice(input: ApprovedPriceUpdate): Promise<MutationResult> {
    const currentData = await this.graphql<{
      productVariant: { id: string; price: string } | null;
    }>(
      `query VariantPrice($id: ID!) { productVariant(id: $id) { id price } }`,
      { id: toGid("ProductVariant", input.externalVariantId) },
    );
    const currentPriceMinor = currentData.productVariant
      ? toMinor(currentData.productVariant.price, input.currency)
      : null;

    if (
      input.expectedCurrentPriceMinor !== undefined &&
      input.expectedCurrentPriceMinor !== null &&
      currentPriceMinor !== input.expectedCurrentPriceMinor
    ) {
      throw new StaleExternalStateError(
        `Shopify price changed externally: expected ${input.expectedCurrentPriceMinor}, found ${currentPriceMinor}`,
      );
    }

    const data = await this.graphql<{
      productVariantsBulkUpdate: {
        productVariants: { id: string; price: string }[] | null;
        userErrors: { field: string[] | null; message: string }[];
      };
    }>(
      `mutation UpdatePrice($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants { id price }
          userErrors { field message }
        }
      }`,
      {
        productId: toGid("Product", input.externalProductId),
        variants: [
          {
            id: toGid("ProductVariant", input.externalVariantId),
            price: fromMinor(input.newPriceMinor, input.currency),
          },
        ],
      },
    );

    const errors = data.productVariantsBulkUpdate.userErrors;
    if (errors.length > 0) {
      return {
        ok: false,
        externalId: input.externalVariantId,
        operation: "update_price",
        before: { priceMinor: currentPriceMinor ?? 0 },
        after: {},
        error: errors.map((error) => error.message).join("; "),
      };
    }

    const verified = await this.graphql<{
      productVariant: { id: string; price: string } | null;
    }>(
      `query VerifyPrice($id: ID!) { productVariant(id: $id) { id price } }`,
      { id: toGid("ProductVariant", input.externalVariantId) },
    );
    const verifiedPriceMinor = verified.productVariant
      ? toMinor(verified.productVariant.price, input.currency)
      : null;
    const ok = verifiedPriceMinor === input.newPriceMinor;
    return {
      ok,
      externalId: input.externalVariantId,
      operation: "update_price",
      before: { priceMinor: currentPriceMinor ?? 0, currency: input.currency },
      after: { priceMinor: verifiedPriceMinor ?? 0, currency: input.currency },
      error: ok ? undefined : "Read-after-write verification failed",
      providerResponse: { variantId: numericId(input.externalVariantId) },
    };
  }
}