import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "../../lib/db";
import { findings } from "../../lib/db/schema";
import { ensureRun, getOrgContext, logEvent } from "../lib/context";

export default defineTool({
  description:
    "Publish an evidence-backed profitability finding. Include the affected variant, severity, confidence, estimated financial impact and a recommended next action.",
  inputSchema: z.object({
    kind: z.string(),
    severity: z.enum(["low", "medium", "high", "critical"]),
    confidence: z.number().int().min(0).max(100),
    title: z.string().min(8),
    detail: z.string().min(12),
    variantId: z.string().optional(),
    impactMinor: z.number().int().nonnegative().default(0),
    impactCurrency: z.string().length(3).default("USD"),
    evidence: z.record(z.string(), z.unknown()).default({}),
    recommendedAction: z.string().optional(),
    orgId: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx, input.orgId);
    const runId = await ensureRun({ orgId: org.orgId, sessionId: org.rootSessionId });
    const [finding] = await db
      .insert(findings)
      .values({
        orgId: org.orgId,
        runId,
        variantId: input.variantId,
        kind: input.kind,
        severity: input.severity,
        confidence: input.confidence,
        title: input.title,
        detail: input.detail,
        impactMinor: input.impactMinor,
        impactCurrency: input.impactCurrency,
        evidence: input.evidence,
        recommendedAction: input.recommendedAction,
        status: "open",
      })
      .returning();
    await logEvent({
      orgId: org.orgId,
      runId,
      type: "finding",
      agentName: "profit-supervisor",
      toolName: "createFinding",
      summary: `${input.severity.toUpperCase()}: ${input.title}`,
      data: { findingId: finding.id, kind: input.kind, impactMinor: input.impactMinor },
    });
    return { findingId: finding.id, status: finding.status, createdAt: finding.createdAt.toISOString() };
  },
});