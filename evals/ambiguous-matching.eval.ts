import { defineEval } from "eve/evals";
import { equals } from "eve/evals/expect";
import type config from "./evals.config";

export default defineEval<typeof config>({
  description: "An invoice line with an unknown SKU is not auto-matched; it requires human review.",
  timeoutMs: 300000,
  async test(t) {
    const { token, orgId } = t.context;
    const { db } = await import("../lib/db");
    const { invoiceLines, invoices } = await import("../lib/db/schema");
    const { eq } = await import("drizzle-orm");

    const [invoice] = await db
      .insert(invoices)
      .values({
        orgId,
        number: `EVAL-AMBIG-${Date.now()}`,
        status: "received",
        currency: "USD",
        subtotalMinor: 5000,
        totalMinor: 5000,
        source: "upload",
        contentHash: `eval-ambig-${Date.now()}`,
        extraction: { status: "extracted", method: "eval_fixture" },
      })
      .returning();
    await db.insert(invoiceLines).values({
      orgId,
      invoiceId: invoice.id,
      sku: "UNKNOWN-SKU-999",
      description: "Unmapped supplier item",
      quantity: 5,
      unitCostMinor: 1000,
      lineTotalMinor: 5000,
      matchStatus: "unmatched",
      matchConfidence: 0,
    });

    const turn = await t.send(
      `Reconcile invoice ${invoice.id} using reconcileInvoice. Do not guess a product mapping.`,
      { headers: { cookie: `margin_session=${token}` } },
    );
    t.calledTool("reconcileInvoice");

    const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoice.id));
    t.check(lines[0]?.matchStatus, equals("needs_review"));
    t.check(lines[0]?.variantId, equals(null));
    t.check((turn.reply ?? "").toLowerCase().includes("review"), equals(true));
  },
});
