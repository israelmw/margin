import { defineTool } from "eve/tools";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { financialPolicies, organizations } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "Get the organization's currency, target contribution margin, costing method, price restrictions and approval policy.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const org = getOrgContext(ctx);
    const [organization] = await db.select().from(organizations).where(eq(organizations.id, org.orgId)).limit(1);
    const [policy] = await db
      .select()
      .from(financialPolicies)
      .where(eq(financialPolicies.orgId, org.orgId))
      .limit(1);
    return {
      organization: organization
        ? { id: organization.id, name: organization.name, baseCurrency: organization.baseCurrency }
        : null,
      policy: policy
        ? {
            targetContributionMarginBps: policy.targetContributionMarginBps,
            costingMethod: policy.costingMethod,
            priceRounding: policy.priceRounding,
            maxPriceChangeBps: policy.maxPriceChangeBps,
            minPriceChangeBps: policy.minPriceChangeBps,
            approvalThresholdMinor: policy.approvalThresholdMinor,
            allowedAutonomousActions: policy.allowedAutonomousActions,
            settings: policy.settings,
          }
        : null,
    };
  },
});