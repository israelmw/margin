import { Decimal, applyBps } from "./money";

export type PriceRounding = "none" | "up_to_cents" | "up_to_whole" | "psychological_99";

export interface RequiredPriceInput {
  /** Costs that do not vary with the selling price, in minor units. */
  fixedVariableCostsMinor: number;
  /** Percentage fee charged on net sales, e.g. payment processing. */
  percentFeeBps?: number;
  /** Target contribution margin on net sales. */
  targetContributionMarginBps: number;
  /** Expected discount off list price. */
  discountBps?: number;
  rounding?: PriceRounding;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  /** Current price used to enforce maximum change policies. */
  currentPriceMinor?: number;
  maxPriceChangeBps?: number;
  minPriceChangeBps?: number;
}

export interface RequiredPriceResult {
  requiredNetPriceMinor: number;
  requiredListPriceMinor: number;
  roundedListPriceMinor: number;
  percentFeeMinor: number;
  contributionProfitMinor: number;
  contributionMarginBps: number;
  feasible: boolean;
  reason?: string;
}

export function roundPrice(priceMinor: number, rounding: PriceRounding): number {
  switch (rounding) {
    case "none":
      return Math.round(priceMinor);
    case "up_to_whole":
      return Math.ceil(priceMinor / 100) * 100;
    case "psychological_99": {
      const whole = Math.floor(priceMinor / 100) * 100;
      const candidate = whole + 99;
      return candidate >= priceMinor ? candidate : candidate + 100;
    }
    case "up_to_cents":
    default:
      return Math.ceil(priceMinor);
  }
}

/**
 * Solve for the list price that achieves a target contribution margin when a
 * percentage fee is charged on net sales and discounts reduce the list price.
 *
 * net = list * (1 - discount)
 * contribution = net - fixed - fee(net)
 * contribution / net = target  =>  net * (1 - fee - target) = fixed
 */
export function calculateRequiredPrice(input: RequiredPriceInput): RequiredPriceResult {
  const feeBps = input.percentFeeBps ?? 0;
  const discountBps = input.discountBps ?? 0;
  const denominator = 10000 - feeBps - input.targetContributionMarginBps;

  if (denominator <= 0) {
    return {
      requiredNetPriceMinor: 0,
      requiredListPriceMinor: 0,
      roundedListPriceMinor: 0,
      percentFeeMinor: 0,
      contributionProfitMinor: 0,
      contributionMarginBps: 0,
      feasible: false,
      reason: "Target margin plus percentage fees leaves no room to cover fixed costs.",
    };
  }

  const requiredNet = new Decimal(input.fixedVariableCostsMinor)
    .mul(10000)
    .div(denominator);
  const requiredNetPriceMinor = requiredNet.toDecimalPlaces(0, Decimal.ROUND_CEIL).toNumber();

  const requiredList = requiredNet.div(new Decimal(10000 - discountBps).div(10000));
  const requiredListPriceMinor = requiredList.toDecimalPlaces(0, Decimal.ROUND_CEIL).toNumber();

  let rounded = roundPrice(requiredListPriceMinor, input.rounding ?? "up_to_cents");

  if (input.minPriceMinor !== undefined) rounded = Math.max(rounded, input.minPriceMinor);
  if (input.maxPriceMinor !== undefined) rounded = Math.min(rounded, input.maxPriceMinor);

  if (input.currentPriceMinor !== undefined && input.currentPriceMinor > 0) {
    const maxIncrease = input.maxPriceChangeBps
      ? applyBps(input.currentPriceMinor, input.maxPriceChangeBps)
      : Number.POSITIVE_INFINITY;
    const maxDecrease = input.minPriceChangeBps
      ? applyBps(input.currentPriceMinor, input.minPriceChangeBps)
      : Number.POSITIVE_INFINITY;
    rounded = Math.min(rounded, input.currentPriceMinor + maxIncrease);
    rounded = Math.max(rounded, input.currentPriceMinor - maxDecrease);
  }

  const percentFeeMinor = applyBps(applyBps(rounded, 10000 - discountBps), feeBps);
  const netAfterDiscount = rounded - applyBps(rounded, discountBps);
  const contributionProfitMinor = netAfterDiscount - input.fixedVariableCostsMinor - percentFeeMinor;
  const contributionMarginBps =
    netAfterDiscount === 0
      ? 0
      : new Decimal(contributionProfitMinor)
          .div(netAfterDiscount)
          .mul(10000)
          .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
          .toNumber();

  return {
    requiredNetPriceMinor,
    requiredListPriceMinor,
    roundedListPriceMinor: rounded,
    percentFeeMinor,
    contributionProfitMinor,
    contributionMarginBps,
    feasible: true,
  };
}

export interface WhatIfInput {
  sellingPriceMinor: number;
  landedCostMinor: number;
  fixedVariableCostsMinor: number;
  percentFeeBps?: number;
  discountBps?: number;
  expectedReturnCostMinor?: number;
  units?: number;
}

export function simulatePrice(input: WhatIfInput) {
  const units = Math.max(1, Math.round(input.units ?? 1));
  const discountMinor = applyBps(input.sellingPriceMinor, input.discountBps ?? 0);
  const net = input.sellingPriceMinor - discountMinor;
  const fee = applyBps(net, input.percentFeeBps ?? 0);
  const perUnitContribution =
    net - input.landedCostMinor - input.fixedVariableCostsMinor - fee - (input.expectedReturnCostMinor ?? 0);
  return {
    netSellingPriceMinor: net,
    percentFeeMinor: fee,
    contributionProfitMinor: perUnitContribution,
    contributionMarginBps:
      net === 0 ? 0 : new Decimal(perUnitContribution).div(net).mul(10000).toDecimalPlaces(0).toNumber(),
    totalContributionProfitMinor: perUnitContribution * units,
  };
}