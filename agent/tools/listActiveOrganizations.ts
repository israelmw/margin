import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq, gt } from "drizzle-orm";
import { db } from "../../lib/db";
import { organizations } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description:
    "List active organizations for scheduled audits. Only available to scheduled app runs; interactive sessions see only their own organization.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const org = getOrgContext(ctx);
    if (!org.isSchedule) {
      return { organizations: [{ id: org.orgId }] };
    }
    const rows = await db
      .select({ id: organizations.id, name: organizations.name, isDemo: organizations.isDemo })
      .from(organizations)
      .where(
        and(
          eq(organizations.isDemo, true),
          gt(organizations.expiresAt, new Date()),
        ),
      )
      .limit(200);
    return { organizations: rows };
  },
});