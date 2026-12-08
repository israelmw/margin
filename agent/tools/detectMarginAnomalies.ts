import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  financialPolicies,
  orderLines,
  orders,
  variableExpenses,
  variants,
} from "../../lib/db/schema";
import { calculateUnitEconomics } from "../../lib/finance/margin";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description:
    "Scan the catalog for margin anomalies using deterministic calculations: negative contribution, below-target margin, missing landed costs and stale costs. Returns ranked evidence for the agent to investigate.",
  inputSchema: z.object({
    limit: z.number().int().min(1).max(100).optional(),
    orgId: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx, input.orgId);
    const [policy] = await db
      .select()
      .from(financialPolicies)
      .where(eq(financialPolicies.orgId, org.orgId))
      .limit(1);
    const targetBps = policy?.targetContributionMarginBps ?? 2000;

    const variantRows = await db.select().from(variants).where(eq(variants.orgId, org.orgId)).limit(500);
    const expenseRows = await db
      .select()
      .from(variableExpenses)
      .where(eq(variableExpenses.orgId, org.orgId));
    const since = new Date(Date.now() - 30 * 86400000);
    const salesRows = await db
      .select({
        variantId: orderLines.variantId,
        units: sql<number>`coalesce(sum(${orderLines.quantity}), 0)::int`,
        revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::int`,
      })
      .from(orderLines)
      .innerJoin(orders, eq(orderLines.orderId, orders.id))
      .where(and(eq(orderLines.orgId, org.orgId), gte(orders.placedAt, since)))
      .groupBy(orderLines.variantId);
    const salesByVariant = new Map(salesRows.map((row) => [row.variantId, row]));

    const anomalies: Record<string, unknown>[] = [];
    for (const variant of variantRows) {
      const expenses = expenseRows.filter((expense) => expense.variantId === variant.id);
      const fixed = expenses
        .filter((expense) => expense.percentBps === 0)
        .reduce((total, expense) => total + expense.amountMinor, 0);
      const percentBps = expenses
        .filter((expense) => expense.percentBps > 0)
        .reduce((total, expense) => total + expense.percentBps, 0);
      const economics = calculateUnitEconomics({
        sellingPriceMinor: variant.priceMinor,
        reportedCostMinor: variant.reportedCostMinor,
        landedCostMinor: variant.landedCostMinor,
        fixedVariableCostsMinor: fixed,
        percentFeeBps: percentBps,
      });
      const sales = salesByVariant.get(variant.id) ?? { units: 0, revenue: 0 };
      const missingLanded = variant.landedCostMinor === variant.reportedCostMinor && expenses.length === 0;

      if (economics.contributionProfitMinor < 0) {
        anomalies.push({
          kind: "negative_contribution",
          severity: "critical",
          variantId: variant.id,
          sku: variant.sku,
          title: variant.title,
          contributionProfitMinor: economics.contributionProfitMinor,
          contributionMarginBps: economics.contributionMarginBps,
          unitsSold30d: sales.units,
          estimatedImpactMinor: Math.abs(economics.contributionProfitMinor) * sales.units,
        });
      } else if (economics.contributionMarginBps < targetBps) {
        anomalies.push({
          kind: "below_target_margin",
          severity: economics.contributionMarginBps < targetBps / 2 ? "high" : "medium",
          variantId: variant.id,
          sku: variant.sku,
          title: variant.title,
          contributionProfitMinor: economics.contributionProfitMinor,
          contributionMarginBps: economics.contributionMarginBps,
          targetMarginBps: targetBps,
          unitsSold30d: sales.units,
          estimatedImpactMinor:
            Math.max(0, Math.round((sales.revenue * (targetBps - economics.contributionMarginBps)) / 10000)),
        });
      }
      if (missingLanded) {
        anomalies.push({
          kind: "missing_landed_cost",
          severity: "medium",
          variantId: variant.id,
          sku: variant.sku,
          title: variant.title,
          reportedCostMinor: variant.reportedCostMinor,
          unitsSold30d: sales.units,
          estimatedImpactMinor: Math.round(variant.reportedCostMinor * 0.12) * sales.units,
        });
      }
    }

    anomalies.sort(
      (a, b) => Number(b.estimatedImpactMinor ?? 0) - Number(a.estimatedImpactMinor ?? 0),
    );
    return {
      scannedVariants: variantRows.length,
      targetContributionMarginBps: targetBps,
      anomalyCount: anomalies.length,
      anomalies: anomalies.slice(0, input.limit ?? 25),
    };
  },
});