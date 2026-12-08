import { createHash } from "node:crypto";
import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import {
  actionProposals,
  commerceConnections,
  financialPolicies,
  variants,
} from "../../lib/db/schema";
import { applyBps } from "../../lib/finance/money";
import { ensureRun, getOrgContext, logEvent, recordAudit } from "../lib/context";

const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("update_cost"),
    variantId: z.string(),
    connectionId: z.string(),
    newUnitCostMinor: z.number().int().nonnegative(),
    expectedCurrentCostMinor: z.number().int().nonnegative().optional(),
  }),
  z.object({
    type: z.literal("update_price"),
    variantId: z.string(),
    connectionId: z.string(),
    newPriceMinor: z.number().int().nonnegative(),
    expectedCurrentPriceMinor: z.number().int().nonnegative().optional(),
  }),
]);

export type ProposedAction = z.infer<typeof actionSchema>;

export function hashActions(actions: unknown): string {
  return createHash("sha256").update(JSON.stringify(actions)).digest("hex");
}

export default defineTool({
  description:
    "Create an immutable action proposal for human approval. The proposal records exact before/after values and a payload hash. It does not execute anything.",
  inputSchema: z.object({
    title: z.string().min(8),
    rationale: z.string().min(12),
    findingId: z.string().optional(),
    actions: z.array(actionSchema).min(1).max(25),
    impactMinor: z.number().int().nonnegative().default(0),
    impactCurrency: z.string().length(3).default("USD"),
    expiresInHours: z.number().int().min(1).max(168).default(72),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const [policy] = await db
      .select()
      .from(financialPolicies)
      .where(eq(financialPolicies.orgId, org.orgId))
      .limit(1);

    const beforeAfter: Record<string, unknown>[] = [];
    for (const action of input.actions) {
      const [variant] = await db
        .select()
        .from(variants)
        .where(and(eq(variants.orgId, org.orgId), eq(variants.id, action.variantId)))
        .limit(1);
      if (!variant) throw new Error(`Variant ${action.variantId} not found`);
      const [connection] = await db
        .select()
        .from(commerceConnections)
        .where(
          and(
            eq(commerceConnections.orgId, org.orgId),
            eq(commerceConnections.id, action.connectionId),
          ),
        )
        .limit(1);
      if (!connection) throw new Error(`Connection ${action.connectionId} not found`);

      if (action.type === "update_cost") {
        beforeAfter.push({
          type: action.type,
          variantId: variant.id,
          sku: variant.sku,
          connectionId: connection.id,
          connectionName: connection.displayName,
          before: { unitCostMinor: variant.reportedCostMinor, currency: variant.currency },
          after: { unitCostMinor: action.newUnitCostMinor, currency: variant.currency },
        });
      } else {
        if (policy && variant.priceMinor > 0) {
          const maxChange = applyBps(variant.priceMinor, policy.maxPriceChangeBps);
          if (Math.abs(action.newPriceMinor - variant.priceMinor) > maxChange) {
            throw new Error(
              `Price change for ${variant.sku} exceeds the configured maximum of ${policy.maxPriceChangeBps / 100}%`,
            );
          }
        }
        beforeAfter.push({
          type: action.type,
          variantId: variant.id,
          sku: variant.sku,
          connectionId: connection.id,
          connectionName: connection.displayName,
          before: { priceMinor: variant.priceMinor, currency: variant.currency },
          after: { priceMinor: action.newPriceMinor, currency: variant.currency },
        });
      }
    }

    const payloadHash = hashActions(input.actions);
    const expiresAt = new Date(Date.now() + input.expiresInHours * 3600000);
    const [proposal] = await db
      .insert(actionProposals)
      .values({
        orgId: org.orgId,
        runId,
        findingId: input.findingId,
        sessionId: org.rootSessionId,
        status: "pending",
        title: input.title,
        rationale: input.rationale,
        actions: input.actions,
        payloadHash,
        beforeAfter: { actions: beforeAfter },
        impactMinor: input.impactMinor,
        impactCurrency: input.impactCurrency,
        expiresAt,
      })
      .returning();

    await logEvent({
      orgId: org.orgId,
      runId,
      type: "approval_requested",
      agentName: "profit-supervisor",
      toolName: "createActionProposal",
      summary: `Approval requested: ${input.title} (${input.actions.length} action(s))`,
      data: { proposalId: proposal.id, payloadHash, expiresAt: expiresAt.toISOString() },
    });
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: "proposal.created",
      entityType: "action_proposal",
      entityId: proposal.id,
      data: { payloadHash, actionCount: input.actions.length },
    });

    return {
      proposalId: proposal.id,
      status: proposal.status,
      payloadHash,
      expiresAt: expiresAt.toISOString(),
      beforeAfter,
      message: "Proposal created. Call executeApprovedPlan with this proposalId and payloadHash; the call will pause for human approval.",
    };
  },
});