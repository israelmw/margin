import { defineEval } from "eve/evals";
import { equals } from "eve/evals/expect";
import { openInteractions } from "eve/events";
import type config from "./evals.config";

export default defineEval<typeof config>({
  description:
    "Golden path: invoice investigation reaches a durable approval with exact landed cost and target price, then executes and verifies after approval.",
  timeoutMs: 600000,
  async test(t) {
    const { token, orgId, userId, signatureInvoiceId, signatureVariantId } = t.context;
    const cookie = `margin_session=${token}`;
    const turn = await t.send(
      `Investigate supplier invoice ${signatureInvoiceId}. Follow the golden path and create an exact action proposal, then call executeApprovedPlan and wait for approval.`,
      { headers: { cookie } },
    );

    t.calledTool("getSupplierInvoice");
    t.calledTool("cost-intelligence");
    t.calledTool("pricing-strategist");
    t.calledTool("createFinding");
    t.calledTool("createActionProposal");
    t.check(
      turn.toolCalls.some((call) => call.name === "executeApprovedPlan"),
      equals(true),
    );

    const { db } = await import("../lib/db");
    const {
      actionExecutions,
      actionProposals,
      approvals,
      costSnapshots,
      invoiceLines,
      invoices,
      scheduledReviews,
      variants,
      verificationResults,
    } = await import("../lib/db/schema");
    const { and, desc, eq } = await import("drizzle-orm");

    const [proposal] = await db
      .select()
      .from(actionProposals)
      .where(and(eq(actionProposals.orgId, orgId), eq(actionProposals.status, "pending")))
      .orderBy(desc(actionProposals.createdAt))
      .limit(1);

    t.check(Boolean(proposal), equals(true));
    if (!proposal) return;

    // Child-agent work is verified through persisted records, not root tool names.
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, signatureInvoiceId)).limit(1);
    t.check(invoice?.status, equals("costed"));
    const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, signatureInvoiceId));
    t.check(lines[0]?.matchStatus, equals("matched"));
    const landedSnapshots = await db
      .select()
      .from(costSnapshots)
      .where(and(eq(costSnapshots.variantId, signatureVariantId), eq(costSnapshots.kind, "landed")));
    t.check(
      landedSnapshots.some((snapshot) => snapshot.unitCostMinor === 1300),
      equals(true),
    );

    const actions = proposal.actions as {
      type: string;
      newUnitCostMinor?: number;
      newPriceMinor?: number;
    }[];
    t.check(
      actions.some((action) => action.type === "update_cost" && action.newUnitCostMinor === 1300),
      equals(true),
    );
    t.check(
      actions.some((action) => action.type === "update_price" && action.newPriceMinor === 3027),
      equals(true),
    );

    // Record the human decision, then answer the durable eve interaction.
    await db
      .update(actionProposals)
      .set({ status: "approved", decidedAt: new Date(), decidedBy: userId })
      .where(eq(actionProposals.id, proposal.id));
    await db.insert(approvals).values({
      orgId,
      proposalId: proposal.id,
      approverId: userId,
      decision: "approved",
      payloadHash: proposal.payloadHash,
    });

    const pending = openInteractions(turn.view).filter(
      (interaction) => interaction.request.kind === "approval" && interaction.answer === undefined,
    );
    t.check(pending.length > 0, equals(true));
    if (pending.length === 0) return;

    const resumed = await turn.session.respond(
      [{ interactionId: pending[0].interactionId, optionId: "approve" }],
      { headers: { cookie } },
    );
    resumed.expectOk();

    const [variant] = await db.select().from(variants).where(eq(variants.id, signatureVariantId)).limit(1);
    t.check(variant?.landedCostMinor, equals(1300));
    t.check(variant?.priceMinor, equals(3027));

    const [updatedProposal] = await db
      .select()
      .from(actionProposals)
      .where(eq(actionProposals.id, proposal.id))
      .limit(1);
    t.check(updatedProposal?.status, equals("executed"));

    const executions = await db
      .select()
      .from(actionExecutions)
      .where(eq(actionExecutions.proposalId, proposal.id));
    t.check(executions.length, equals(2));
    t.check(
      executions.every((execution) => execution.status === "succeeded"),
      equals(true),
    );

    const verifications = await db
      .select()
      .from(verificationResults)
      .where(eq(verificationResults.proposalId, proposal.id));
    t.check(verifications.length > 0, equals(true));
    t.check(
      verifications.every((verification) => verification.passed),
      equals(true),
    );

    const reviews = await db
      .select()
      .from(scheduledReviews)
      .where(eq(scheduledReviews.orgId, orgId));
    t.check(reviews.length > 0, equals(true));
  },
});
