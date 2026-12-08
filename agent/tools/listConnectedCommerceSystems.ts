import { defineTool } from "eve/tools";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { commerceConnections } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "List the commerce systems connected to the current organization, their health, capabilities, and source-of-truth responsibilities.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const org = getOrgContext(ctx);
    const rows = await db
      .select()
      .from(commerceConnections)
      .where(eq(commerceConnections.orgId, org.orgId));
    return {
      systems: rows.map((row) => ({
        id: row.id,
        provider: row.provider,
        displayName: row.displayName,
        status: row.status,
        sourceOfTruthFor: row.isSourceOfTruthFor,
        capabilities: row.capabilities,
        lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
      })),
    };
  },
});