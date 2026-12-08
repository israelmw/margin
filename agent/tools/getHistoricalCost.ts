import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { costSnapshots } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description: "Get historical supplier, landed, weighted-average and replacement cost snapshots for a variant.",
  inputSchema: z.object({ variantId: z.string(), limit: z.number().int().min(1).max(100).optional() }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const rows = await db
      .select()
      .from(costSnapshots)
      .where(and(eq(costSnapshots.orgId, org.orgId), eq(costSnapshots.variantId, input.variantId)))
      .orderBy(desc(costSnapshots.effectiveAt))
      .limit(input.limit ?? 25);
    return {
      variantId: input.variantId,
      snapshots: rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        unitCostMinor: row.unitCostMinor,
        currency: row.currency,
        quantity: row.quantity,
        effectiveAt: row.effectiveAt.toISOString(),
        sourceType: row.sourceType,
        sourceId: row.sourceId,
        note: row.note,
      })),
    };
  },
});