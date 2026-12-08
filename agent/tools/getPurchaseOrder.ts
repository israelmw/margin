import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { purchaseOrderLines, purchaseOrders, suppliers } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "Get a purchase order and its lines by id or number, including supplier and expected unit costs.",
  inputSchema: z.object({
    purchaseOrderId: z.string().optional(),
    number: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    if (!input.purchaseOrderId && !input.number) throw new Error("Provide purchaseOrderId or number");
    const [po] = await db
      .select({ po: purchaseOrders, supplier: suppliers })
      .from(purchaseOrders)
      .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
      .where(
        and(
          eq(purchaseOrders.orgId, org.orgId),
          input.purchaseOrderId ? eq(purchaseOrders.id, input.purchaseOrderId) : eq(purchaseOrders.number, input.number!),
        ),
      )
      .limit(1);
    if (!po) throw new Error("Purchase order not found");
    const lines = await db
      .select()
      .from(purchaseOrderLines)
      .where(eq(purchaseOrderLines.purchaseOrderId, po.po.id));
    return {
      purchaseOrder: {
        id: po.po.id,
        number: po.po.number,
        status: po.po.status,
        currency: po.po.currency,
        supplier: po.supplier ? { id: po.supplier.id, name: po.supplier.name } : null,
        orderedAt: po.po.orderedAt?.toISOString() ?? null,
      },
      lines: lines.map((line) => ({
        id: line.id,
        variantId: line.variantId,
        sku: line.sku,
        description: line.description,
        quantity: line.quantity,
        unitCostMinor: line.unitCostMinor,
      })),
    };
  },
});