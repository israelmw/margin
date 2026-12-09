import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "../db";
import {
  actionExecutions,
  actionProposals,
  agentEvents,
  agentRuns,
  channelPrices,
  commerceConnections,
  costSnapshots,
  externalMappings,
  financialPolicies,
  findings,
  invoiceLines,
  invoices,
  orderLines,
  orders,
  products,
  scheduledReviews,
  suppliers,
  variableExpenses,
  variants,
  verificationResults,
} from "../db/schema";
import { calculateUnitEconomics } from "../finance/margin";
import { calculateRequiredPrice } from "../finance/pricing";


function cachedQuery<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  key: string,
) {
  return (...args: TArgs): Promise<TResult> => {
    const orgId = String(args[0] ?? "");
    const keyParts = [key, orgId, ...args.slice(1).map((value) => String(value))];
    return unstable_cache(fn, keyParts, {
      revalidate: 5,
      tags: [`org:${orgId}`],
    })(...args);
  };
}

const PERIOD_DAYS = 30;

function periodStart() {
  return new Date(Date.now() - PERIOD_DAYS * 86400000);
}

async function getOverviewUncached(orgId: string) {
  const since = periodStart();
  const [[sales], variantRows, expenseRows, salesByVariant, [findingStats], [approvalStats], [executionStats], recentFindings, recentExecutions, activeRuns, timeline, daily] =
    await Promise.all([
      db
        .select({
          revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::bigint`,
          cogs: sql<number>`coalesce(sum(${orderLines.unitCostMinor} * ${orderLines.quantity}), 0)::bigint`,
          units: sql<number>`coalesce(sum(${orderLines.quantity}), 0)::int`,
          orders: sql<number>`count(distinct ${orderLines.orderId})::int`,
        })
        .from(orderLines)
        .innerJoin(orders, eq(orderLines.orderId, orders.id))
        .where(and(eq(orderLines.orgId, orgId), gte(orders.placedAt, since))),
      db.select().from(variants).where(eq(variants.orgId, orgId)),
      db.select().from(variableExpenses).where(eq(variableExpenses.orgId, orgId)),
      db
        .select({
          variantId: orderLines.variantId,
          units: sql<number>`coalesce(sum(${orderLines.quantity}), 0)::int`,
          revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::bigint`,
        })
        .from(orderLines)
        .innerJoin(orders, eq(orderLines.orderId, orders.id))
        .where(and(eq(orderLines.orgId, orgId), gte(orders.placedAt, since)))
        .groupBy(orderLines.variantId),
      db
        .select({
          open: sql<number>`count(*) filter (where ${findings.status} = 'open')::int`,
          atRisk: sql<number>`coalesce(sum(${findings.impactMinor}) filter (where ${findings.status} = 'open'), 0)::bigint`,
        })
        .from(findings)
        .where(eq(findings.orgId, orgId)),
      db
        .select({ pending: sql<number>`count(*)::int` })
        .from(actionProposals)
        .where(and(eq(actionProposals.orgId, orgId), eq(actionProposals.status, "pending"))),
      db
        .select({ verified: sql<number>`count(*)::int` })
        .from(actionExecutions)
        .where(and(eq(actionExecutions.orgId, orgId), eq(actionExecutions.status, "succeeded"))),
      db
        .select()
        .from(findings)
        .where(eq(findings.orgId, orgId))
        .orderBy(desc(findings.createdAt))
        .limit(5),
      db
        .select()
        .from(actionExecutions)
        .where(eq(actionExecutions.orgId, orgId))
        .orderBy(desc(actionExecutions.createdAt))
        .limit(5),
      db
        .select()
        .from(agentRuns)
        .where(eq(agentRuns.orgId, orgId))
        .orderBy(desc(agentRuns.startedAt))
        .limit(5),
      db
        .select()
        .from(agentEvents)
        .where(eq(agentEvents.orgId, orgId))
        .orderBy(desc(agentEvents.createdAt))
        .limit(10),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${orders.placedAt}), 'YYYY-MM-DD')`,
          revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::bigint`,
          cogs: sql<number>`coalesce(sum(${orderLines.unitCostMinor} * ${orderLines.quantity}), 0)::bigint`,
        })
        .from(orderLines)
        .innerJoin(orders, eq(orderLines.orderId, orders.id))
        .where(and(eq(orderLines.orgId, orgId), gte(orders.placedAt, since)))
        .groupBy(sql`date_trunc('day', ${orders.placedAt})`)
        .orderBy(sql`date_trunc('day', ${orders.placedAt})`),
    ]);

  let estimatedVariable = 0;
  const salesMap = new Map(salesByVariant.map((row) => [row.variantId, row]));
  for (const variant of variantRows) {
    const sale = salesMap.get(variant.id);
    if (!sale || sale.units === 0) continue;
    const expenses = expenseRows.filter((expense) => expense.variantId === variant.id);
    const fixedPerUnit = expenses
      .filter((expense) => expense.percentBps === 0)
      .reduce((total, expense) => total + expense.amountMinor, 0);
    const percentBps = expenses
      .filter((expense) => expense.percentBps > 0)
      .reduce((total, expense) => total + expense.percentBps, 0);
    estimatedVariable += fixedPerUnit * sale.units + Math.round((sale.revenue * percentBps) / 10000);
  }

  const revenue = Number(sales?.revenue ?? 0);
  const cogs = Number(sales?.cogs ?? 0);
  const grossProfit = revenue - cogs;
  const contribution = grossProfit - estimatedVariable;

  return {
    periodDays: PERIOD_DAYS,
    revenueMinor: revenue,
    cogsMinor: cogs,
    grossProfitMinor: grossProfit,
    grossMarginBps: revenue === 0 ? 0 : Math.round((grossProfit / revenue) * 10000),
    variableExpensesMinor: estimatedVariable,
    contributionProfitMinor: contribution,
    contributionMarginBps: revenue === 0 ? 0 : Math.round((contribution / revenue) * 10000),
    unitsSold: sales?.units ?? 0,
    orderCount: sales?.orders ?? 0,
    openFindings: findingStats?.open ?? 0,
    profitAtRiskMinor: Number(findingStats?.atRisk ?? 0),
    pendingApprovals: approvalStats?.pending ?? 0,
    verifiedActions: executionStats?.verified ?? 0,
    recentFindings,
    recentExecutions,
    activeRuns,
    timeline,
    daily: daily.map((row) => ({
      day: row.day,
      revenueMinor: Number(row.revenue),
      grossProfitMinor: Number(row.revenue) - Number(row.cogs),
    })),
  };
}

