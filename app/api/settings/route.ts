import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { financialPolicies } from "@/lib/db/schema";
import { canWrite } from "@/lib/auth/core";
import { requireSession } from "@/lib/auth/server";
import { recordAudit } from "@/agent/lib/context";
import { revalidateOrg } from "@/lib/cache";

const schema = z.object({
  targetContributionMarginBps: z.number().int().min(0).max(9000),
  maxPriceChangeBps: z.number().int().min(0).max(10000),
  priceRounding: z.enum(["none", "up_to_cents", "up_to_whole", "psychological_99"]),
  costingMethod: z.enum(["weighted_average", "fifo", "landed_replacement"]),
});

export async function POST(request: Request) {
  const session = await requireSession();
  if (!canWrite(session.role)) {
    return NextResponse.json({ error: "Your role cannot change settings" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings", issues: parsed.error.issues }, { status: 400 });
  }
  await db
    .update(financialPolicies)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(financialPolicies.orgId, session.orgId));
  await recordAudit({
    orgId: session.orgId,
    actorType: "user",
    actorId: session.userId,
    action: "settings.updated",
    entityType: "financial_policy",
    data: parsed.data,
  });
  revalidateOrg(session.orgId);
  return NextResponse.json({ ok: true });
}