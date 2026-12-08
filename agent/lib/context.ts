import { and, desc, eq, sql } from "drizzle-orm";
import type { ToolContext } from "eve/tools";
import { db } from "../../lib/db";
import { agentEvents, agentRuns, auditEvents } from "../../lib/db/schema";

export interface OrgContext {
  orgId: string;
  userId: string | null;
  role: string;
  sessionId: string;
  rootSessionId: string;
  isSchedule: boolean;
}

export function getOrgContext(ctx: ToolContext, explicitOrgId?: string): OrgContext {
  const auth = ctx.session.auth.current;
  const attributes = (auth?.attributes ?? {}) as Record<string, unknown>;
  const sessionOrg = typeof attributes.orgId === "string" ? attributes.orgId : null;
  const schedule = Boolean(ctx.session.schedule);
  const orgId = sessionOrg ?? (schedule ? explicitOrgId : null);
  if (!orgId) {
    throw new Error("No organization is associated with this session. Start a demo or sign in.");
  }
  if (sessionOrg && explicitOrgId && explicitOrgId !== sessionOrg) {
    throw new Error("Cross-organization access is not permitted");
  }
  return {
    orgId,
    userId: typeof attributes.userId === "string" ? attributes.userId : null,
    role: typeof attributes.role === "string" ? attributes.role : "viewer",
    sessionId: ctx.session.id,
    rootSessionId: ctx.session.parent?.rootSessionId ?? ctx.session.id,
    isSchedule: schedule,
  };
}

export async function ensureRun(input: {
  orgId: string;
  sessionId: string;
  kind?: string;
  title?: string;
  triggerType?: string;
  triggerRef?: string;
}): Promise<string> {
  const [existing] = await db
    .select()
    .from(agentRuns)
    .where(and(eq(agentRuns.orgId, input.orgId), eq(agentRuns.sessionId, input.sessionId)))
    .orderBy(desc(agentRuns.startedAt))
    .limit(1);
  if (existing) return existing.id;

  const [run] = await db
    .insert(agentRuns)
    .values({
      orgId: input.orgId,
      sessionId: input.sessionId,
      kind: input.kind ?? "investigation",
      status: "investigating",
      triggerType: input.triggerType ?? "manual",
      triggerRef: input.triggerRef,
      title: input.title ?? "Profitability investigation",
      startedAt: new Date(),
    })
    .returning();
  return run.id;
}

export async function setRunStatus(runId: string, status: string, summary?: string) {
  await db
    .update(agentRuns)
    .set({
      status,
      summary,
      finishedAt: ["completed", "failed", "cancelled"].includes(status) ? new Date() : undefined,
    })
    .where(eq(agentRuns.id, runId));
}

export async function logEvent(input: {
  orgId: string;
  runId: string;
  type: string;
  agentName?: string;
  toolName?: string;
  summary: string;
  data?: Record<string, unknown>;
  durationMs?: number;
}) {
  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${agentEvents.seq}), 0) + 1` })
    .from(agentEvents)
    .where(eq(agentEvents.runId, input.runId));
  await db.insert(agentEvents).values({
    orgId: input.orgId,
    runId: input.runId,
    seq: next,
    type: input.type,
    agentName: input.agentName ?? "profit-supervisor",
    toolName: input.toolName,
    summary: input.summary,
    data: input.data ?? {},
    durationMs: input.durationMs,
  });
}

export async function recordAudit(input: {
  orgId: string;
  actorType: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  data?: Record<string, unknown>;
}) {
  await db.insert(auditEvents).values({
    orgId: input.orgId,
    actorType: input.actorType,
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    data: input.data ?? {},
  });
}

export async function withRun<T>(
  ctx: ToolContext,
  toolName: string,
  input: { orgId?: string; agentName?: string },
  fn: (org: OrgContext, runId: string) => Promise<T>,
): Promise<T> {
  const org = getOrgContext(ctx, input.orgId);
  const runId = await ensureRun({
    orgId: org.orgId,
    sessionId: org.rootSessionId,
    title: "Profitability investigation",
  });
  const started = Date.now();
  try {
    const result = await fn(org, runId);
    return result;
  } finally {
    await logEvent({
      orgId: org.orgId,
      runId,
      type: "tool_call",
      agentName: input.agentName ?? "profit-supervisor",
      toolName,
      summary: `${toolName} completed`,
      durationMs: Date.now() - started,
    });
  }
}