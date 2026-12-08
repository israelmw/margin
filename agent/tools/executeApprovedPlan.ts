import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  actionExecutions,
  actionProposals,
  approvals,
  commerceConnections,
  externalMappings,
  verificationResults,
  variants,
} from "../../lib/db/schema";
import { getAdapterForConnection } from "../../lib/commerce/demo-erp";
import type { ProposedAction } from "./createActionProposal";
import { hashActions } from "./createActionProposal";
import { ensureRun, getOrgContext, logEvent, recordAudit, setRunStatus } from "../lib/context";

async function resolveExternalIds(input: {
  orgId: string;
  connectionId: string;
  variantId: string;
}): Promise<{
  provider: string;
  externalVariantId: string;
  externalProductId: string;
  externalInventoryItemId: string | null;
}> {
  const [connection] = await db
    .select()
    .from(commerceConnections)
    .where(
      and(
        eq(commerceConnections.orgId, input.orgId),
        eq(commerceConnections.id, input.connectionId),
      ),
    )
    .limit(1);
  if (!connection) throw new Error("Connection not found");

  if (
    connection.provider === "demo_erp" ||
    connection.provider === "csv" ||
    connection.config?.mode === "demo"
  ) {
    const [variant] = await db
      .select()
      .from(variants)
      .where(and(eq(variants.orgId, input.orgId), eq(variants.id, input.variantId)))
      .limit(1);
    if (!variant) throw new Error("Variant not found");
    return {
      provider: connection.provider,
      externalVariantId: variant.id,
      externalProductId: variant.productId,
      externalInventoryItemId: `erp_inv_${variant.id}`,
    };
  }

  const [mapping] = await db
    .select()
    .from(externalMappings)
    .where(
      and(
        eq(externalMappings.orgId, input.orgId),
        eq(externalMappings.connectionId, input.connectionId),
        eq(externalMappings.entityType, "variant"),
        eq(externalMappings.internalId, input.variantId),
      ),
    )
    .limit(1);
  if (!mapping) {
    throw new Error(`No verified external mapping for variant ${input.variantId} on ${connection.displayName}`);
  }
  return {
    provider: connection.provider,
    externalVariantId: mapping.externalId,
    externalProductId: mapping.externalSecondaryId ?? "",
    externalInventoryItemId: null,
  };
}

