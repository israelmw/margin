import { describe, expect, it } from "vitest";
import { calculateRequiredPrice, roundPrice, simulatePrice } from "../../lib/finance/pricing";

describe("pricing", () => {
  it("solves the signature required price: $23 fixed, 4% fee, 20% target", () => {
    const result = calculateRequiredPrice({
      fixedVariableCostsMinor: 2300,
      percentFeeBps: 400,
      targetContributionMarginBps: 2000,
      rounding: "up_to_cents",
    });
    expect(result.requiredNetPriceMinor).toBe(3027);
    expect(result.roundedListPriceMinor).toBe(3027);
    expect(result.percentFeeMinor).toBe(121);
    // 3027 - 2300 - 121 = 606; 606/3027 = 20.02%
    expect(result.contributionProfitMinor).toBe(606);
    expect(result.contributionMarginBps).toBeGreaterThanOrEqual(2000);
  });

  it("accounts for expected discounts", () => {
    const result = calculateRequiredPrice({
      fixedVariableCostsMinor: 2300,
      percentFeeBps: 400,
      targetContributionMarginBps: 2000,
      discountBps: 1000,
      rounding: "none",
    });
    const net = result.roundedListPriceMinor - Math.round(result.roundedListPriceMinor * 0.1);
    expect(net).toBeGreaterThanOrEqual(3027);
  });

  it("respects price rounding policies", () => {
    expect(roundPrice(3027, "up_to_whole")).toBe(3100);
    expect(roundPrice(3027, "psychological_99")).toBe(3099);
    expect(roundPrice(3000, "psychological_99")).toBe(3099);
  });

  it("enforces maximum price change constraints", () => {
    const result = calculateRequiredPrice({
      fixedVariableCostsMinor: 2300,
      percentFeeBps: 400,
      targetContributionMarginBps: 2000,
      currentPriceMinor: 2500,
      maxPriceChangeBps: 1000,
    });
    expect(result.roundedListPriceMinor).toBe(2750);
  });

  it("reports infeasible targets instead of inventing prices", () => {
    const result = calculateRequiredPrice({
      fixedVariableCostsMinor: 2300,
      percentFeeBps: 4000,
      targetContributionMarginBps: 7000,
    });
    expect(result.feasible).toBe(false);
    expect(result.reason).toMatch(/no room/);
  });

  it("simulates what-if scenarios with percentage fees", () => {
    const result = simulatePrice({
      sellingPriceMinor: 3027,
      landedCostMinor: 1300,
      fixedVariableCostsMinor: 1000,
      percentFeeBps: 400,
      units: 100,
    });
    expect(result.percentFeeMinor).toBe(121);
    expect(result.totalContributionProfitMinor).toBe(result.contributionProfitMinor * 100);
  });
});