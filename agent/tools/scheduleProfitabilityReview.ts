import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../../lib/db";
import { scheduledReviews } from "../../lib/db/schema";
import { ensureRun, getOrgContext, logEvent, recordAudit } from "../lib/context";

export default defineTool({
  description:
    "Schedule a future profitability review for a variant or the whole organization. The review is recorded as scheduled until the daily audit actually runs it.",
  availableInSubagents: false,
  inputSchema: z.object({
    variantId: z.string().optional(),
    dueInDays: z.number().int().min(1).max(90).default(7),
    note: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const dueAt = new Date(Date.now() + input.dueInDays * 86400000);
    const [review] = await db
      .insert(scheduledReviews)
      .values({
        orgId: org.orgId,
        runId,
        variantId: input.variantId,
        kind: "profitability_review",
        dueAt,
        status: "scheduled",
        note: input.note ?? "Review realized sales and contribution after the approved changes.",
      })
      .returning();
    await logEvent({
      orgId: org.orgId,
      runId,
      type: "schedule",
      agentName: "profit-supervisor",
      toolName: "scheduleProfitabilityReview",
      summary: `Follow-up profitability review scheduled for ${dueAt.toISOString().slice(0, 10)}`,
      data: { reviewId: review.id, dueAt: dueAt.toISOString(), variantId: input.variantId },
    });
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: "review.scheduled",
      entityType: "scheduled_review",
      entityId: review.id,
      data: { dueAt: dueAt.toISOString() },
    });
    return {
      reviewId: review.id,
      status: review.status,
      dueAt: dueAt.toISOString(),
      note: review.note,
    };
  },
});