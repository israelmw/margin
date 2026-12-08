import { config } from "dotenv";
config({ path: ".env.local" });

const { db } = await import("../lib/db");
const { memberships, organizations, users } = await import("../lib/db/schema");
const { seedDemoOrganization } = await import("../lib/demo/seed");
const { DEMO_ORG_NAME, DEMO_ORG_SLUG, DEMO_USER_EMAIL, DEMO_USER_NAME } = await import(
  "../lib/demo/constants"
);
const { getSignatureEconomics } = await import("../lib/demo/seed");

const suffix = crypto.randomUUID().slice(0, 8);
const [org] = await db
  .insert(organizations)
  .values({
    name: DEMO_ORG_NAME,
    slug: `${DEMO_ORG_SLUG}-${suffix}`,
    baseCurrency: "USD",
    isDemo: true,
    demoSessionId: suffix,
    expiresAt: new Date(Date.now() + 24 * 3600000),
  })
  .returning();
const [user] = await db
  .insert(users)
  .values({ email: `${suffix}@northstar.example`, name: DEMO_USER_NAME })
  .returning();
await db.insert(memberships).values({ orgId: org.id, userId: user.id, role: "owner" });

const started = Date.now();
const result = await seedDemoOrganization({ orgId: org.id, userId: user.id });
const economics = await getSignatureEconomics();
console.log(
  JSON.stringify(
    {
      orgId: org.id,
      userId: user.id,
      email: `${suffix}@northstar.example`,
      counts: result.counts,
      signature: {
        price: economics.listPriceMinor,
        reportedGrossMarginBps: economics.reportedGrossMarginBps,
        landedCost: economics.landedCostMinor,
        contributionProfit: economics.contributionProfitMinor,
        contributionMarginBps: economics.contributionMarginBps,
      },
      durationMs: Date.now() - started,
    },
    null,
    2,
  ),
);
process.exit(0);
