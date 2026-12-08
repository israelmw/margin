import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { invoiceLines, invoices } from "../../lib/db/schema";
import { ensureRun, getOrgContext, logEvent, recordAudit } from "../lib/context";

const extractedLineSchema = z.object({
  sku: z.string().nullable().optional(),
  description: z.string(),
  quantity: z.number().int().positive(),
  unitCostMinor: z.number().int().nonnegative(),
});

export default defineTool({
  description:
    "Extract and validate structured data from a supplier invoice. Use only values present in the document or stored record; never invent SKUs, quantities, currencies or totals. Flags ambiguous lines for human review.",
  inputSchema: z.object({
    invoiceId: z.string(),
    extracted: z
      .object({
        supplierName: z.string().optional(),
        invoiceNumber: z.string().optional(),
        currency: z.string().length(3).optional(),
        lines: z.array(extractedLineSchema).optional(),
        subtotalMinor: z.number().int().nonnegative().optional(),
        taxMinor: z.number().int().nonnegative().optional(),
        totalMinor: z.number().int().nonnegative().optional(),
      })
      .optional(),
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

    const storedLines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoice.id));
    const lines = input.extracted?.lines?.length
      ? input.extracted.lines.map((line) => ({
          sku: line.sku ?? null,
          description: line.description,
          quantity: line.quantity,
          unitCostMinor: line.unitCostMinor,
          lineTotalMinor: line.quantity * line.unitCostMinor,
        }))
      : storedLines.map((line) => ({
          sku: line.sku,
          description: line.description,
          quantity: line.quantity,
          unitCostMinor: line.unitCostMinor,
          lineTotalMinor: line.lineTotalMinor,
        }));

    if (lines.length === 0) throw new Error("No invoice lines could be extracted");
    if (input.extracted?.currency && input.extracted.currency !== invoice.currency) {
      throw new Error(
        `Currency mismatch: document says ${input.extracted.currency}, record says ${invoice.currency}. Human review required.`,
      );
    }

    const computedSubtotal = lines.reduce((total, line) => total + line.lineTotalMinor, 0);
    const expectedSubtotal = input.extracted?.subtotalMinor ?? invoice.subtotalMinor;
    const expectedTotal = input.extracted?.totalMinor ?? invoice.totalMinor;
    const issues: string[] = [];
    if (expectedSubtotal !== 0 && computedSubtotal !== expectedSubtotal) {
      issues.push(`Line sum ${computedSubtotal} does not equal stated subtotal ${expectedSubtotal}`);
    }
    if (expectedTotal !== 0 && expectedTotal < computedSubtotal) {
      issues.push(`Stated total ${expectedTotal} is less than line sum ${computedSubtotal}`);
    }

    const extraction = {
      status: issues.length ? "needs_review" : "extracted",
      method: input.extracted?.lines?.length ? "agent_document_extraction" : "stored_structured_record",
      extractedAt: new Date().toISOString(),
      lineCount: lines.length,
      computedSubtotalMinor: computedSubtotal,
      statedSubtotalMinor: expectedSubtotal,
      statedTotalMinor: expectedTotal,
      issues,
      lines,
    };

    await db
      .update(invoices)
      .set({ extraction, status: issues.length ? "needs_review" : "extracted", updatedAt: new Date() })
      .where(eq(invoices.id, invoice.id));

    await logEvent({
      orgId: org.orgId,
      runId,
      type: "tool_call",
      agentName: "cost-intelligence",
      toolName: "extractInvoiceData",
      summary: `Extracted ${lines.length} line(s) from ${invoice.number}${issues.length ? ` — ${issues.length} validation issue(s)` : ""}`,
      data: { invoiceId: invoice.id, issues, computedSubtotalMinor: computedSubtotal },
    });
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "cost-intelligence",
      action: "invoice.extracted",
      entityType: "invoice",
      entityId: invoice.id,
      data: { method: extraction.method, issues },
    });

    return { invoiceId: invoice.id, number: invoice.number, ...extraction };
  },
});