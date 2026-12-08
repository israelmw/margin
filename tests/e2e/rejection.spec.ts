import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { expect, test } from "@playwright/test";
import { db } from "../../lib/db";
import { actionProposals, approvals, organizations } from "../../lib/db/schema";

config({ path: ".env.local" });

test("a rejected proposal is recorded and never executes", async ({ page }) => {
  const request = page.request;
  const start = await request.post("/api/demo/start", { headers: { "x-forwarded-for": "127.0.0.1" } });
  expect(start.ok()).toBeTruthy();
  const sessionResponse = await request.get("/api/session");
  const session = await sessionResponse.json();
  const orgId = session.organization.id as string;

  const [proposal] = await db
    .insert(actionProposals)
    .values({
      orgId,
      status: "pending",
      title: "Test rejection proposal",
      rationale: "Verify that rejected proposals never execute.",
      actions: [],
      payloadHash: "test-rejection-hash",
      expiresAt: new Date(Date.now() + 3600000),
    })
    .returning();

  const decision = await request.post(`/api/proposals/${proposal.id}/decide`, {
    data: { decision: "reject", reason: "Not authorized" },
  });
  expect(decision.ok()).toBeTruthy();
  const body = await decision.json();
  expect(body.status).toBe("rejected");

  const [stored] = await db.select().from(actionProposals).where(eq(actionProposals.id, proposal.id));
  expect(stored.status).toBe("rejected");
  const approvalRows = await db.select().from(approvals).where(eq(approvals.proposalId, proposal.id));
  expect(approvalRows[0]?.decision).toBe("rejected");

  await db.delete(organizations).where(eq(organizations.id, orgId));
  await page.goto("/");
});
