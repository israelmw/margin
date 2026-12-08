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
  SupplierInvoice,
  SyncInput,
} from "./types";
import { UnsupportedCapabilityError } from "./types";

const CAPABILITIES: CommerceCapabilities = {
  products: true,
  variants: true,
  inventory: true,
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
  incrementalSync: true,
  webhooks: false,
};

interface OdooConfig {
  url?: string;
  database?: string;
  username?: string;
  apiKey?: string;
}

interface JsonRpcResponse<T> {
  jsonrpc: "2.0";
  id: number;
  result?: T;
  error?: { message: string; data?: { message?: string; name?: string } };
}

/**
 * Odoo external API adapter (JSON-RPC). Read-only by default: it never writes
 * accounting valuations or posted journal entries. Availability of models and
 * fields depends on the Odoo version, installed modules and subscription.
 */
export class OdooAdapter implements CommerceAdapter {
  readonly provider = "odoo" as const;
  readonly connectionId: string;
  private readonly orgId: string;
  private readonly url: string;
  private readonly database: string;
  private readonly username: string;
  private readonly apiKey: string;
  private uid: number | null = null;

  constructor(input: { orgId: string; connectionId: string; config: Record<string, unknown> }) {
    this.orgId = input.orgId;
    this.connectionId = input.connectionId;
    const config = input.config as OdooConfig;
    this.url = (config.url ?? "").replace(/\/$/, "");
    this.database = config.database ?? "";
    this.username = config.username ?? "";
    this.apiKey = config.apiKey ?? "";
  }

  getCapabilities(): CommerceCapabilities {
    return CAPABILITIES;
  }

  private async rpc<T>(service: string, method: string, args: unknown[]): Promise<T> {
    if (!this.url || !this.database || !this.username || !this.apiKey) {
      throw new Error("Odoo connection is missing url, database, username or apiKey");
    }
    const target = new URL(this.url);
    const host = target.hostname;
    const isPrivate =
      host === "localhost" ||
      host.endsWith(".local") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (target.protocol !== "https:" || isPrivate) {
      throw new Error("Odoo URL must be a public HTTPS origin");
    }
    const response = await fetch(`${this.url}/jsonrpc`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "call",
        id: Date.now(),
        params: { service, method, args },
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`Odoo HTTP error ${response.status}`);
    const payload = (await response.json()) as JsonRpcResponse<T>;
    if (payload.error) {
      throw new Error(`Odoo error: ${payload.error.data?.message ?? payload.error.message}`);
    }
    return payload.result as T;
  }

  private async authenticate(): Promise<number> {
    if (this.uid) return this.uid;
    const uid = await this.rpc<number | false>("common", "authenticate", [
      this.database,
      this.username,
      this.apiKey,
      {},
    ]);
    if (!uid) throw new Error("Odoo authentication failed");
    this.uid = uid;
    return uid;
  }

  private async executeKw<T>(
    model: string,
    method: string,
    args: unknown[],
    kwargs: Record<string, unknown> = {},
  ): Promise<T> {
    const uid = await this.authenticate();
    return this.rpc<T>("object", "execute_kw", [this.database, uid, this.apiKey, model, method, args, kwargs]);
  }

  private async searchRead<T>(
    model: string,
    domain: unknown[],
    fields: string[],
    input: SyncInput,
  ): Promise<T[]> {
    const offset = input.cursor ? Number.parseInt(input.cursor, 10) || 0 : 0;
    const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
    return this.executeKw<T[]>(model, "search_read", [domain], {
      fields,
      offset,
      limit,
      order: "write_date desc",
    });
  }

  private page<T>(rows: T[], input: SyncInput): Page<T> {
    const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
    const offset = input.cursor ? Number.parseInt(input.cursor, 10) || 0 : 0;
    const hasMore = rows.length === limit;
    return {
      items: rows,
      nextCursor: hasMore ? String(offset + rows.length) : null,
      hasMore,
    };
  }