async function getProfitabilityRowsUncached(orgId: string) {
  const since = periodStart();
  const [rows, expenseRows, salesRows, openFindings, prices] = await Promise.all([
    db
      .select({ variant: variants, product: products })
      .from(variants)
      .innerJoin(products, eq(variants.productId, products.id))
      .where(eq(variants.orgId, orgId))
      .orderBy(products.title),
    db.select().from(variableExpenses).where(eq(variableExpenses.orgId, orgId)),
    db
      .select({
        variantId: orderLines.variantId,
        units: sql<number>`coalesce(sum(${orderLines.quantity}), 0)::int`,
        revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::bigint`,
      })
      .from(orderLines)
      .innerJoin(orders, eq(orderLines.orderId, orders.id))
      .where(and(eq(orderLines.orgId, orgId), gte(orders.placedAt, since)))
      .groupBy(orderLines.variantId),
    db
      .select({ variantId: findings.variantId, severity: findings.severity })
      .from(findings)
      .where(and(eq(findings.orgId, orgId), eq(findings.status, "open"))),
    db.select().from(channelPrices).where(eq(channelPrices.orgId, orgId)),
  ]);

  const salesMap = new Map(salesRows.map((row) => [row.variantId, row]));

  const findingMap = new Map<string, string>();
  for (const finding of openFindings) {
    if (!finding.variantId) continue;
    const existing = findingMap.get(finding.variantId);
    const rank = { critical: 4, high: 3, medium: 2, low: 1 } as Record<string, number>;
    if (!existing || rank[finding.severity] > rank[existing]) {
      findingMap.set(finding.variantId, finding.severity);
    }
  }

  return rows.map(({ variant, product }) => {
    const expenses = expenseRows.filter((expense) => expense.variantId === variant.id);
    const fixed = expenses
      .filter((expense) => expense.percentBps === 0)
      .reduce((total, expense) => total + expense.amountMinor, 0);
    const percentBps = expenses
      .filter((expense) => expense.percentBps > 0)
      .reduce((total, expense) => total + expense.percentBps, 0);
    const economics = calculateUnitEconomics({
      sellingPriceMinor: variant.priceMinor,
      reportedCostMinor: variant.reportedCostMinor,
      landedCostMinor: variant.landedCostMinor,
      fixedVariableCostsMinor: fixed,
      percentFeeBps: percentBps,
    });
    const sales = salesMap.get(variant.id);
    return {
      variantId: variant.id,
      productId: product.id,
      title: product.title,
      sku: variant.sku,
      currency: variant.currency,
      priceMinor: variant.priceMinor,
      reportedCostMinor: variant.reportedCostMinor,
      landedCostMinor: variant.landedCostMinor,
      fixedVariableMinor: fixed,
      percentFeeBps: percentBps,
      grossMarginBps: economics.grossMarginBps,
      reportedGrossMarginBps: economics.reportedGrossMarginBps,
      contributionProfitMinor: economics.contributionProfitMinor,
      contributionMarginBps: economics.contributionMarginBps,
      unitsSold30d: sales?.units ?? 0,
      revenue30dMinor: Number(sales?.revenue ?? 0),
      severity: findingMap.get(variant.id) ?? null,
      channels: prices.filter((price) => price.variantId === variant.id).map((price) => price.channel),
    };
  });
}

async function getProductDetailUncached(orgId: string, variantId: string) {
  const [row] = await db
    .select({ variant: variants, product: products })
    .from(variants)
    .innerJoin(products, eq(variants.productId, products.id))
    .where(and(eq(variants.orgId, orgId), eq(variants.id, variantId)))
    .limit(1);
  if (!row) return null;

  const since = periodStart();
  const [[policy], expenses, snapshots, prices, mappings, relatedFindings, invoiceRows, [sales]] =
    await Promise.all([
      db.select().from(financialPolicies).where(eq(financialPolicies.orgId, orgId)).limit(1),
      db
        .select()
        .from(variableExpenses)
        .where(and(eq(variableExpenses.orgId, orgId), eq(variableExpenses.variantId, variantId))),
      db
        .select()
        .from(costSnapshots)
        .where(and(eq(costSnapshots.orgId, orgId), eq(costSnapshots.variantId, variantId)))
        .orderBy(desc(costSnapshots.effectiveAt))
        .limit(20),
      db
        .select()
        .from(channelPrices)
        .where(and(eq(channelPrices.orgId, orgId), eq(channelPrices.variantId, variantId))),
      db
        .select({ mapping: externalMappings, connection: commerceConnections })
        .from(externalMappings)
        .innerJoin(commerceConnections, eq(externalMappings.connectionId, commerceConnections.id))
        .where(
          and(
            eq(externalMappings.orgId, orgId),
            eq(externalMappings.entityType, "variant"),
            eq(externalMappings.internalId, variantId),
          ),
        ),
      db
        .select()
        .from(findings)
        .where(and(eq(findings.orgId, orgId), eq(findings.variantId, variantId)))
        .orderBy(desc(findings.createdAt))
        .limit(10),
      db
        .select({ line: invoiceLines, invoice: invoices })
        .from(invoiceLines)
        .innerJoin(invoices, eq(invoiceLines.invoiceId, invoices.id))
        .where(and(eq(invoiceLines.orgId, orgId), eq(invoiceLines.variantId, variantId)))
        .orderBy(desc(invoices.issuedAt))
        .limit(10),
      db
        .select({
          units: sql<number>`coalesce(sum(${orderLines.quantity}), 0)::int`,
          revenue: sql<number>`coalesce(sum(${orderLines.unitPriceMinor} * ${orderLines.quantity} - ${orderLines.discountMinor}), 0)::bigint`,
          cogs: sql<number>`coalesce(sum(${orderLines.unitCostMinor} * ${orderLines.quantity}), 0)::bigint`,
          orders: sql<number>`count(distinct ${orderLines.orderId})::int`,
        })
        .from(orderLines)
        .innerJoin(orders, eq(orderLines.orderId, orders.id))
        .where(
          and(eq(orderLines.orgId, orgId), eq(orderLines.variantId, variantId), gte(orders.placedAt, since)),
        ),
    ]);

  const fixed = expenses
    .filter((expense) => expense.percentBps === 0)
    .reduce((total, expense) => total + expense.amountMinor, 0);
  const percentBps = expenses
    .filter((expense) => expense.percentBps > 0)
    .reduce((total, expense) => total + expense.percentBps, 0);
  const economics = calculateUnitEconomics({
    sellingPriceMinor: row.variant.priceMinor,
    reportedCostMinor: row.variant.reportedCostMinor,
    landedCostMinor: row.variant.landedCostMinor,
    fixedVariableCostsMinor: fixed,
    percentFeeBps: percentBps,
  });

  const recommendation = calculateRequiredPrice({
    fixedVariableCostsMinor: row.variant.landedCostMinor + fixed,
    percentFeeBps: percentBps,
    targetContributionMarginBps: policy?.targetContributionMarginBps ?? 2000,
    rounding: (policy?.priceRounding as "none" | "up_to_cents" | "up_to_whole" | "psychological_99") ?? "up_to_cents",
    currentPriceMinor: row.variant.priceMinor,
    maxPriceChangeBps: policy?.maxPriceChangeBps,
    minPriceChangeBps: policy?.minPriceChangeBps,
  });

  return {
    variant: row.variant,
    product: row.product,
    policy,
    expenses,
    snapshots,
    channelPrices: prices,
    mappings,
    findings: relatedFindings,
    invoiceLines: invoiceRows,
    sales: {
      units: sales?.units ?? 0,
      revenueMinor: Number(sales?.revenue ?? 0),
      cogsMinor: Number(sales?.cogs ?? 0),
      orders: sales?.orders ?? 0,
    },
    economics,
    fixedVariableMinor: fixed,
    percentFeeBps: percentBps,
    recommendation,
  };
}

async function getInvoicesUncached(orgId: string) {
  return db
    .select({ invoice: invoices, supplier: suppliers })
    .from(invoices)
    .leftJoin(suppliers, eq(invoices.supplierId, suppliers.id))
    .where(eq(invoices.orgId, orgId))
    .orderBy(desc(invoices.createdAt));
}

async function getFindingsUncached(orgId: string) {
  return db
    .select({ finding: findings, variant: variants, product: products })
    .from(findings)
    .leftJoin(variants, eq(findings.variantId, variants.id))
    .leftJoin(products, eq(variants.productId, products.id))
    .where(eq(findings.orgId, orgId))
    .orderBy(desc(findings.createdAt));
}

async function getAgentActivityUncached(orgId: string) {
  const runs = await db
    .select()
    .from(agentRuns)
    .where(eq(agentRuns.orgId, orgId))
    .orderBy(desc(agentRuns.startedAt))
    .limit(20);
  const runIds = runs.map((run) => run.id);
  const events = runIds.length
    ? await db
        .select()
        .from(agentEvents)
        .where(and(eq(agentEvents.orgId, orgId), inArray(agentEvents.runId, runIds)))
        .orderBy(agentEvents.runId, agentEvents.seq)
    : [];
  const scheduled = await db
    .select()
    .from(scheduledReviews)
    .where(eq(scheduledReviews.orgId, orgId))
    .orderBy(desc(scheduledReviews.dueAt))
    .limit(20);
  return { runs, events, scheduled };
}

async function getProposalsUncached(orgId: string) {
  const rows = await db
    .select()
    .from(actionProposals)
    .where(eq(actionProposals.orgId, orgId))
    .orderBy(desc(actionProposals.createdAt));
  const proposalIds = rows.map((row) => row.id);
  const executions = proposalIds.length
    ? await db
        .select()
        .from(actionExecutions)
        .where(inArray(actionExecutions.proposalId, proposalIds))
    : [];
  const verifications = proposalIds.length
    ? await db
        .select()
        .from(verificationResults)
        .where(inArray(verificationResults.proposalId, proposalIds))
    : [];
  return { proposals: rows, executions, verifications };
}

async function getConnectionsUncached(orgId: string) {
  return db
    .select()
    .from(commerceConnections)
    .where(eq(commerceConnections.orgId, orgId))
    .orderBy(commerceConnections.createdAt);
}

async function getSettingsUncached(orgId: string) {
  const [policy] = await db
    .select()
    .from(financialPolicies)
    .where(eq(financialPolicies.orgId, orgId))
    .limit(1);
  const connections = await getConnections(orgId);
  return { policy, connections };
}
export const getOverview = cachedQuery(getOverviewUncached, "overview");
export const getProfitabilityRows = cachedQuery(getProfitabilityRowsUncached, "profitability");
export const getProductDetail = cachedQuery(getProductDetailUncached, "product-detail");
export const getInvoices = cachedQuery(getInvoicesUncached, "invoices");
export const getFindings = cachedQuery(getFindingsUncached, "findings");
export const getAgentActivity = getAgentActivityUncached;
export const getProposals = getProposalsUncached;
export const getConnections = cachedQuery(getConnectionsUncached, "connections");
export const getSettings = cachedQuery(getSettingsUncached, "settings");
