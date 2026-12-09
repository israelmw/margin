import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { actionProposals, approvals } from "@/lib/db/schema";
import { canApprove } from "@/lib/auth/core";
import { requireSession } from "@/lib/auth/server";
import { recordAudit } from "@/agent/lib/context";
import { revalidateOrg } from "@/lib/cache";
import { resumeApproval } from "@/lib/agent/resume";

export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  if (!canApprove(session.role)) {
    return NextResponse.json({ error: "Your role cannot approve financial actions" }, { status: 403 });
  }
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { decision?: string; reason?: string };
  if (body.decision !== "approve" && body.decision !== "reject") {
    return NextResponse.json({ error: "decision must be approve or reject" }, { status: 400 });
  }

  const [proposal] = await db
    .select()
    .from(actionProposals)
    .where(and(eq(actionProposals.orgId, session.orgId), eq(actionProposals.id, id)))
    .limit(1);
  if (!proposal) return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
  if (proposal.status !== "pending") {
    return NextResponse.json({ error: `Proposal is already ${proposal.status}` }, { status: 409 });
  }
  if (proposal.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: "Proposal has expired" }, { status: 409 });
  }

  const decision = body.decision === "approve" ? "approved" : "rejected";
  await db
    .update(actionProposals)
    .set({
      status: decision,
      decidedAt: new Date(),
      decidedBy: session.userId,
      updatedAt: new Date(),
    })
    .where(eq(actionProposals.id, proposal.id));

  await db.insert(approvals).values({
    orgId: session.orgId,
    proposalId: proposal.id,
    approverId: session.userId,
    decision,
    reason: body.reason,
    payloadHash: proposal.payloadHash,
  });

  await recordAudit({
    orgId: session.orgId,
    actorType: "user",
    actorId: session.userId,
    action: `proposal.${decision}`,
    entityType: "action_proposal",
    entityId: proposal.id,
    data: { payloadHash: proposal.payloadHash, reason: body.reason },
  });

  revalidateOrg(session.orgId);

  // Resume the durable workflow from the server, so the approval does not depend
  // on the approving tab staying open.
  const resumed = proposal.sessionId
    ? await resumeApproval({
        origin: new URL(request.url).origin,
        cookie: request.headers.get("cookie") ?? "",
        sessionId: proposal.sessionId,
        proposalId: proposal.id,
        decision,
      })
    : { resumed: false, reason: "Proposal has no durable session" };

  return NextResponse.json({
    ok: true,
    proposalId: proposal.id,
    status: decision,
    sessionId: proposal.sessionId,
    payloadHash: proposal.payloadHash,
    resumed: resumed.resumed,
    resumeReason: resumed.reason,
  });
}