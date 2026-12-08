import { afterEach, describe, expect, it, vi } from "vitest";
import { OdooAdapter } from "../../lib/commerce/odoo";
import { UnsupportedCapabilityError } from "../../lib/commerce/types";

const config = {
  url: "https://odoo.example.com",
  database: "northstar",
  username: "api@northstar.example",
  apiKey: "secret",
};

function rpc(result: unknown) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => vi.restoreAllMocks());

describe("OdooAdapter", () => {
  it("authenticates and reads products", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(rpc(7))
      .mockResolvedValueOnce(
        rpc([
          {
            id: 42,
            display_name: "Summit Bottle",
            default_code: "NS-BTL-025",
            list_price: 25,
            standard_price: 10,
            barcode: false,
            active: true,
          },
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new OdooAdapter({ orgId: "org", connectionId: "conn", config });
    const page = await adapter.listProducts({ limit: 50 });
    expect(page.items[0]).toMatchObject({
      externalId: "42",
      sku: "NS-BTL-025",
      variants: [{ priceMinor: 2500, unitCostMinor: 1000 }],
    });
    const authCall = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(authCall.params.service).toBe("common");
    expect(authCall.params.method).toBe("authenticate");
  });

  it("fails safely when authentication is rejected", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(rpc(false)));
    const adapter = new OdooAdapter({ orgId: "org", connectionId: "conn", config });
    await expect(adapter.listProducts({})).rejects.toThrow(/authentication failed/);
  });

  it("does not support cost mutations", async () => {
    const adapter = new OdooAdapter({ orgId: "org", connectionId: "conn", config });
    await expect(adapter.updateProductCost()).rejects.toBeInstanceOf(UnsupportedCapabilityError);
  });
});
