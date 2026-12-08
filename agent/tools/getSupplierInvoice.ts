import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  acquisitionExpenses,
  invoiceLines,
  invoices,
  suppliers,
} from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "Get a supplier invoice with lines, supplier, extraction status, duplicate links and associated acquisition expenses.",
  inputSchema: z.object({
    invoiceId: z.string().optional(),
    number: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    if (!input.invoiceId && !input.number) throw new Error("Provide invoiceId or number");
    const [row] = await db
      .select({ invoice: invoices, supplier: suppliers })
      .from(invoices)
      .leftJoin(suppliers, eq(invoices.supplierId, suppliers.id))
      .where(
        and(
          eq(invoices.orgId, org.orgId),
          input.invoiceId ? eq(invoices.id, input.invoiceId) : eq(invoices.number, input.number!),
        ),
      )
      .limit(1);
    if (!row) throw new Error("Invoice not found");
    const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, row.invoice.id));
    const expenses = await db
      .select()
      .from(acquisitionExpenses)
      .where(eq(acquisitionExpenses.invoiceId, row.invoice.id));
    return {
      invoice: {
        id: row.invoice.id,
        number: row.invoice.number,
        status: row.invoice.status,
        currency: row.invoice.currency,
        subtotalMinor: row.invoice.subtotalMinor,
        taxMinor: row.invoice.taxMinor,
        totalMinor: row.invoice.totalMinor,
        issuedAt: row.invoice.issuedAt?.toISOString() ?? null,
        source: row.invoice.source,
        contentHash: row.invoice.contentHash,
        duplicateOfInvoiceId: row.invoice.duplicateOfInvoiceId,
        extraction: row.invoice.extraction,
        supplier: row.supplier ? { id: row.supplier.id, name: row.supplier.name, country: row.supplier.country } : null,
      },
      lines: lines.map((line) => ({
        id: line.id,
        variantId: line.variantId,
        sku: line.sku,
        description: line.description,
        quantity: line.quantity,
        unitCostMinor: line.unitCostMinor,
        lineTotalMinor: line.lineTotalMinor,
        matchStatus: line.matchStatus,
        matchConfidence: line.matchConfidence,
        purchaseOrderLineId: line.purchaseOrderLineId,
        discrepancy: line.discrepancy,
      })),
      expenses: expenses.map((expense) => ({
        id: expense.id,
        kind: expense.kind,
        description: expense.description,
        amountMinor: expense.amountMinor,
        currency: expense.currency,
        recoverableTaxMinor: expense.recoverableTaxMinor,
        allocationMethod: expense.allocationMethod,
        sourceDocumentUrl: expense.sourceDocumentUrl,
      })),
    };
  },
});