  async validateConnection(): Promise<ConnectionHealth> {
    try {
      const uid = await this.authenticate();
      const version = await this.rpc<Record<string, unknown>>("common", "version", []);
      return {
        ok: true,
        status: "connected",
        message: `Authenticated to Odoo as uid ${uid} (server version ${String(version.server_version ?? "unknown")}).`,
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      return {
        ok: false,
        status: "error",
        message: error instanceof Error ? error.message : "Odoo connection failed",
        checkedAt: new Date().toISOString(),
      };
    }
  }

  async listProducts(input: SyncInput): Promise<Page<Product>> {
    const rows = await this.searchRead<{
      id: number;
      display_name: string;
      default_code: string | false;
      list_price: number;
      standard_price: number;
      barcode: string | false;
      active: boolean;
    }>(
      "product.product",
      [["active", "=", true]],
      ["display_name", "default_code", "list_price", "standard_price", "barcode", "active"],
      input,
    );

    return this.page(
      rows.map((row) => ({
        externalId: String(row.id),
        title: row.display_name,
        sku: row.default_code || `odoo-${row.id}`,
        status: row.active ? "active" : "archived",
        variants: [
          {
            externalId: String(row.id),
            externalProductId: String(row.id),
            sku: row.default_code || `odoo-${row.id}`,
            title: "Default",
            barcode: row.barcode || null,
            priceMinor: Math.round(row.list_price * 100),
            currency: "USD",
            unitCostMinor: Math.round(row.standard_price * 100),
          },
        ],
      })),
      input,
    );
  }

  async listInventory(): Promise<Page<InventoryRecord>> {
    return { items: [], nextCursor: null, hasMore: false };
  }

  async listOrders(): Promise<Page<ExternalOrder>> {
    return { items: [], nextCursor: null, hasMore: false };
  }

  async listSuppliers(input: SyncInput): Promise<Page<Supplier>> {
    const rows = await this.searchRead<{
      id: number;
      name: string;
      email: string | false;
      country_id: [number, string] | false;
      currency_id: [number, string] | false;
    }>(
      "res.partner",
      [["supplier_rank", ">", 0]],
      ["name", "email", "country_id", "currency_id"],
      input,
    );
    return this.page(
      rows.map((row) => ({
        externalId: String(row.id),
        name: row.name,
        email: row.email || null,
        country: Array.isArray(row.country_id) ? row.country_id[1] : null,
        currency: Array.isArray(row.currency_id) ? row.currency_id[1] : "USD",
      })),
      input,
    );
  }

  async listPurchaseOrders(input: SyncInput): Promise<Page<PurchaseOrder>> {
    const rows = await this.searchRead<{
      id: number;
      name: string;
      partner_id: [number, string] | false;
      state: string;
      currency_id: [number, string] | false;
      date_order: string | false;
      order_line: number[];
    }>(
      "purchase.order",
      [],
      ["name", "partner_id", "state", "currency_id", "date_order", "order_line"],
      input,
    );

    const lineIds = rows.flatMap((row) => row.order_line);
    const lines = lineIds.length
      ? await this.executeKw<
          {
            id: number;
            order_id: [number, string];
            product_id: [number, string] | false;
            name: string;
            product_qty: number;
            price_unit: number;
          }[]
        >("purchase.order.line", "read", [lineIds], {
          fields: ["order_id", "product_id", "name", "product_qty", "price_unit"],
        })
      : [];

    return this.page(
      rows.map((row) => ({
        externalId: String(row.id),
        number: row.name,
        supplierExternalId: Array.isArray(row.partner_id) ? String(row.partner_id[0]) : null,
        status: row.state,
        currency: Array.isArray(row.currency_id) ? row.currency_id[1] : "USD",
        orderedAt: row.date_order ? new Date(`${row.date_order}Z`).toISOString() : null,
        lines: lines
          .filter((line) => line.order_id[0] === row.id)
          .map((line) => ({
            externalId: String(line.id),
            sku: Array.isArray(line.product_id) ? String(line.product_id[0]) : "",
            description: line.name,
            quantity: Math.round(line.product_qty),
            unitCostMinor: Math.round(line.price_unit * 100),
          })),
      })),
      input,
    );
  }

  async listInvoices(input: SyncInput): Promise<Page<SupplierInvoice>> {
    const rows = await this.searchRead<{
      id: number;
      name: string;
      partner_id: [number, string] | false;
      state: string;
      currency_id: [number, string] | false;
      invoice_date: string | false;
      amount_total: number;
      invoice_line_ids: number[];
    }>(
      "account.move",
      [["move_type", "=", "in_invoice"]],
      ["name", "partner_id", "state", "currency_id", "invoice_date", "amount_total", "invoice_line_ids"],
      input,
    );

    return this.page(
      rows.map((row) => ({
        externalId: String(row.id),
        number: row.name,
        supplierExternalId: Array.isArray(row.partner_id) ? String(row.partner_id[0]) : null,
        status: row.state,
        currency: Array.isArray(row.currency_id) ? row.currency_id[1] : "USD",
        issuedAt: row.invoice_date ? new Date(`${row.invoice_date}T00:00:00Z`).toISOString() : null,
        totalMinor: Math.round(row.amount_total * 100),
        lines: [],
      })),
      input,
    );
  }

  async getProductCost(input: ProductReference): Promise<CostSnapshot> {
    const id = input.externalVariantId ?? input.variantId;
    if (!id) throw new Error("externalVariantId is required");
    const rows = await this.executeKw<{ id: number; standard_price: number }[]>(
      "product.product",
      "read",
      [[Number.parseInt(id, 10)]],
      { fields: ["standard_price"] },
    );
    const row = rows[0];
    if (!row) throw new Error(`Odoo product ${id} not found`);
    return {
      variantId: id,
      unitCostMinor: Math.round(row.standard_price * 100),
      currency: "USD",
      source: "odoo",
      observedAt: new Date().toISOString(),
    };
  }

  async updateProductCost(): Promise<never> {
    throw new UnsupportedCapabilityError(
      "odoo",
      "cost mutation (read-only by default; never overwrite accounting valuation)",
    );
  }

  async updateSellingPrice(): Promise<never> {
    throw new UnsupportedCapabilityError("odoo", "price mutation");
  }
}