import { NextResponse } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { appSessions, memberships, organizations, users } from "@/lib/db/schema";
import { createSessionToken, sessionCookieHeader } from "@/lib/auth/core";
import {
  DEMO_ORG_NAME,
  DEMO_ORG_SLUG,
  DEMO_USER_EMAIL,
  DEMO_USER_NAME,
  demoSessionExpiry,
} from "@/lib/demo/constants";
import { seedDemoOrganization } from "@/lib/demo/seed";

export const maxDuration = 60;

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const windowStart = new Date(Date.now() - 60 * 60 * 1000);

  // Lightweight abuse control: cap demo tenants created per hour.
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(organizations)
    .where(and(eq(organizations.isDemo, true), gt(organizations.createdAt, windowStart)));
  if (count > 120) {
    return NextResponse.json(
      { error: "Demo capacity reached. Please try again shortly." },
      { status: 429 },
    );
  }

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
      settings: { createdFromIp: ip },
    })
    .returning();

  const [user] = await db
    .insert(users)
    .values({ email: `${suffix}@${DEMO_USER_EMAIL.split("@")[1]}`, name: DEMO_USER_NAME })
    .returning();

  await db.insert(memberships).values({ orgId: org.id, userId: user.id, role: "owner" });

  const token = createSessionToken();
  await db.insert(appSessions).values({
    token,
    userId: user.id,
    orgId: org.id,
    role: "owner",
    expiresAt,
  });

  const seeded = await seedDemoOrganization({ orgId: org.id, userId: user.id });

  const response = NextResponse.json({
    ok: true,
    orgId: org.id,
    signatureVariantId: seeded.signatureVariantId,
    signatureInvoiceId: seeded.signatureInvoiceId,
    expiresAt: expiresAt.toISOString(),
  });
  response.headers.set("set-cookie", sessionCookieHeader(token, expiresAt));
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.headers.set(
    "set-cookie",
    "margin_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
  );
  return response;
}