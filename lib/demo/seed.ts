import { eq } from "drizzle-orm";
import { db } from "../db";
import {
  acquisitionExpenses,
  agentEvents,
  agentRuns,
  channelPrices,
  commerceConnections,
  costSnapshots,
  externalMappings,
  financialPolicies,
  findings,
  inventoryBalances,
  inventoryLocations,
  invoiceLines,
  invoices,
  marginSnapshots,
  orderLines,
  orders,
  organizations,
  products,
  purchaseOrderLines,
  purchaseOrders,
  refunds,
  suppliers,
  variableExpenses,
  variants,
} from "../db/schema";
import { calculatePeriodProfitability, calculateUnitEconomics } from "../finance/margin";
import {
  DEMO_NOW,
  DEMO_ORDER_DAYS,
  DEMO_ORG_NAME,
  DEMO_PRODUCT_COUNT,
  SIGNATURE_ECONOMICS,
  SIGNATURE_INVOICE_NUMBER,
  SIGNATURE_PO_NUMBER,
  SIGNATURE_PRODUCT_SKU,
  SIGNATURE_SKU,
} from "./constants";

function mulberry32(seed: number) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(20261208);
const randInt = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min;
const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)];
const chance = (probability: number) => random() < probability;

const PRODUCT_NAMES = [
  "Summit Insulated Bottle",
  "Ridgeline Daypack",
  "Northstar Merino Crew",
  "Trailhead Camp Mug",
  "Glacier Shell Jacket",
  "Basecamp Duffel",
  "Alpine Trekking Poles",
  "Solstice Headlamp",
  "Cedarwood Camp Chair",
  "Riverstone Water Filter",
  "Tundra Sleeping Bag",
  "Ember Camp Stove",
  "Wayfinder Compass",
  "Cloudbreak Rain Pant",
  "Ironwood Cutting Board",
  "Driftwood Picnic Set",
  "Nightfall Lantern",
  "Stonebridge Cooler",
  "Wildflower Daypack",
  "Frostline Beanie",
];

const SUPPLIER_INCREASE_INDEXES = new Set([3, 9, 14, 21, 27, 33, 41, 48, 55, 62, 70, 78, 86, 95]);
const MISSING_LANDED_INDEXES = new Set([5, 19, 37, 58, 73, 89, 104, 112]);

export async function resetOrganization(orgId: string) {
  await db.delete(organizations).where(eq(organizations.id, orgId));
}

