import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  channelPrices,
  externalMappings,
  products,
  variableExpenses,
  variants,
} from "../../lib/db/schema";
import { calculateUnitEconomics } from "../../lib/finance/margin";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "Get a product variant with current price, reported and landed cost, variable selling expenses, channel prices and external mappings.",
  inputSchema: z.object({
    variantId: z.string().optional(),
    sku: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    if (!input.variantId && !input.sku) throw new Error("Provide variantId or sku");
    const [row] = await db
      .select({ variant: variants, product: products })
      .from(variants)
      .innerJoin(products, eq(variants.productId, products.id))
      .where(
        and(
          eq(variants.orgId, org.orgId),
          input.variantId ? eq(variants.id, input.variantId) : eq(variants.sku, input.sku!),
        ),
      )
      .limit(1);
    if (!row) throw new Error("Product variant not found");

    const expenses = await db
      .select()
      .from(variableExpenses)
      .where(and(eq(variableExpenses.orgId, org.orgId), eq(variableExpenses.variantId, row.variant.id)));
    const mappings = await db
      .select()
      .from(externalMappings)
      .where(
        and(
          eq(externalMappings.orgId, org.orgId),
          eq(externalMappings.entityType, "variant"),
          eq(externalMappings.internalId, row.variant.id),
        ),
      );
    const prices = await db
      .select()
      .from(channelPrices)
      .where(and(eq(channelPrices.orgId, org.orgId), eq(channelPrices.variantId, row.variant.id)));

    const fixed = expenses
      .filter((expense) => expense.percentBps === 0)
      .reduce((total, expense) => total + expense.amountMinor, 0);
    const percentBps = expenses
      .filter((expense) => expense.percentBps > 0)
      .reduce((total, expense) => total + expense.percentBps, 0);
    const economics = calculateUnitEconomics({
      sellingPriceMinor: row.variant.priceMinor,
      reportedCostMinor: row.variant.reportedCostMinor,
      landedCostMinor: row.variant.landedCostMinor,
      fixedVariableCostsMinor: fixed,
      percentFeeBps: percentBps,
    });

    return {
      product: {
        id: row.product.id,
        sku: row.product.sku,
        title: row.product.title,
        status: row.product.status,
      },
      variant: {
        id: row.variant.id,
        sku: row.variant.sku,
        title: row.variant.title,
        currency: row.variant.currency,
        priceMinor: row.variant.priceMinor,
        reportedCostMinor: row.variant.reportedCostMinor,
        landedCostMinor: row.variant.landedCostMinor,
        weightGrams: row.variant.weightGrams,
      },
      variableExpenses: expenses.map((expense) => ({
        kind: expense.kind,
        amountMinor: expense.amountMinor,
        percentBps: expense.percentBps,
        source: expense.source,
        note: expense.note,
      })),
      economics,
      channelPrices: prices.map((price) => ({
        channel: price.channel,
        priceMinor: price.priceMinor,
        currency: price.currency,
      })),
      mappings: mappings.map((mapping) => ({
        connectionId: mapping.connectionId,
        externalId: mapping.externalId,
        externalSecondaryId: mapping.externalSecondaryId,
        externalSku: mapping.externalSku,
        confidence: mapping.confidence,
        isVerified: mapping.isVerified,
        origin: mapping.origin,
      })),
    };
  },
});