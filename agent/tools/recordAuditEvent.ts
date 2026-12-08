import { defineTool } from "eve/tools";
import { z } from "zod";
import { getOrgContext, recordAudit } from "../lib/context";

export default defineTool({
  description: "Record a structured audit event for traceability.",
  inputSchema: z.object({
    action: z.string(),
    entityType: z.string(),
    entityId: z.string().optional(),
    data: z.record(z.string(), z.unknown()).default({}),
  }),
  async execute(input, ctx) {
    const org = getOrgContext(ctx);
    await recordAudit({
      orgId: org.orgId,
      actorType: "agent",
      actorId: "profit-supervisor",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      data: input.data,
    });
    return { recorded: true };
  },
});