export async function seedDemoOrganization(input: { orgId: string; userId: string }) {
  const { orgId } = input;

  await db
    .update(organizations)
    .set({ name: DEMO_ORG_NAME, settings: { demo: true, seededAt: DEMO_NOW.toISOString() } })
    .where(eq(organizations.id, orgId));

  const [erpConnection] = await db
    .insert(commerceConnections)
    .values({
      orgId,
      provider: "demo_erp",
      displayName: "Northstar ERP (reference implementation)",
      status: "connected",
      isSourceOfTruthFor: ["purchasing", "inventory", "accounting_cost"],
      capabilities: {
        products: true,
        purchaseOrders: true,
        supplierInvoices: true,
        inventory: true,
        updateProductCost: true,
      },
      config: { mode: "reference", note: "Persistent demo ERP. Not a third-party service." },
      health: { ok: true, message: "Reference ERP is available." },
      lastSyncAt: DEMO_NOW,
    })
    .returning();

  const [shopifyConnection] = await db
    .insert(commerceConnections)
    .values({
      orgId,
      provider: "shopify",
      displayName: "Northstar Supply — Shopify storefront (demo data)",
      status: "demo",
      isSourceOfTruthFor: ["catalog", "pricing"],
      capabilities: { products: true, inventory: true, salesOrders: true, updateSellingPrice: true },
      config: {
        mode: "demo",
        note: "Simulated storefront records for the public demo. No Shopify store is connected.",
      },
      health: { ok: true, message: "Demo storefront data. No live Shopify connection." },
      lastSyncAt: DEMO_NOW,
    })
    .returning();

  await db.insert(financialPolicies).values({
    orgId,
    targetContributionMarginBps: SIGNATURE_ECONOMICS.targetContributionMarginBps,
    costingMethod: "weighted_average",
    priceRounding: "up_to_cents",
    maxPriceChangeBps: 2500,
    minPriceChangeBps: 0,
    approvalThresholdMinor: 0,
    allowedAutonomousActions: [],
    settings: {
      paymentFeeBps: 290,
      paymentFixedMinor: 30,
      defaultShippingSubsidyMinor: 350,
      defaultReturnCostMinor: 150,
      advertisingBps: 800,
      approvalRequiredFor: ["update_cost", "update_price"],
    },
  });

  const supplierRows = await db
    .insert(suppliers)
    .values([
      {
        orgId,
        name: "Porto Drinkware Lda.",
        email: "accounts@porto-drinkware.example",
        country: "Portugal",
        currency: "EUR",
        externalId: "SUP-PORTO",
      },
      {
        orgId,
        name: "Shenzhen Peak Electronics",
        email: "sales@shenzhen-peak.example",
        country: "China",
        currency: "USD",
        externalId: "SUP-PEAK",
      },
      {
        orgId,
        name: "Atacama Textiles",
        email: "billing@atacama-textiles.example",
        country: "Peru",
        currency: "USD",
        externalId: "SUP-ATACAMA",
      },
      {
        orgId,
        name: "Great Lakes Plastics",
        email: "orders@great-lakes-plastics.example",
        country: "United States",
        currency: "USD",
        externalId: "SUP-GREATLAKES",
      },
    ])
    .returning();
  const [porto, peak, atacama, greatLakes] = supplierRows;

  const [reno, columbus] = await db
    .insert(inventoryLocations)
    .values([
      { orgId, connectionId: erpConnection.id, externalId: "LOC-RNO", name: "Reno Fulfillment Center", kind: "warehouse" },
      { orgId, connectionId: erpConnection.id, externalId: "LOC-CMH", name: "Columbus 3PL", kind: "3pl" },
    ])
    .returning();

  const productValues: (typeof products.$inferInsert)[] = [];
  const variantValues: (typeof variants.$inferInsert)[] = [];
  const variantMeta: {
    id: string;
    productId: string;
    sku: string;
    title: string;
    priceMinor: number;
    reportedCostMinor: number;
    landedCostMinor: number;
    weightGrams: number;
    index: number;
  }[] = [];

  const signatureVariantId = crypto.randomUUID();
  const signatureProductId = crypto.randomUUID();

  for (let index = 0; index < DEMO_PRODUCT_COUNT; index += 1) {
    const isSignature = index === 0;
    const productId = isSignature ? signatureProductId : crypto.randomUUID();
    const variantId = isSignature ? signatureVariantId : crypto.randomUUID();
    const baseName = PRODUCT_NAMES[index % PRODUCT_NAMES.length];
    const edition = Math.floor(index / PRODUCT_NAMES.length) + 1;
    const title = isSignature
      ? "Summit Insulated Bottle — 25 oz"
      : `${baseName} ${edition > 1 ? `Mk ${edition}` : ""}`.trim();
    const sku = isSignature ? SIGNATURE_SKU : `NS-${String(index + 1).padStart(4, "0")}`;
    const priceMinor = isSignature ? SIGNATURE_ECONOMICS.priceMinor : randInt(18, 180) * 100;
    const costRatio = isSignature ? 0.4 : randInt(30, 72) / 100;
    const reportedCostMinor = isSignature
      ? SIGNATURE_ECONOMICS.reportedCostMinor
      : Math.round((priceMinor * costRatio) / 10) * 10;
    const landedCostMinor = isSignature
      ? SIGNATURE_ECONOMICS.reportedCostMinor
      : MISSING_LANDED_INDEXES.has(index)
        ? reportedCostMinor
        : Math.round((reportedCostMinor * randInt(105, 128)) / 100 / 10) * 10;
    const weightGrams = isSignature ? 340 : randInt(120, 2400);

    productValues.push({
      id: productId,
      orgId,
      sku: isSignature ? SIGNATURE_PRODUCT_SKU : `PRD-${String(index + 1).padStart(4, "0")}`,
      title,
      description: isSignature
        ? "Double-wall vacuum insulated bottle. Signature profitability investigation product."
        : `${title} built for modern outdoor retail.`,
      status: "active",
      tags: isSignature ? ["signature", "drinkware"] : [pick(["drinkware", "apparel", "camp", "electronics"])],
    });

    variantValues.push({
      id: variantId,
      orgId,
      productId,
      sku,
      title: "Default",
      barcode: `00${String(100000 + index)}`,
      currency: "USD",
      priceMinor,
      reportedCostMinor,
      landedCostMinor,
      weightGrams,
    });

    variantMeta.push({
      id: variantId,
      productId,
      sku,
      title,
      priceMinor,
      reportedCostMinor,
      landedCostMinor,
      weightGrams,
      index,
    });
  }

  await db.insert(products).values(productValues);
  await db.insert(variants).values(variantValues);

  // Cross-platform mappings. SKU matches are explicit records, never assumed.
  await db.insert(externalMappings).values(
    variantMeta.flatMap((variant) => [
      {
        orgId,
        connectionId: erpConnection.id,
        entityType: "variant",
        internalId: variant.id,
        externalId: variant.id,
        externalSku: variant.sku,
        confidence: 100,
        isVerified: true,
        origin: "sync",
      },
      {
        orgId,
        connectionId: shopifyConnection.id,
        entityType: "variant",
        internalId: variant.id,
        externalId: `gid://shopify/ProductVariant/${9100000000000 + variant.index}`,
        externalSecondaryId: `gid://shopify/Product/${8100000000000 + variant.index}`,
        externalSku: variant.sku,
        confidence: variant.index % 17 === 0 ? 72 : 100,
        isVerified: variant.index % 17 !== 0,
        origin: variant.index % 17 === 0 ? "sku_suggestion" : "sync",
      },
    ]),
  );

  await db.insert(inventoryBalances).values(
    variantMeta.flatMap((variant) => {
      const renoQty = randInt(12, 240);
      const columbusQty = randInt(0, 120);
      return [
        {
          orgId,
          variantId: variant.id,
          locationId: reno.id,
          onHand: renoQty,
          available: Math.max(0, renoQty - randInt(0, 8)),
        },
        {
          orgId,
          variantId: variant.id,
          locationId: columbus.id,
          onHand: columbusQty,
          available: columbusQty,
        },
      ];
    }),
  );

  // Channel prices, including a deliberate POS mismatch for one product.
  await db.insert(channelPrices).values(
    variantMeta.flatMap((variant) => {
      const posPrice = variant.index === 17 ? variant.priceMinor - 500 : variant.priceMinor;
      return [
        {
          orgId,
          variantId: variant.id,
          connectionId: shopifyConnection.id,
          channel: "online_store",
          priceMinor: variant.priceMinor,
          currency: "USD",
          observedAt: DEMO_NOW,
        },
        {
          orgId,
          variantId: variant.id,
          connectionId: shopifyConnection.id,
          channel: "pos",
          priceMinor: posPrice,
          currency: "USD",
          observedAt: DEMO_NOW,
        },
        {
          orgId,
          variantId: variant.id,
          connectionId: erpConnection.id,
          channel: "wholesale",
          priceMinor: Math.round(variant.priceMinor * 0.8),
          currency: "USD",
          observedAt: DEMO_NOW,
        },
      ];
    }),
  );

  await db.insert(variableExpenses).values(
    variantMeta.flatMap((variant) => {
      const isSignature = variant.index === 0;
      const shipping = isSignature ? SIGNATURE_ECONOMICS.shippingMinor : randInt(0, 8) * 100;
      const advertising = isSignature
        ? SIGNATURE_ECONOMICS.advertisingMinor
        : Math.round((variant.priceMinor * randInt(5, 14)) / 100 / 10) * 10;
      const returns = isSignature ? SIGNATURE_ECONOMICS.returnsMinor : randInt(0, 3) * 100;
      return [
        {
          orgId,
          variantId: variant.id,
          kind: "payment_fee",
          amountMinor: isSignature ? 0 : 30,
          percentBps: isSignature ? SIGNATURE_ECONOMICS.paymentFeeBps : 290,
          currency: "USD",
          source: "policy",
          note: "Processor fee on net sales",
        },
        {
          orgId,
          variantId: variant.id,
          kind: "shipping_subsidy",
          amountMinor: shipping,
          percentBps: 0,
          currency: "USD",
          source: isSignature ? "invoice_estimate" : "policy",
          note: "Merchant-paid customer shipping",
        },
        {
          orgId,
          variantId: variant.id,
          kind: "advertising",
          amountMinor: advertising,
          percentBps: 0,
          currency: "USD",
          source: "estimate",
          note: "Attributed acquisition cost; estimate, not an accounting fact",
        },
        {
          orgId,
          variantId: variant.id,
          kind: "returns",
          amountMinor: returns,
          percentBps: 0,
          currency: "USD",
          source: "estimate",
          note: "Expected return handling cost; estimate",
        },
      ];
    }),
  );

  // Purchase orders.
  const [signaturePo] = await db
    .insert(purchaseOrders)
    .values({
      orgId,
      supplierId: porto.id,
      connectionId: erpConnection.id,
      externalId: "PO-2401",
      number: SIGNATURE_PO_NUMBER,
      status: "received",
      currency: "USD",
      orderedAt: new Date("2026-10-22T09:00:00Z"),
      expectedAt: new Date("2026-11-12T09:00:00Z"),
    })
    .returning();

  await db.insert(purchaseOrderLines).values({
    orgId,
    purchaseOrderId: signaturePo.id,
    variantId: signatureVariantId,
    sku: SIGNATURE_SKU,
    description: "Summit Insulated Bottle — 25 oz",
    quantity: SIGNATURE_ECONOMICS.quantity,
    unitCostMinor: SIGNATURE_ECONOMICS.reportedCostMinor,
  });

  const increaseVariants = variantMeta.filter((variant) => SUPPLIER_INCREASE_INDEXES.has(variant.index));
  const [increasePo] = await db
    .insert(purchaseOrders)
    .values({
      orgId,
      supplierId: peak.id,
      connectionId: erpConnection.id,
      externalId: "PO-2402",
      number: "PO-2402",
      status: "received",
      currency: "USD",
      orderedAt: new Date("2026-10-28T09:00:00Z"),
    })
    .returning();
  await db.insert(purchaseOrderLines).values(
    increaseVariants.map((variant) => ({
      orgId,
      purchaseOrderId: increasePo.id,
      variantId: variant.id,
      sku: variant.sku,
      description: variant.title,
      quantity: 60,
      unitCostMinor: variant.reportedCostMinor,
    })),
  );

  const [discrepancyPo] = await db
    .insert(purchaseOrders)
    .values({
      orgId,
      supplierId: atacama.id,
      connectionId: erpConnection.id,
      externalId: "PO-2403",
      number: "PO-2403",
      status: "received",
      currency: "USD",
      orderedAt: new Date("2026-11-02T09:00:00Z"),
    })
    .returning();
  const discrepancyVariant = variantMeta[33];
  const [discrepancyPoLine] = await db
    .insert(purchaseOrderLines)
    .values({
      orgId,
      purchaseOrderId: discrepancyPo.id,
      variantId: discrepancyVariant.id,
      sku: discrepancyVariant.sku,
      description: discrepancyVariant.title,
      quantity: 50,
      unitCostMinor: 1000,
    })
    .returning();

  // Orders and order lines: 40 days of internally consistent sales.
  const orderValues: (typeof orders.$inferInsert)[] = [];
  const orderLineValues: (typeof orderLines.$inferInsert)[] = [];
  const refundValues: (typeof refunds.$inferInsert)[] = [];
  const startDate = new Date(DEMO_NOW.getTime() - (DEMO_ORDER_DAYS - 1) * 86400000);
  let orderSequence = 5100;

  for (let day = 0; day < DEMO_ORDER_DAYS; day += 1) {
    const date = new Date(startDate.getTime() + day * 86400000);
    const dailyOrders = randInt(14, 26);
    for (let orderIndex = 0; orderIndex < dailyOrders; orderIndex += 1) {
      const orderId = crypto.randomUUID();
      const lineCount = randInt(1, 3);
      const chosen = new Set<number>();
      while (chosen.size < lineCount) {
        chosen.add(randInt(0, variantMeta.length - 1));
      }
      // Keep the signature product visible in the sales history.
      if (day % 3 === 0 && orderIndex === 0) chosen.add(0);

      let subtotal = 0;
      let discountTotal = 0;
      for (const variantIndex of chosen) {
        const variant = variantMeta[variantIndex];
        const quantity = randInt(1, 3);
        const hasDiscount = chance(0.12);
        const discount = hasDiscount ? Math.round((variant.priceMinor * quantity * randInt(10, 20)) / 100) : 0;
        subtotal += variant.priceMinor * quantity;
        discountTotal += discount;
        orderLineValues.push({
          orgId,
          orderId,
          variantId: variant.id,
          sku: variant.sku,
          quantity,
          unitPriceMinor: variant.priceMinor,
          unitCostMinor: variant.reportedCostMinor,
          discountMinor: discount,
        });
      }
      const shipping = chance(0.45) ? 0 : 500;
      const total = subtotal - discountTotal + shipping;
      const placedAt = new Date(date.getTime() + randInt(8, 21) * 3600000 + randInt(0, 59) * 60000);
      orderValues.push({
        id: orderId,
        orgId,
        connectionId: shopifyConnection.id,
        externalId: `gid://shopify/Order/${7100000000000 + orderSequence}`,
        number: `#${orderSequence}`,
        channel: pick(["online_store", "online_store", "online_store", "pos", "wholesale"]),
        status: "paid",
        currency: "USD",
        placedAt,
        subtotalMinor: subtotal,
        discountMinor: discountTotal,
        shippingMinor: shipping,
        taxMinor: 0,
        totalMinor: total,
      });
      if (chance(0.03)) {
        refundValues.push({
          orgId,
          orderId,
          externalId: `gid://shopify/Refund/${orderSequence}`,
          amountMinor: Math.round(total * (chance(0.5) ? 1 : 0.5)),
          reason: pick(["damaged", "late_delivery", "customer_return"]),
          createdAt: new Date(placedAt.getTime() + 3 * 86400000),
        });
      }
      orderSequence += 1;
    }
  }

  for (let i = 0; i < orderValues.length; i += 200) {
    await db.insert(orders).values(orderValues.slice(i, i + 200));
  }
  for (let i = 0; i < orderLineValues.length; i += 500) {
    await db.insert(orderLines).values(orderLineValues.slice(i, i + 500));
  }
  if (refundValues.length) await db.insert(refunds).values(refundValues);

  // Margin snapshots derived from actual seeded order lines.
  const periodStart = new Date(DEMO_NOW.getTime() - 30 * 86400000);
  const recentLines = orderLineValues.filter((line) => {
    const order = orderValues.find((candidate) => candidate.id === line.orderId);
    return order ? (order.placedAt as Date) >= periodStart : false;
  });
  const byVariant = new Map<string, { units: number; revenue: number; cogs: number }>();
  for (const line of recentLines) {
    const current = byVariant.get(line.variantId as string) ?? { units: 0, revenue: 0, cogs: 0 };
    current.units += line.quantity;
    current.revenue += line.unitPriceMinor * line.quantity - (line.discountMinor ?? 0);
    current.cogs += (line.unitCostMinor ?? 0) * line.quantity;
    byVariant.set(line.variantId as string, current);
  }

  const snapshotValues: (typeof marginSnapshots.$inferInsert)[] = [];
  for (const variant of variantMeta) {
    const aggregate = byVariant.get(variant.id) ?? { units: 0, revenue: 0, cogs: 0 };
    const isSignature = variant.index === 0;
    const variablePerUnit =
      (isSignature ? SIGNATURE_ECONOMICS.shippingMinor : 350) +
      (isSignature ? SIGNATURE_ECONOMICS.advertisingMinor : 500) +
      (isSignature ? SIGNATURE_ECONOMICS.returnsMinor : 150);
    const variableExpensesMinor =
      aggregate.units * variablePerUnit +
      Math.round((aggregate.revenue * (isSignature ? 400 : 290)) / 10000);
    const period = calculatePeriodProfitability({
      revenueMinor: aggregate.revenue,
      cogsMinor: aggregate.cogs,
      variableExpensesMinor,
    });
    snapshotValues.push({
      orgId,
      variantId: variant.id,
      periodStart,
      periodEnd: DEMO_NOW,
      unitsSold: aggregate.units,
      revenueMinor: period.revenueMinor,
      cogsMinor: period.cogsMinor,
      grossProfitMinor: period.grossProfitMinor,
      variableExpensesMinor: period.variableExpensesMinor,
      contributionProfitMinor: period.contributionProfitMinor,
      grossMarginBps: period.grossMarginBps,
      contributionMarginBps: period.contributionMarginBps,
      isEstimated: true,
      computedAt: DEMO_NOW,
    });
  }
  for (let i = 0; i < snapshotValues.length; i += 200) {
    await db.insert(marginSnapshots).values(snapshotValues.slice(i, i + 200));
  }

  // Supplier invoices.
  const [signatureInvoice] = await db
    .insert(invoices)
    .values({
      orgId,
      supplierId: porto.id,
      connectionId: erpConnection.id,
      externalId: "INV-2401",
      number: SIGNATURE_INVOICE_NUMBER,
      status: "received",
      currency: "USD",
      subtotalMinor: 100000,
      taxMinor: 0,
      totalMinor: 100000,
      issuedAt: new Date("2026-12-07T10:00:00Z"),
      dueDate: new Date("2027-01-06T10:00:00Z"),
      source: "email",
      contentHash: "sha256:signature-invoice-2401",
      extraction: { status: "pending", source: "email", attachments: 3 },
    })
    .returning();

  await db.insert(invoiceLines).values({
    orgId,
    invoiceId: signatureInvoice.id,
    variantId: signatureVariantId,
    sku: SIGNATURE_SKU,
    description: "Summit Insulated Bottle — 25 oz",
    quantity: SIGNATURE_ECONOMICS.quantity,
    unitCostMinor: SIGNATURE_ECONOMICS.reportedCostMinor,
    lineTotalMinor: 100000,
    matchStatus: "pending",
    matchConfidence: 0,
  });

  await db.insert(acquisitionExpenses).values([
    {
      orgId,
      invoiceId: signatureInvoice.id,
      kind: "international_shipping",
      description: "Ocean freight — Porto to Reno",
      amountMinor: SIGNATURE_ECONOMICS.freightMinor,
      currency: "USD",
      allocationMethod: "by_quantity",
      sourceDocumentUrl: "demo://documents/INV-2401-freight.pdf",
      incurredAt: new Date("2026-12-07T10:00:00Z"),
    },
    {
      orgId,
      invoiceId: signatureInvoice.id,
      kind: "customs_duties",
      description: "Import duty — HTS 9617.00",
      amountMinor: SIGNATURE_ECONOMICS.dutyMinor,
      currency: "USD",
      allocationMethod: "by_quantity",
      sourceDocumentUrl: "demo://documents/INV-2401-customs.pdf",
      incurredAt: new Date("2026-12-07T10:00:00Z"),
    },
    {
      orgId,
      invoiceId: signatureInvoice.id,
      kind: "local_transport",
      description: "Port drayage and final-mile to Reno FC",
      amountMinor: SIGNATURE_ECONOMICS.localTransportMinor,
      currency: "USD",
      allocationMethod: "by_quantity",
      sourceDocumentUrl: "demo://documents/INV-2401-local.pdf",
      incurredAt: new Date("2026-12-07T10:00:00Z"),
    },
  ]);

  const [increaseInvoice] = await db
    .insert(invoices)
    .values({
      orgId,
      supplierId: peak.id,
      connectionId: erpConnection.id,
      externalId: "INV-2402",
      number: "INV-2402",
      status: "received",
      currency: "USD",
      subtotalMinor: increaseVariants.reduce(
        (total, variant) => total + Math.round(variant.reportedCostMinor * 1.15) * 60,
        0,
      ),
      taxMinor: 0,
      totalMinor: increaseVariants.reduce(
        (total, variant) => total + Math.round(variant.reportedCostMinor * 1.15) * 60,
        0,
      ),
      issuedAt: new Date("2026-12-06T08:00:00Z"),
      source: "email",
      contentHash: "sha256:peak-invoice-2402",
      extraction: { status: "pending", source: "email", attachments: 1 },
    })
    .returning();
  await db.insert(invoiceLines).values(
    increaseVariants.map((variant) => ({
      orgId,
      invoiceId: increaseInvoice.id,
      variantId: variant.id,
      sku: variant.sku,
      description: variant.title,
      quantity: 60,
      unitCostMinor: Math.round(variant.reportedCostMinor * 1.15),
      lineTotalMinor: Math.round(variant.reportedCostMinor * 1.15) * 60,
      matchStatus: "pending",
      matchConfidence: 0,
    })),
  );

  const [discrepancyInvoice] = await db
    .insert(invoices)
    .values({
      orgId,
      supplierId: atacama.id,
      connectionId: erpConnection.id,
      externalId: "INV-2403",
      number: "INV-2403",
      status: "received",
      currency: "USD",
      subtotalMinor: 60000,
      taxMinor: 0,
      totalMinor: 60000,
      issuedAt: new Date("2026-12-05T08:00:00Z"),
      source: "upload",
      contentHash: "sha256:atacama-invoice-2403",
      extraction: { status: "extracted", source: "upload", attachments: 1 },
    })
    .returning();
  await db.insert(invoiceLines).values({
    orgId,
    invoiceId: discrepancyInvoice.id,
    variantId: discrepancyVariant.id,
    sku: discrepancyVariant.sku,
    description: discrepancyVariant.title,
    quantity: 50,
    unitCostMinor: 1200,
    lineTotalMinor: 60000,
    matchStatus: "matched",
    matchConfidence: 96,
    purchaseOrderLineId: discrepancyPoLine.id,
    discrepancy: { kind: "price_over_po", expectedUnitCostMinor: 1000, billedUnitCostMinor: 1200 },
  });

  const [duplicateInvoice] = await db
    .insert(invoices)
    .values({
      orgId,
      supplierId: atacama.id,
      connectionId: erpConnection.id,
      externalId: "INV-2403-DUP",
      number: "INV-2403-DUP",
      status: "duplicate",
      currency: "USD",
      subtotalMinor: 60000,
      taxMinor: 0,
      totalMinor: 60000,
      issuedAt: new Date("2026-12-05T08:00:00Z"),
      source: "upload",
      contentHash: "sha256:atacama-invoice-2403",
      duplicateOfInvoiceId: discrepancyInvoice.id,
      extraction: { status: "extracted", source: "upload", attachments: 1 },
    })
    .returning();

  await db.insert(invoices).values(
    [0, 1, 2].map((index) => ({
      orgId,
      supplierId: [porto, peak, greatLakes][index].id,
      connectionId: erpConnection.id,
      number: `INV-23${80 + index}`,
      status: "paid",
      currency: "USD",
      subtotalMinor: 240000 + index * 50000,
      taxMinor: 0,
      totalMinor: 240000 + index * 50000,
      issuedAt: new Date(Date.UTC(2026, 9, 10 + index * 7)),
      source: "email",
      contentHash: `sha256:historical-${index}`,
      extraction: { status: "extracted", source: "email" },
    })),
  );

  // Baseline completed audit run with evidence-backed findings.
  const [baselineRun] = await db
    .insert(agentRuns)
    .values({
      orgId,
      kind: "daily_audit",
      status: "completed",
      triggerType: "schedule",
      title: "Daily profitability audit",
      summary: "Reviewed 120 products, 3 new supplier documents and 40 days of sales.",
      startedAt: new Date("2026-12-08T06:00:00Z"),
      finishedAt: new Date("2026-12-08T06:04:12Z"),
    })
    .returning();

  await db.insert(agentEvents).values([
    {
      orgId,
      runId: baselineRun.id,
      seq: 1,
      type: "tool_call",
      agentName: "margin-guardian",
      toolName: "detectMarginAnomalies",
      summary: "Scanned 120 variants across 3 channels for margin anomalies.",
      durationMs: 840,
    },
    {
      orgId,
      runId: baselineRun.id,
      seq: 2,
      type: "tool_call",
      agentName: "cost-intelligence",
      toolName: "reconcileInvoice",
      summary: "Matched INV-2403 to PO-2403; found a $2.00/unit price discrepancy.",
      durationMs: 410,
    },
    {
      orgId,
      runId: baselineRun.id,
      seq: 3,
      type: "finding",
      agentName: "profit-supervisor",
      summary: "Published 5 findings and queued 2 documents for investigation.",
      durationMs: 95,
    },
  ]);

  const promoVariant = variantMeta[7];
  const mismatchVariant = variantMeta[17];
  const missingLanded = variantMeta.filter((variant) => MISSING_LANDED_INDEXES.has(variant.index));
  const overchargeImpact = 50 * 200;
  const duplicateImpact = duplicateInvoice.totalMinor;

  await db.insert(findings).values([
    {
      orgId,
      runId: baselineRun.id,
      variantId: promoVariant.id,
      kind: "unprofitable_promotion",
      severity: "critical",
      confidence: 94,
      title: `${promoVariant.title} is selling below its true cost`,
      detail: `The active promotion prices ${promoVariant.sku} at $${(promoVariant.priceMinor / 100).toFixed(2)} while landed cost is $${(promoVariant.landedCostMinor / 100).toFixed(2)} before selling expenses.`,
      impactMinor: Math.max(0, promoVariant.landedCostMinor - promoVariant.priceMinor) * 42,
      impactCurrency: "USD",
      status: "open",
      evidence: {
        priceMinor: promoVariant.priceMinor,
        landedCostMinor: promoVariant.landedCostMinor,
        unitsSold30d: 42,
        source: "orders + cost snapshots",
      },
      recommendedAction: "End the promotion or reprice above the required contribution floor.",
    },
    {
      orgId,
      runId: baselineRun.id,
      variantId: mismatchVariant.id,
      kind: "channel_price_mismatch",
      severity: "high",
      confidence: 88,
      title: `POS price for ${mismatchVariant.sku} is $5.00 below the online store`,
      detail: "The same variant is priced inconsistently across connected channels.",
      impactMinor: 500 * 18,
      impactCurrency: "USD",
      status: "open",
      evidence: {
        onlinePriceMinor: mismatchVariant.priceMinor,
        posPriceMinor: mismatchVariant.priceMinor - 500,
        unitsSold30d: 18,
      },
      recommendedAction: "Align channel prices or document an intentional channel-specific policy.",
    },
    {
      orgId,
      runId: baselineRun.id,
      variantId: discrepancyVariant.id,
      kind: "supplier_overcharge",
      severity: "high",
      confidence: 97,
      title: "Atacama Textiles billed $2.00/unit above PO-2403",
      detail: "INV-2403 bills 50 units at $12.00; the approved purchase order price is $10.00.",
      impactMinor: overchargeImpact,
      impactCurrency: "USD",
      status: "open",
      evidence: {
        invoiceId: discrepancyInvoice.id,
        invoiceNumber: "INV-2403",
        purchaseOrderId: discrepancyPo.id,
        expectedUnitCostMinor: 1000,
        billedUnitCostMinor: 1200,
        quantity: 50,
      },
      recommendedAction: "Request a supplier credit note before paying the invoice.",
    },
    {
      orgId,
      runId: baselineRun.id,
      kind: "duplicate_invoice",
      severity: "medium",
      confidence: 99,
      title: "Duplicate supplier invoice detected",
      detail: "INV-2403-DUP has the same supplier, amount and content hash as INV-2403.",
      impactMinor: duplicateImpact,
      impactCurrency: "USD",
      status: "open",
      evidence: {
        duplicateInvoiceId: duplicateInvoice.id,
        originalInvoiceId: discrepancyInvoice.id,
        contentHash: "sha256:atacama-invoice-2403",
      },
      recommendedAction: "Block the duplicate from payment and keep the original for reconciliation.",
    },
    {
      orgId,
      runId: baselineRun.id,
      kind: "missing_landed_cost",
      severity: "medium",
      confidence: 82,
      title: `${missingLanded.length} products have no landed-cost components`,
      detail: "These products use supplier cost as landed cost, omitting freight, duty and handling.",
      impactMinor: missingLanded.reduce(
        (total, variant) => total + Math.round(variant.reportedCostMinor * 0.12) * 24,
        0,
      ),
      impactCurrency: "USD",
      status: "open",
      evidence: {
        variantIds: missingLanded.map((variant) => variant.id),
        skus: missingLanded.map((variant) => variant.sku),
        method: "12% estimated omission based on comparable inbound shipments",
      },
      recommendedAction: "Attach inbound logistics documents and recalculate landed cost.",
    },
    {
      orgId,
      runId: baselineRun.id,
      kind: "supplier_price_increase",
      severity: "high",
      confidence: 91,
      title: "Shenzhen Peak increased prices on 14 products",
      detail: "INV-2402 bills 14 SKUs approximately 15% above the previous purchase order.",
      impactMinor: increaseVariants.reduce(
        (total, variant) => total + Math.round(variant.reportedCostMinor * 0.15) * 60,
        0,
      ),
      impactCurrency: "USD",
      status: "open",
      evidence: {
        invoiceId: increaseInvoice.id,
        purchaseOrderId: increasePo.id,
        affectedSkus: increaseVariants.map((variant) => variant.sku),
      },
      recommendedAction: "Review replacement costs and reprice affected products.",
    },
  ]);

  // Initial cost history for the signature product.
  await db.insert(costSnapshots).values([
    {
      orgId,
      variantId: signatureVariantId,
      kind: "supplier",
      unitCostMinor: SIGNATURE_ECONOMICS.reportedCostMinor,
      currency: "USD",
      quantity: SIGNATURE_ECONOMICS.quantity,
      effectiveAt: new Date("2026-10-22T09:00:00Z"),
      sourceType: "purchase_order",
      sourceId: signaturePo.id,
      note: "PO-2401 supplier cost",
    },
    {
      orgId,
      variantId: signatureVariantId,
      kind: "landed",
      unitCostMinor: SIGNATURE_ECONOMICS.reportedCostMinor,
      currency: "USD",
      quantity: SIGNATURE_ECONOMICS.quantity,
      effectiveAt: new Date("2026-10-22T09:00:00Z"),
      sourceType: "initial_estimate",
      note: "No landed-cost components recorded yet",
    },
  ]);

  return {
    orgId,
    signatureVariantId,
    signatureProductId,
    signatureInvoiceId: signatureInvoice.id,
    erpConnectionId: erpConnection.id,
    shopifyConnectionId: shopifyConnection.id,
    counts: {
      products: productValues.length,
      variants: variantValues.length,
      orders: orderValues.length,
      orderLines: orderLineValues.length,
      invoices: 6,
      findings: 6,
    },
  };
}

export async function getSignatureEconomics() {
  const unit = calculateUnitEconomics({
    sellingPriceMinor: SIGNATURE_ECONOMICS.priceMinor,
    reportedCostMinor: SIGNATURE_ECONOMICS.reportedCostMinor,
    landedCostMinor: SIGNATURE_ECONOMICS.landedCostMinor,
    fixedVariableCostsMinor:
      SIGNATURE_ECONOMICS.shippingMinor +
      SIGNATURE_ECONOMICS.advertisingMinor +
      SIGNATURE_ECONOMICS.returnsMinor,
    percentFeeBps: SIGNATURE_ECONOMICS.paymentFeeBps,
  });
  return unit;
}