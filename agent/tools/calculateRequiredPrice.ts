import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { financialPolicies, variableExpenses, variants } from "../../lib/db/schema";
import { calculateRequiredPrice as solvePrice } from "../../lib/finance/pricing";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description:
    "Calculate the selling price required to hit a target contribution margin, solving percentage fees algebraically. Respects rounding, min/max price and maximum-change policies. Does not create or execute a proposal.",
  inputSchema: z.object({
    variantId: z.string(),
    targetMarginBps: z.number().int().min(0).max(9000).optional(),
    discountBps: z.number().int().min(0).max(5000).optional(),
    maxPriceChangeBps: z.number().int().min(0).optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, org.orgId), eq(variants.id, input.variantId)))
      .limit(1);
    if (!variant) throw new Error("Variant not found");
    const [policy] = await db
      .select()
      .from(financialPolicies)
      .where(eq(financialPolicies.orgId, org.orgId))
      .limit(1);
    const expenses = await db
      .select()
      .from(variableExpenses)
      .where(and(eq(variableExpenses.orgId, org.orgId), eq(variableExpenses.variantId, variant.id)));

    const fixedSellingCosts = expenses
      .filter((expense) => expense.percentBps === 0)
      .reduce((total, expense) => total + expense.amountMinor, 0);
    const percentFeeBps = expenses
      .filter((expense) => expense.percentBps > 0)
      .reduce((total, expense) => total + expense.percentBps, 0);
    const fixedCostsMinor = variant.landedCostMinor + fixedSellingCosts;
    const targetMarginBps = input.targetMarginBps ?? policy?.targetContributionMarginBps ?? 2000;

    const result = solvePrice({
      fixedVariableCostsMinor: fixedCostsMinor,
      percentFeeBps,
      targetContributionMarginBps: targetMarginBps,
      discountBps: input.discountBps ?? 0,
      rounding: (policy?.priceRounding as "none" | "up_to_cents" | "up_to_whole" | "psychological_99") ?? "up_to_cents",
      currentPriceMinor: variant.priceMinor,
      maxPriceChangeBps: input.maxPriceChangeBps ?? policy?.maxPriceChangeBps,
      minPriceChangeBps: policy?.minPriceChangeBps,
    });

    return {
      variantId: variant.id,
      sku: variant.sku,
      currency: variant.currency,
      currentPriceMinor: variant.priceMinor,
      targetContributionMarginBps: targetMarginBps,
      inputs: {
        landedCostMinor: variant.landedCostMinor,
        fixedSellingCostsMinor: fixedSellingCosts,
        fixedCostsMinor,
        percentFeeBps,
        discountBps: input.discountBps ?? 0,
      },
      recommendation: result,
      assumptions: [
        "Percentage fees apply to net sales after discounts.",
        "Fixed selling costs and landed cost are held constant at the recommended price.",
        "Projected margin is an estimate, not realized profit.",
      ],
    };
  },
});