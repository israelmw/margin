import { Decimal, applyBps, bpsOf } from "./money";

export interface UnitEconomicsInput {
  sellingPriceMinor: number;
  landedCostMinor: number;
  reportedCostMinor?: number;
  fixedVariableCostsMinor?: number;
  percentFeeBps?: number;
  discountBps?: number;
  expectedReturnCostMinor?: number;
}

export interface UnitEconomicsResult {
  listPriceMinor: number;
  netSellingPriceMinor: number;
  landedCostMinor: number;
  reportedCostMinor: number;
  percentFeeMinor: number;
  fixedVariableCostsMinor: number;
  expectedReturnCostMinor: number;
  grossProfitMinor: number;
  grossMarginBps: number;
  reportedGrossProfitMinor: number;
  reportedGrossMarginBps: number;
  contributionProfitMinor: number;
  contributionMarginBps: number;
  isProfitable: boolean;
}

export function marginBps(profitMinor: number, revenueMinor: number): number {
  if (revenueMinor === 0) return 0;
  return bpsOf(profitMinor, revenueMinor);
}

export function calculateUnitEconomics(input: UnitEconomicsInput): UnitEconomicsResult {
  const listPriceMinor = Math.round(input.sellingPriceMinor);
  const discountBps = input.discountBps ?? 0;
  const discountMinor = applyBps(listPriceMinor, discountBps);
  const netSellingPriceMinor = listPriceMinor - discountMinor;
  const percentFeeMinor = applyBps(netSellingPriceMinor, input.percentFeeBps ?? 0);
  const fixedVariableCostsMinor = Math.round(input.fixedVariableCostsMinor ?? 0);
  const expectedReturnCostMinor = Math.round(input.expectedReturnCostMinor ?? 0);
  const landedCostMinor = Math.round(input.landedCostMinor);
  const reportedCostMinor = Math.round(input.reportedCostMinor ?? input.landedCostMinor);

  const grossProfitMinor = netSellingPriceMinor - landedCostMinor;
  const reportedGrossProfitMinor = netSellingPriceMinor - reportedCostMinor;
  const contributionProfitMinor =
    netSellingPriceMinor - landedCostMinor - percentFeeMinor - fixedVariableCostsMinor - expectedReturnCostMinor;

  return {
    listPriceMinor,
    netSellingPriceMinor,
    landedCostMinor,
    reportedCostMinor,
    percentFeeMinor,
    fixedVariableCostsMinor,
    expectedReturnCostMinor,
    grossProfitMinor,
    grossMarginBps: marginBps(grossProfitMinor, netSellingPriceMinor),
    reportedGrossProfitMinor,
    reportedGrossMarginBps: marginBps(reportedGrossProfitMinor, netSellingPriceMinor),
    contributionProfitMinor,
    contributionMarginBps: marginBps(contributionProfitMinor, netSellingPriceMinor),
    isProfitable: contributionProfitMinor > 0,
  };
}

export interface PeriodProfitabilityInput {
  revenueMinor: number;
  cogsMinor: number;
  variableExpensesMinor: number;
  refundsMinor?: number;
}

export interface PeriodProfitabilityResult {
  revenueMinor: number;
  cogsMinor: number;
  grossProfitMinor: number;
  grossMarginBps: number;
  variableExpensesMinor: number;
  contributionProfitMinor: number;
  contributionMarginBps: number;
}

export function calculatePeriodProfitability(input: PeriodProfitabilityInput): PeriodProfitabilityResult {
  const revenueMinor = Math.round(input.revenueMinor) - Math.round(input.refundsMinor ?? 0);
  const cogsMinor = Math.round(input.cogsMinor);
  const variableExpensesMinor = Math.round(input.variableExpensesMinor);
  const grossProfitMinor = revenueMinor - cogsMinor;
  const contributionProfitMinor = grossProfitMinor - variableExpensesMinor;
  return {
    revenueMinor,
    cogsMinor,
    grossProfitMinor,
    grossMarginBps: marginBps(grossProfitMinor, revenueMinor),
    variableExpensesMinor,
    contributionProfitMinor,
    contributionMarginBps: marginBps(contributionProfitMinor, revenueMinor),
  };
}

export function profitAtRisk(input: {
  unitsAtRisk: number;
  currentContributionProfitMinor: number;
  targetContributionProfitMinor: number;
}): number {
  const gap = input.currentContributionProfitMinor - input.targetContributionProfitMinor;
  if (gap >= 0) return 0;
  return Math.abs(gap) * Math.max(0, Math.round(input.unitsAtRisk));
}

export function formatBps(bps: number): string {
  return `${new Decimal(bps).div(100).toFixed(1)}%`;
}