import { NextResponse } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { Client } from "eve/client";
import { db } from "@/lib/db";
import { agentRuns, invoices } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/server";
import { recordAudit } from "@/agent/lib/context";

export const maxDuration = 60;

export async function POST(request: Request) {
  const session = await requireSession();
  const windowStart = new Date(Date.now() - 60 * 60 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(and(eq(agentRuns.orgId, session.orgId), gt(agentRuns.startedAt, windowStart)));
  if (count >= 30) {
    return NextResponse.json(
      { error: "Investigation limit reached for this workspace. Try again later." },
      { status: 429 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as { invoiceId?: string };
  if (!body.invoiceId) {
    return NextResponse.json({ error: "invoiceId is required" }, { status: 400 });
  }
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.orgId, session.orgId), eq(invoices.id, body.invoiceId)))
    .limit(1);
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  const origin = new URL(request.url).origin;
  const client = new Client({
    baseUrl: origin,
    headers: { cookie: request.headers.get("cookie") ?? "" },
  });

  const message = `Investigate supplier invoice ${invoice.number} (invoiceId: ${invoice.id}).

Follow the golden path:
1. Read the invoice and delegate extraction, product matching, PO reconciliation and landed-cost calculation to cost-intelligence.
2. Verify contribution economics for affected variants with margin-guardian.
3. If margin is below target, ask pricing-strategist for a required-price recommendation.
4. Publish evidence-backed findings.
5. Create one exact action proposal covering the cost reconciliation and any justified price change.
6. Call executeApprovedPlan with the proposal id and payload hash, then wait for my decision.

Do not execute any mutation without approval.`;

  const { session: agentSession } = await client.sessions.create({ message });
  const agentSessionId = agentSession.id;

  await recordAudit({
    orgId: session.orgId,
    actorType: "user",
    actorId: session.userId,
    action: "investigation.started",
    entityType: "invoice",
    entityId: invoice.id,
    data: { sessionId: agentSessionId, invoiceNumber: invoice.number },
  });

  return NextResponse.json({ sessionId: agentSessionId, invoiceId: invoice.id });
}