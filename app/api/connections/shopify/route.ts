import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { commerceConnections } from "@/lib/db/schema";
import { canWrite } from "@/lib/auth/core";
import { requireSession } from "@/lib/auth/server";
import { ShopifyAdapter, REQUIRED_SCOPES } from "@/lib/commerce/shopify";
import { encryptSecret } from "@/lib/security/encryption";
import { recordAudit } from "@/agent/lib/context";
import { revalidateOrg } from "@/lib/cache";

const bodySchema = z.object({
  shopDomain: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i, "Use the store's *.myshopify.com domain"),
  accessToken: z.string().trim().min(20, "Enter a valid Admin API access token"),
});

export async function POST(request: Request) {
  const session = await requireSession();
  if (!canWrite(session.role)) {
    return NextResponse.json({ error: "Your role cannot manage connections" }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid Shopify connection" },
      { status: 400 },
    );
  }

  const { shopDomain, accessToken } = parsed.data;
  const adapter = new ShopifyAdapter({
    orgId: session.orgId,
    connectionId: "pending",
    config: { shopDomain, accessToken },
  });
  const health = await adapter.validateConnection();
  if (!health.ok) {
    return NextResponse.json({ error: health.message }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(commerceConnections)
    .where(
      and(
        eq(commerceConnections.orgId, session.orgId),
        eq(commerceConnections.provider, "shopify"),
      ),
    )
    .limit(1);

  const values = {
    displayName: `Shopify · ${health.shopName ?? shopDomain}`,
    status: "connected",
    capabilities: adapter.getCapabilities() as unknown as Record<string, boolean>,
    config: {
      shopDomain,
      accessTokenEncrypted: encryptSecret(accessToken),
      apiVersion: "2026-10",
    },
    health: health as unknown as Record<string, unknown>,
    updatedAt: new Date(),
  };

  const [connection] = existing
    ? await db
        .update(commerceConnections)
        .set(values)
        .where(eq(commerceConnections.id, existing.id))
        .returning()
    : await db
        .insert(commerceConnections)
        .values({
          orgId: session.orgId,
          provider: "shopify",
          isSourceOfTruthFor: ["catalog", "pricing", "inventory"],
          ...values,
        })
        .returning();

  await recordAudit({
    orgId: session.orgId,
    actorType: "user",
    actorId: session.userId,
    action: "connection.shopify.connected",
    entityType: "commerce_connection",
    entityId: connection.id,
    data: { shopDomain, scopes: REQUIRED_SCOPES },
  });

  revalidateOrg(session.orgId);

  return NextResponse.json({
    ok: true,
    connectionId: connection.id,
    shopName: health.shopName,
    message: health.message,
  });
}
