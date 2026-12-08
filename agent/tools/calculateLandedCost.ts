import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  acquisitionExpenses,
  costAllocations,
  costSnapshots,
  fxRates,
  invoiceLines,
  invoices,
  variants,
} from "../../lib/db/schema";
import { calculateLandedCost as computeLandedCost } from "../../lib/finance/landed-cost";
import { ensureRun, getOrgContext, logEvent, recordAudit } from "../lib/context";

export default defineTool({
  description:
    "Calculate landed acquisition cost for an invoice using deterministic decimal arithmetic. Allocates freight, duties and handling across lines, persists allocations and updates variant landed costs.",
  inputSchema: z.object({
    invoiceId: z.string(),
    variantIds: z.array(z.string()).optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const [invoice] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.orgId, org.orgId), eq(invoices.id, input.invoiceId)))
      .limit(1);
    if (!invoice) throw new Error("Invoice not found");

    let lines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoice.id));
    if (input.variantIds?.length) {
      lines = lines.filter((line) => line.variantId && input.variantIds!.includes(line.variantId));
    }
    const costedLines = lines.filter((line) => line.variantId);
    if (costedLines.length === 0) throw new Error("No matched invoice lines to cost");

    const expenses = await db
      .select()
      .from(acquisitionExpenses)
      .where(eq(acquisitionExpenses.invoiceId, invoice.id));
    const rates = await db.select().from(fxRates).where(eq(fxRates.orgId, org.orgId));

    const variantRows = await db
      .select()
      .from(variants)
      .where(
        and(
          eq(variants.orgId, org.orgId),
          inArray(
            variants.id,
            costedLines.map((line) => line.variantId!),
          ),
        ),
      );
    const variantById = new Map(variantRows.map((variant) => [variant.id, variant]));

    const result = computeLandedCost({
      baseCurrency: invoice.currency,
      lines: costedLines.map((line) => {
        const variant = variantById.get(line.variantId!);
        return {
          variantId: line.variantId!,
          quantity: line.quantity,
          unitCostMinor: line.unitCostMinor,
          currency: invoice.currency,
          weightGrams: variant?.weightGrams ?? null,
        };
      }),
      expenses: expenses.map((expense) => ({
        id: expense.id,
        kind: expense.kind,
        amountMinor: expense.amountMinor,
        currency: expense.currency,
        recoverableTaxMinor: expense.recoverableTaxMinor,
        allocationMethod: expense.allocationMethod as "by_quantity" | "by_value" | "by_weight" | "by_volume" | "manual",
      })),
      fxRates: rates.map((rate) => ({
        base: rate.base,
        quote: rate.quote,
        rate: rate.rate,
        asOf: rate.asOf.toISOString(),
      })),
    });

    for (const lineResult of result.lines) {
      for (const allocation of lineResult.allocations) {
        await db.delete(costAllocations).where(
          and(
            eq(costAllocations.expenseId, allocation.expenseId),
            eq(costAllocations.variantId, lineResult.variantId),
          ),
        );
        await db.insert(costAllocations).values({
          orgId: org.orgId,
          expenseId: allocation.expenseId,
          variantId: lineResult.variantId,
          allocatedMinor: allocation.amountMinor,
          method: "by_quantity",
        });
      }
      await db
        .update(variants)
        .set({ landedCostMinor: lineResult.landedUnitCostMinor, updatedAt: new Date() })
        .where(eq(variants.id, lineResult.variantId));
      await db.insert(costSnapshots).values({
        orgId: org.orgId,
        variantId: lineResult.variantId,
        kind: "landed",
        unitCostMinor: lineResult.landedUnitCostMinor,
        currency: invoice.currency,
        quantity: lineResult.quantity,
        effectiveAt: new Date(),
        sourceType: "supplier_invoice",
        sourceId: invoice.id,
        note: `Landed cost from ${invoice.number} including ${expenses.length} expense(s)`,
      });
    }

    await db
      .update(invoices)
      .set({ status: "costed", updatedAt: new Date() })
      .where(eq(invoices.id, invoice.id));

    await logEvent({
      orgId: org.orgId,
      runId,
      type: "tool_call",
      agentName: "cost-intelligence",
      toolName: "calculateLandedCost",
      summary: `Landed cost calculated for ${result.lines.length} line(s): ${result.totalLandedMinor} minor units, reconciles=${result.reconciles}`,
      data: {
        invoiceId: invoice.id,
        totalMerchandiseMinor: result.totalMerchandiseMinor,
        totalExpensesMinor: result.totalExpensesMinor,
        totalLandedMinor: result.totalLandedMinor,
        reconciles: result.reconciles,
        warnings: result.warnings,
      },
    });
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "cost-intelligence",
      action: "invoice.costed",
      entityType: "invoice",
      entityId: invoice.id,
      data: { totalLandedMinor: result.totalLandedMinor, reconciles: result.reconciles },
    });

    return {
      invoiceId: invoice.id,
      number: invoice.number,
      baseCurrency: result.baseCurrency,
      totalMerchandiseMinor: result.totalMerchandiseMinor,
      totalExpensesMinor: result.totalExpensesMinor,
      totalLandedMinor: result.totalLandedMinor,
      reconciles: result.reconciles,
      warnings: result.warnings,
      lines: result.lines,
    };
  },
});