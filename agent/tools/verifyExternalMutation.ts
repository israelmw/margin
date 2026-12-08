import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { actionExecutions, actionProposals, verificationResults } from "../../lib/db/schema";
import { getAdapterForConnection } from "../../lib/commerce/demo-erp";
import { ensureRun, getOrgContext, logEvent } from "../lib/context";

export default defineTool({
  description:
    "Re-read the external commerce system and verify that executed mutations match the approved proposal. Writes verification results; never reports success without evidence.",
  availableInSubagents: false,
  inputSchema: z.object({ proposalId: z.string() }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const [proposal] = await db
      .select()
      .from(actionProposals)
      .where(and(eq(actionProposals.orgId, org.orgId), eq(actionProposals.id, input.proposalId)))
      .limit(1);
    if (!proposal) throw new Error("Proposal not found");
    const executions = await db
      .select()
      .from(actionExecutions)
      .where(eq(actionExecutions.proposalId, proposal.id));

    const checks: Record<string, unknown>[] = [];
    for (const execution of executions) {
      if (execution.status !== "succeeded" || !execution.connectionId) continue;
      const adapter = await getAdapterForConnection({
        orgId: org.orgId,
        connectionId: execution.connectionId,
      });
      const request = execution.request as { variantId?: string; newUnitCostMinor?: number; newPriceMinor?: number };
      const externalVariantId = execution.externalId ?? request.variantId;
      if (execution.operation === "update_cost" && externalVariantId) {
        const cost = await adapter.getProductCost({
          connectionId: execution.connectionId,
          externalVariantId,
        });
        const passed = cost.unitCostMinor === request.newUnitCostMinor;
        await db.insert(verificationResults).values({
          orgId: org.orgId,
          executionId: execution.id,
          proposalId: proposal.id,
          check: "external_cost_matches",
          expected: { unitCostMinor: request.newUnitCostMinor },
          actual: { unitCostMinor: cost.unitCostMinor },
          passed,
        });
        checks.push({ executionId: execution.id, check: "external_cost_matches", passed, actual: cost.unitCostMinor });
      } else if (execution.operation === "update_price" && externalVariantId && adapter.getVariantPrice) {
        const price = await adapter.getVariantPrice({
          connectionId: execution.connectionId,
          externalVariantId,
        });
        const passed = price.priceMinor === request.newPriceMinor;
        await db.insert(verificationResults).values({
          orgId: org.orgId,
          executionId: execution.id,
          proposalId: proposal.id,
          check: "external_price_matches",
          expected: { priceMinor: request.newPriceMinor },
          actual: { priceMinor: price.priceMinor },
          passed,
        });
        checks.push({ executionId: execution.id, check: "external_price_matches", passed, actual: price.priceMinor });
      }
    }

    const allPassed = checks.length > 0 && checks.every((check) => check.passed === true);
    await logEvent({
      orgId: org.orgId,
      runId,
      type: "verification",
      agentName: "profit-supervisor",
      toolName: "verifyExternalMutation",
      summary: `Verification ${allPassed ? "passed" : "failed"} for ${checks.length} mutation(s)`,
      data: { proposalId: proposal.id, checks },
    });
    return { proposalId: proposal.id, allPassed, checks };
  },
});