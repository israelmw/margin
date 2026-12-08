import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { ShopifyAdapter, verifyShopifyWebhook } from "../../lib/commerce/shopify";
import { StaleExternalStateError } from "../../lib/commerce/types";

const config = { shopDomain: "northstar.myshopify.com", accessToken: "shpat_test", apiVersion: "2026-10" };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const productPage = {
  data: {
    products: {
      pageInfo: { hasNextPage: true, endCursor: "cursor-2" },
      nodes: [
        {
          id: "gid://shopify/Product/1",
          title: "Summit Bottle",
          handle: "summit-bottle",
          status: "ACTIVE",
          description: "Bottle",
          featuredImage: null,
          variants: {
            nodes: [
              {
                id: "gid://shopify/ProductVariant/11",
                title: "Default",
                sku: "NS-BTL-025",
                barcode: "123",
                price: "25.00",
                inventoryQuantity: 42,
                inventoryItem: {
                  id: "gid://shopify/InventoryItem/111",
                  unitCost: { amount: "10.00", currencyCode: "USD" },
                },
              },
            ],
          },
        },
      ],
    },
  },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ShopifyAdapter", () => {
  it("paginates products and normalizes variants", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(productPage));
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new ShopifyAdapter({ orgId: "org", connectionId: "conn", config });
    const page = await adapter.listProducts({ limit: 50 });

    expect(page.hasMore).toBe(true);
    expect(page.nextCursor).toBe("cursor-2");
    expect(page.items[0].variants[0]).toMatchObject({
      externalId: "gid://shopify/ProductVariant/11",
      sku: "NS-BTL-025",
      priceMinor: 2500,
      unitCostMinor: 1000,
      inventoryItemId: "gid://shopify/InventoryItem/111",
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.variables).toMatchObject({ limit: 50, cursor: null });
  });

  it("retries throttled GraphQL calls", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
      )
      .mockResolvedValueOnce(jsonResponse(productPage));
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new ShopifyAdapter({ orgId: "org", connectionId: "conn", config });
    const page = await adapter.listProducts({});
    expect(page.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("surfaces GraphQL errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ errors: [{ message: "Access denied" }] })),
    );
    const adapter = new ShopifyAdapter({ orgId: "org", connectionId: "conn", config });
    await expect(adapter.listProducts({})).rejects.toThrow(/Access denied/);
  });

  it("updates cost and verifies by reading back", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            productVariant: {
              id: "gid://shopify/ProductVariant/11",
              inventoryItem: {
                id: "gid://shopify/InventoryItem/111",
                unitCost: { amount: "10.00", currencyCode: "USD" },
              },
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            inventoryItemUpdate: {
              inventoryItem: {
                id: "gid://shopify/InventoryItem/111",
                unitCost: { amount: "13.00", currencyCode: "USD" },
              },
              userErrors: [],
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            productVariant: {
              id: "gid://shopify/ProductVariant/11",
              inventoryItem: {
                id: "gid://shopify/InventoryItem/111",
                unitCost: { amount: "13.00", currencyCode: "USD" },
              },
            },
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new ShopifyAdapter({ orgId: "org", connectionId: "conn", config });
    const result = await adapter.updateProductCost({
      connectionId: "conn",
      externalVariantId: "gid://shopify/ProductVariant/11",
      externalInventoryItemId: "gid://shopify/InventoryItem/111",
      newUnitCostMinor: 1300,
      currency: "USD",
      expectedCurrentCostMinor: 1000,
      idempotencyKey: "test-1",
    });
    expect(result.ok).toBe(true);
    expect(result.after).toMatchObject({ unitCostMinor: 1300 });
  });

  it("rejects stale cost writes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          data: {
            productVariant: {
              id: "gid://shopify/ProductVariant/11",
              inventoryItem: {
                id: "gid://shopify/InventoryItem/111",
                unitCost: { amount: "12.00", currencyCode: "USD" },
              },
            },
          },
        }),
      ),
    );
    const adapter = new ShopifyAdapter({ orgId: "org", connectionId: "conn", config });
    await expect(
      adapter.updateProductCost({
        connectionId: "conn",
        externalVariantId: "gid://shopify/ProductVariant/11",
        externalInventoryItemId: "gid://shopify/InventoryItem/111",
        newUnitCostMinor: 1300,
        currency: "USD",
        expectedCurrentCostMinor: 1000,
        idempotencyKey: "test-2",
      }),
    ).rejects.toBeInstanceOf(StaleExternalStateError);
  });

  it("verifies webhook signatures", () => {
    const secret = "shopify_secret";
    const body = JSON.stringify({ id: 123 });
    const hmac = createHmac("sha256", secret).update(body, "utf8").digest("base64");
    expect(verifyShopifyWebhook({ rawBody: body, hmacHeader: hmac, secret })).toBe(true);
    expect(verifyShopifyWebhook({ rawBody: body, hmacHeader: "invalid", secret })).toBe(false);
  });
});
