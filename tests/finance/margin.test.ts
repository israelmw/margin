import { describe, expect, it } from "vitest";
import {
  calculatePeriodProfitability,
  calculateUnitEconomics,
  formatBps,
  marginBps,
  profitAtRisk,
} from "../../lib/finance/margin";

describe("margin", () => {
  it("reproduces the signature $25 product economics", () => {
    const result = calculateUnitEconomics({
      sellingPriceMinor: 2500,
      reportedCostMinor: 1000,
      landedCostMinor: 1300,
      fixedVariableCostsMinor: 400 + 100 + 500,
      expectedReturnCostMinor: 100,
    });

    expect(result.reportedGrossMarginBps).toBe(6000);
    expect(result.grossMarginBps).toBe(4800);
    expect(result.contributionProfitMinor).toBe(100);
    expect(result.contributionMarginBps).toBe(400);
    expect(result.isProfitable).toBe(true);
  });

  it("calculates percentage payment fees on net sales", () => {
    const result = calculateUnitEconomics({
      sellingPriceMinor: 3027,
      landedCostMinor: 1300,
      fixedVariableCostsMinor: 1000,
      percentFeeBps: 400,
    });
    expect(result.percentFeeMinor).toBe(121);
    expect(result.contributionProfitMinor).toBe(3027 - 1300 - 1000 - 121);
  });

  it("handles zero revenue without dividing by zero", () => {
    expect(marginBps(0, 0)).toBe(0);
    const period = calculatePeriodProfitability({
      revenueMinor: 0,
      cogsMinor: 0,
      variableExpensesMinor: 0,
    });
    expect(period.grossMarginBps).toBe(0);
    expect(period.contributionMarginBps).toBe(0);
  });

  it("treats refunds as a reduction of revenue", () => {
    const period = calculatePeriodProfitability({
      revenueMinor: 10000,
      cogsMinor: 4000,
      variableExpensesMinor: 2000,
      refundsMinor: 1000,
    });
    expect(period.revenueMinor).toBe(9000);
    expect(period.grossProfitMinor).toBe(5000);
    expect(period.contributionProfitMinor).toBe(3000);
  });

  it("detects negative contribution margins", () => {
    const result = calculateUnitEconomics({
      sellingPriceMinor: 1000,
      landedCostMinor: 1300,
      fixedVariableCostsMinor: 200,
    });
    expect(result.contributionProfitMinor).toBe(-500);
    expect(result.isProfitable).toBe(false);
    expect(formatBps(result.contributionMarginBps)).toBe("-50.0%");
  });

  it("quantifies profit at risk only when below target", () => {
    expect(
      profitAtRisk({
        unitsAtRisk: 120,
        currentContributionProfitMinor: 100,
        targetContributionProfitMinor: 500,
      }),
    ).toBe(48000);
    expect(
      profitAtRisk({
        unitsAtRisk: 120,
        currentContributionProfitMinor: 600,
        targetContributionProfitMinor: 500,
      }),
    ).toBe(0);
  });
});