import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appSessions, memberships, organizations } from "@/lib/db/schema";
import { createSessionToken, sessionCookieHeader } from "@/lib/auth/core";
import { requireSession } from "@/lib/auth/server";
import { DEMO_ORG_NAME, DEMO_ORG_SLUG, demoSessionExpiry } from "@/lib/demo/constants";
import { resetOrganization, seedDemoOrganization } from "@/lib/demo/seed";

export const maxDuration = 60;

export async function POST() {
  const session = await requireSession();
  if (!session.isDemo) {
    return NextResponse.json({ error: "Only demo workspaces can be reset" }, { status: 403 });
  }

  await resetOrganization(session.orgId);

  const expiresAt = demoSessionExpiry();
  const suffix = crypto.randomUUID().slice(0, 8);
  const [org] = await db
    .insert(organizations)
    .values({
      name: DEMO_ORG_NAME,
      slug: `${DEMO_ORG_SLUG}-${suffix}`,
      baseCurrency: "USD",
      isDemo: true,
      demoSessionId: suffix,
      expiresAt,
      settings: { demo: true, resetFrom: session.orgId },
    })
    .returning();

  await db.insert(memberships).values({ orgId: org.id, userId: session.userId, role: "owner" });
  const token = createSessionToken();
  await db.insert(appSessions).values({
    token,
    userId: session.userId,
    orgId: org.id,
    role: "owner",
    expiresAt,
  });
  await seedDemoOrganization({ orgId: org.id, userId: session.userId });

  const response = NextResponse.json({ ok: true, orgId: org.id });
  response.headers.set("set-cookie", sessionCookieHeader(token, expiresAt));
  return response;
}
