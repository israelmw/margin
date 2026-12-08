import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../../lib/db";
import { orderLines, orders } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "Get aggregated historical sales for a variant over a period: units, revenue, discounts and refunds. Contains no customer-identifying data.",
  inputSchema: z.object({
    variantId: z.string(),
    days: z.number().int().min(1).max(365).optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const days = input.days ?? 30;
    const since = new Date(Date.now() - days * 86400000);
    const rows = await db
      .select({
        units: sql<number>`coalesce(sum(${orderLines.quantity}), 0)::int`,
        revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::int`,
        cogs: sql<number>`coalesce(sum(${orderLines.unitCostMinor} * ${orderLines.quantity}), 0)::int`,
        orderCount: sql<number>`count(distinct ${orderLines.orderId})::int`,
      })
      .from(orderLines)
      .innerJoin(orders, eq(orderLines.orderId, orders.id))
      .where(
        and(
          eq(orderLines.orgId, org.orgId),
          eq(orderLines.variantId, input.variantId),
          gte(orders.placedAt, since),
        ),
      );
    const row = rows[0];
    return {
      variantId: input.variantId,
      periodDays: days,
      since: since.toISOString(),
      unitsSold: row?.units ?? 0,
      revenueMinor: row?.revenue ?? 0,
      cogsMinor: row?.cogs ?? 0,
      orderCount: row?.orderCount ?? 0,
    };
  },
});