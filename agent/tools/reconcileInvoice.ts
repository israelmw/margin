import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  externalMappings,
  invoiceLines,
  invoices,
  purchaseOrderLines,
  purchaseOrders,
  variants,
} from "../../lib/db/schema";
import { ensureRun, getOrgContext, logEvent, recordAudit } from "../lib/context";

export default defineTool({
  description:
    "Reconcile invoice lines against explicit product mappings and purchase orders. Detects supplier overcharges, quantity mismatches and duplicate invoices. Ambiguous product matches require human review.",
  inputSchema: z.object({ invoiceId: z.string() }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const [invoice] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.orgId, org.orgId), eq(invoices.id, input.invoiceId)))
      .limit(1);
    if (!invoice) throw new Error("Invoice not found");

    const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoice.id));
    const results: Record<string, unknown>[] = [];
    let discrepancyTotalMinor = 0;

    for (const line of lines) {
      let variantId = line.variantId;
      let matchStatus = line.matchStatus;
      let matchConfidence = line.matchConfidence;
      let note: string | undefined;

      if (variantId) {
        matchStatus = "matched";
        matchConfidence = Math.max(matchConfidence, 95);
      } else if (line.sku) {
        const candidates = await db
          .select()
          .from(variants)
          .where(and(eq(variants.orgId, org.orgId), eq(variants.sku, line.sku)));
        const verifiedMappings = await db
          .select()
          .from(externalMappings)
          .where(
            and(
              eq(externalMappings.orgId, org.orgId),
              eq(externalMappings.entityType, "variant"),
              eq(externalMappings.externalSku, line.sku),
              eq(externalMappings.isVerified, true),
            ),
          );
        if (candidates.length === 1 && verifiedMappings.length > 0) {
          variantId = candidates[0].id;
          matchStatus = "matched";
          matchConfidence = 95;
        } else {
          matchStatus = "needs_review";
          matchConfidence = candidates.length === 1 ? 65 : 0;
          note = "SKU match is not backed by a verified cross-platform mapping";
        }
      }

      let purchaseOrderLineId: string | null = null;
      let discrepancy: Record<string, unknown> | null = null;
      if (variantId) {
        const poLines = await db
          .select({ line: purchaseOrderLines, po: purchaseOrders })
          .from(purchaseOrderLines)
          .innerJoin(purchaseOrders, eq(purchaseOrderLines.purchaseOrderId, purchaseOrders.id))
          .where(
            and(eq(purchaseOrderLines.orgId, org.orgId), eq(purchaseOrderLines.variantId, variantId)),
          )
          .limit(5);
        const poLine = poLines[0];
        if (poLine) {
          purchaseOrderLineId = poLine.line.id;
          if (poLine.line.unitCostMinor !== line.unitCostMinor) {
            const delta = line.unitCostMinor - poLine.line.unitCostMinor;
            discrepancy = {
              kind: "price_over_po",
              purchaseOrderNumber: poLine.po.number,
              expectedUnitCostMinor: poLine.line.unitCostMinor,
              billedUnitCostMinor: line.unitCostMinor,
              quantity: line.quantity,
              impactMinor: delta * line.quantity,
            };
            discrepancyTotalMinor += delta * line.quantity;
          } else if (poLine.line.quantity !== line.quantity) {
            discrepancy = {
              kind: "quantity_mismatch",
              purchaseOrderNumber: poLine.po.number,
              expectedQuantity: poLine.line.quantity,
              billedQuantity: line.quantity,
            };
          }
        } else {
          discrepancy = { kind: "missing_purchase_order" };
        }
      }

      await db
        .update(invoiceLines)
        .set({ variantId, matchStatus, matchConfidence, purchaseOrderLineId, discrepancy })
        .where(eq(invoiceLines.id, line.id));

      results.push({
        lineId: line.id,
        sku: line.sku,
        variantId,
        matchStatus,
        matchConfidence,
        note,
        discrepancy,
      });
    }

    const duplicates = await db
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.orgId, org.orgId),
          eq(invoices.contentHash, invoice.contentHash ?? "__none__"),
          ne(invoices.id, invoice.id),
        ),
      );

    await db
      .update(invoices)
      .set({ status: "reconciled", updatedAt: new Date() })
      .where(eq(invoices.id, invoice.id));

    const summary = `Reconciled ${lines.length} line(s) on ${invoice.number}: ${results.filter((r) => r.discrepancy).length} discrepancy(ies), ${duplicates.length} duplicate(s)`;
    await logEvent({
      orgId: org.orgId,
      runId,
      type: "tool_call",
      agentName: "cost-intelligence",
      toolName: "reconcileInvoice",
      summary,
      data: { invoiceId: invoice.id, discrepancyTotalMinor, duplicateIds: duplicates.map((d) => d.id) },
    });
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "cost-intelligence",
      action: "invoice.reconciled",
      entityType: "invoice",
      entityId: invoice.id,
      data: { discrepancyTotalMinor, duplicateCount: duplicates.length },
    });

    return {
      invoiceId: invoice.id,
      number: invoice.number,
      lines: results,
      discrepancyTotalMinor,
      duplicates: duplicates.map((duplicate) => ({
        id: duplicate.id,
        number: duplicate.number,
        totalMinor: duplicate.totalMinor,
      })),
    };
  },
});