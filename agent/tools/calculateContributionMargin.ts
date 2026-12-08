import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { variableExpenses, variants } from "../../lib/db/schema";
import { calculateUnitEconomics } from "../../lib/finance/margin";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description:
    "Calculate deterministic unit economics for a variant: gross margin, contribution profit and contribution margin, including fixed and percentage-based selling costs.",
  inputSchema: z.object({
    variantId: z.string(),
    sellingPriceMinor: z.number().int().nonnegative().optional(),
    landedCostMinor: z.number().int().nonnegative().optional(),
    discountBps: z.number().int().min(0).max(10000).optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, org.orgId), eq(variants.id, input.variantId)))
      .limit(1);
    if (!variant) throw new Error("Variant not found");

    const expenses = await db
      .select()
      .from(variableExpenses)
      .where(and(eq(variableExpenses.orgId, org.orgId), eq(variableExpenses.variantId, variant.id)));
    const fixed = expenses
      .filter((expense) => expense.percentBps === 0)
      .reduce((total, expense) => total + expense.amountMinor, 0);
    const percentBps = expenses
      .filter((expense) => expense.percentBps > 0)
      .reduce((total, expense) => total + expense.percentBps, 0);

    const economics = calculateUnitEconomics({
      sellingPriceMinor: input.sellingPriceMinor ?? variant.priceMinor,
      reportedCostMinor: variant.reportedCostMinor,
      landedCostMinor: input.landedCostMinor ?? variant.landedCostMinor,
      fixedVariableCostsMinor: fixed,
      percentFeeBps: percentBps,
      discountBps: input.discountBps,
    });

    return {
      variantId: variant.id,
      sku: variant.sku,
      currency: variant.currency,
      economics,
      costBreakdown: {
        landedCostMinor: economics.landedCostMinor,
        fixedVariableCostsMinor: fixed,
        percentFeeBps: percentBps,
        percentFeeMinor: economics.percentFeeMinor,
        components: expenses.map((expense) => ({
          kind: expense.kind,
          amountMinor: expense.amountMinor,
          percentBps: expense.percentBps,
          source: expense.source,
          isEstimate: expense.source === "estimate" || expense.source === "invoice_estimate",
        })),
      },
      dataQuality: {
        hasLandedCost: variant.landedCostMinor !== variant.reportedCostMinor,
        missingComponents: expenses.length === 0,
        estimatedComponents: expenses.filter((expense) => expense.source === "estimate").length,
      },
    };
  },
});