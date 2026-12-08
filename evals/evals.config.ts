import { config } from "dotenv";
import { defineEvalConfig } from "eve/evals";

export default defineEvalConfig({
  timeoutMs: 600000,
  maxConcurrency: 1,
  async setup() {
    config({ path: ".env.local" });
    const { db } = await import("../lib/db");
    const { appSessions, memberships, organizations, users } = await import("../lib/db/schema");
    const { createSessionToken } = await import("../lib/auth/core");
    const { DEMO_ORG_NAME, DEMO_ORG_SLUG, demoSessionExpiry } = await import("../lib/demo/constants");
    const { seedDemoOrganization } = await import("../lib/demo/seed");

    const suffix = `eval-${crypto.randomUUID().slice(0, 8)}`;
    const [org] = await db
      .insert(organizations)
      .values({
        name: `${DEMO_ORG_NAME} (eval)`,
        slug: `${DEMO_ORG_SLUG}-${suffix}`,
        baseCurrency: "USD",
        isDemo: true,
        demoSessionId: suffix,
        expiresAt: demoSessionExpiry(),
      })
      .returning();
    const [user] = await db
      .insert(users)
      .values({ email: `${suffix}@northstar.example`, name: "Eval Operator" })
      .returning();
    await db.insert(memberships).values({ orgId: org.id, userId: user.id, role: "owner" });
    const token = createSessionToken();
    await db.insert(appSessions).values({
      token,
      userId: user.id,
      orgId: org.id,
      role: "owner",
      expiresAt: demoSessionExpiry(),
    });
    const seeded = await seedDemoOrganization({ orgId: org.id, userId: user.id });
    return {
      token,
      orgId: org.id,
      userId: user.id,
      signatureVariantId: seeded.signatureVariantId,
      signatureInvoiceId: seeded.signatureInvoiceId,
    };
  },
  async teardown(context) {
    if (!context) return;
    const { db } = await import("../lib/db");
    const { organizations } = await import("../lib/db/schema");
    const { eq } = await import("drizzle-orm");
    await db.delete(organizations).where(eq(organizations.id, context.orgId));
  },
});
