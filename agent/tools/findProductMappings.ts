import { defineTool } from "eve/tools";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../../lib/db";
import { externalMappings } from "../../lib/db/schema";
import { getOrgContext } from "../lib/context";

export default defineTool({
  description:
    "Find explicit cross-platform product mappings. Never assume two records are the same product just because SKU strings match; check confidence and verification.",
  inputSchema: z.object({
    internalId: z.string().optional(),
    externalId: z.string().optional(),
    externalSku: z.string().optional(),
    connectionId: z.string().optional(),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    const conditions = [eq(externalMappings.orgId, org.orgId)];
    if (input.internalId) conditions.push(eq(externalMappings.internalId, input.internalId));
    if (input.externalId) conditions.push(eq(externalMappings.externalId, input.externalId));
    if (input.externalSku) conditions.push(eq(externalMappings.externalSku, input.externalSku));
    if (input.connectionId) conditions.push(eq(externalMappings.connectionId, input.connectionId));
    const rows = await db.select().from(externalMappings).where(and(...conditions)).limit(50);
    return {
      mappings: rows.map((row) => ({
        id: row.id,
        connectionId: row.connectionId,
        entityType: row.entityType,
        internalId: row.internalId,
        externalId: row.externalId,
        externalSecondaryId: row.externalSecondaryId,
        externalSku: row.externalSku,
        confidence: row.confidence,
        isVerified: row.isVerified,
        origin: row.origin,
      })),
      note:
        rows.length === 0
          ? "No explicit mapping exists. Do not auto-match on SKU alone; request human review."
          : undefined,
    };
  },
});