export default defineTool({
  description:
    "Execute a previously approved action proposal. Requires a valid approval for the exact payload hash. Performs adapter mutations, records executions, and verifies the external result. Never call without approval.",
  availableInSubagents: false,
  inputSchema: z.object({
    proposalId: z.string(),
    payloadHash: z.string(),
  }),
  approval: always(),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const [proposal] = await db
      .select()
      .from(actionProposals)
      .where(and(eq(actionProposals.orgId, org.orgId), eq(actionProposals.id, input.proposalId)))
      .limit(1);
    if (!proposal) throw new Error("Proposal not found");

    if (proposal.payloadHash !== input.payloadHash || hashActions(proposal.actions) !== input.payloadHash) {
      throw new Error("Payload hash mismatch. The approved action set does not match this request.");
    }
    if (proposal.expiresAt.getTime() < Date.now()) {
      throw new Error("Proposal has expired. Request a new approval.");
    }
    if (proposal.status === "executed") {
      throw new Error("Proposal was already executed. Duplicate execution is blocked.");
    }
    if (proposal.status !== "approved") {
      throw new Error(`Proposal is ${proposal.status}, not approved. Execution refused.`);
    }

    const [approval] = await db
      .select()
      .from(approvals)
      .where(
        and(
          eq(approvals.proposalId, proposal.id),
          eq(approvals.decision, "approved"),
          eq(approvals.payloadHash, input.payloadHash),
        ),
      )
      .limit(1);
    if (!approval) throw new Error("No matching approval record for this exact payload");

    const actions = proposal.actions as ProposedAction[];
    const results: Record<string, unknown>[] = [];
    let failures = 0;

    for (let index = 0; index < actions.length; index += 1) {
      const action = actions[index];
      const [execution] = await db
        .insert(actionExecutions)
        .values({
          orgId: org.orgId,
          proposalId: proposal.id,
          actionIndex: index,
          connectionId: action.connectionId,
          operation: action.type,
          request: action,
          status: "running",
          startedAt: new Date(),
        })
        .returning();

      try {
        const external = await resolveExternalIds({
          orgId: org.orgId,
          connectionId: action.connectionId,
          variantId: action.variantId,
        });
        const adapter = await getAdapterForConnection({
          orgId: org.orgId,
          connectionId: action.connectionId,
        });

        let mutation;
        if (action.type === "update_cost") {
          if (!adapter.updateProductCost) throw new Error("Provider does not support cost updates");
          let inventoryItemId = external.externalInventoryItemId;
          if (external.provider === "shopify" && !inventoryItemId) {
            const { ShopifyAdapter } = await import("../../lib/commerce/shopify");
            if (adapter instanceof ShopifyAdapter) {
              inventoryItemId = await adapter.getInventoryItemId(external.externalVariantId);
            }
          }
          mutation = await adapter.updateProductCost({
            connectionId: action.connectionId,
            externalVariantId: external.externalVariantId,
            externalInventoryItemId: inventoryItemId,
            newUnitCostMinor: action.newUnitCostMinor,
            currency: "USD",
            expectedCurrentCostMinor: action.expectedCurrentCostMinor ?? null,
            idempotencyKey: `${proposal.id}:${index}`,
          });
        } else {
          if (!adapter.updateSellingPrice) throw new Error("Provider does not support price updates");
          mutation = await adapter.updateSellingPrice({
            connectionId: action.connectionId,
            externalProductId: external.externalProductId,
            externalVariantId: external.externalVariantId,
            newPriceMinor: action.newPriceMinor,
            currency: "USD",
            expectedCurrentPriceMinor: action.expectedCurrentPriceMinor ?? null,
            idempotencyKey: `${proposal.id}:${index}`,
          });
        }

        await db
          .update(actionExecutions)
          .set({
            status: mutation.ok ? "succeeded" : "failed",
            response: mutation as unknown as Record<string, unknown>,
            externalId: mutation.externalId,
            error: mutation.error,
            finishedAt: new Date(),
          })
          .where(eq(actionExecutions.id, execution.id));

        // Independent read-after-write verification.
        let verified = false;
        let actual: Record<string, unknown> = {};
        if (action.type === "update_cost") {
          const cost = await adapter.getProductCost({
            connectionId: action.connectionId,
            externalVariantId: external.externalVariantId,
          });
          actual = { unitCostMinor: cost.unitCostMinor, currency: cost.currency };
          verified = mutation.ok && cost.unitCostMinor === action.newUnitCostMinor;
        } else if (adapter.getVariantPrice) {
          const price = await adapter.getVariantPrice({
            connectionId: action.connectionId,
            externalVariantId: external.externalVariantId,
          });
          actual = { priceMinor: price.priceMinor, currency: price.currency };
          verified = mutation.ok && price.priceMinor === action.newPriceMinor;
        }

        await db.insert(verificationResults).values({
          orgId: org.orgId,
          executionId: execution.id,
          proposalId: proposal.id,
          check: action.type === "update_cost" ? "external_cost_matches" : "external_price_matches",
          expected:
            action.type === "update_cost"
              ? { unitCostMinor: action.newUnitCostMinor }
              : { priceMinor: action.newPriceMinor },
          actual,
          passed: verified,
        });

        if (!mutation.ok || !verified) failures += 1;
        results.push({
          actionIndex: index,
          type: action.type,
          variantId: action.variantId,
          mutationOk: mutation.ok,
          verified,
          actual,
          error: mutation.error,
        });
      } catch (error) {
        failures += 1;
        const message = error instanceof Error ? error.message : "Unknown execution error";
        await db
          .update(actionExecutions)
          .set({ status: "failed", error: message, finishedAt: new Date() })
          .where(eq(actionExecutions.id, execution.id));
        results.push({ actionIndex: index, type: action.type, variantId: action.variantId, mutationOk: false, verified: false, error: message });
      }
    }

    const finalStatus = failures === 0 ? "executed" : failures === actions.length ? "failed" : "partially_failed";
    await db
      .update(actionProposals)
      .set({ status: finalStatus, updatedAt: new Date() })
      .where(eq(actionProposals.id, proposal.id));

    await logEvent({
      orgId: org.orgId,
      runId,
      type: "execution",
      agentName: "profit-supervisor",
      toolName: "executeApprovedPlan",
      summary: `Executed ${actions.length} action(s): ${actions.length - failures} verified, ${failures} failed`,
      data: { proposalId: proposal.id, finalStatus, results },
    });
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: "proposal.executed",
      entityType: "action_proposal",
      entityId: proposal.id,
      data: { finalStatus, failures, actionCount: actions.length },
    });
    if (failures === 0) {
      await setRunStatus(runId, "monitoring", "Approved actions executed and verified. Follow-up review scheduled.");
    }

    return {
      proposalId: proposal.id,
      status: finalStatus,
      actionCount: actions.length,
      failures,
      results,
    };
  },
});