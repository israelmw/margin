import { Decimal, allocateMinor, sumMinor, toMinor } from "./money";

export type AllocationMethod = "by_quantity" | "by_value" | "by_weight" | "by_volume" | "manual";

export interface FxRateSnapshot {
  base: string;
  quote: string;
  rate: string;
  asOf?: string;
}

export interface LandedCostLineInput {
  variantId: string;
  quantity: number;
  unitCostMinor: number;
  currency: string;
  weightGrams?: number | null;
  volumeCubicCm?: number | null;
}

export interface AcquisitionExpenseInput {
  id: string;
  kind: string;
  amountMinor: number;
  currency: string;
  recoverableTaxMinor?: number;
  allocationMethod: AllocationMethod;
  manualAllocations?: Record<string, number>;
}

export interface LandedCostLineResult {
  variantId: string;
  quantity: number;
  merchandiseMinor: number;
  allocatedExpenseMinor: number;
  landedTotalMinor: number;
  landedUnitCostMinor: number;
  allocations: { expenseId: string; amountMinor: number }[];
}

export interface LandedCostResult {
  baseCurrency: string;
  lines: LandedCostLineResult[];
  totalMerchandiseMinor: number;
  totalExpensesMinor: number;
  totalLandedMinor: number;
  reconciles: boolean;
  warnings: string[];
}

export function convertMinor(
  amountMinor: number,
  fromCurrency: string,
  toCurrency: string,
  rates: FxRateSnapshot[],
): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return Math.round(amountMinor);

  const direct = rates.find((r) => r.base.toUpperCase() === from && r.quote.toUpperCase() === to);
  if (direct) {
    return new Decimal(amountMinor).mul(direct.rate).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
  }
  const inverse = rates.find((r) => r.base.toUpperCase() === to && r.quote.toUpperCase() === from);
  if (inverse) {
    return new Decimal(amountMinor).div(inverse.rate).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
  }
  throw new Error(`Missing exchange rate ${from}/${to}`);
}

export function allocateExpense(
  amountMinor: number,
  lines: LandedCostLineInput[],
  method: AllocationMethod,
  manualAllocations?: Record<string, number>,
): { allocations: number[]; warning?: string } {
  if (lines.length === 0) return { allocations: [] };
  if (method === "manual") {
    const values = lines.map((line) => Math.max(0, Math.round(manualAllocations?.[line.variantId] ?? 0)));
    const manualTotal = sumMinor(values);
    if (manualTotal !== amountMinor) {
      const adjusted = allocateMinor(amountMinor - manualTotal, lines.map(() => 1)).map(
        (extra, index) => values[index] + extra,
      );
      return {
        allocations: adjusted,
        warning: "Manual allocations did not reconcile; residual distributed evenly.",
      };
    }
    return { allocations: values };
  }

  let weights: number[];
  let warning: string | undefined;
  switch (method) {
    case "by_value":
      weights = lines.map((line) => line.quantity * line.unitCostMinor);
      break;
    case "by_weight": {
      const withWeight = lines.filter((line) => (line.weightGrams ?? 0) > 0);
      if (withWeight.length === 0) {
        weights = lines.map((line) => line.quantity);
        warning = "Weight data missing; allocated by quantity instead.";
      } else {
        weights = lines.map((line) => (line.weightGrams ?? 0) * line.quantity);
      }
      break;
    }
    case "by_volume": {
      const withVolume = lines.filter((line) => (line.volumeCubicCm ?? 0) > 0);
      if (withVolume.length === 0) {
        weights = lines.map((line) => line.quantity);
        warning = "Volume data missing; allocated by quantity instead.";
      } else {
        weights = lines.map((line) => (line.volumeCubicCm ?? 0) * line.quantity);
      }
      break;
    }
    case "by_quantity":
    default:
      weights = lines.map((line) => line.quantity);
      break;
  }

  return { allocations: allocateMinor(amountMinor, weights), warning };
}

export function calculateLandedCost(input: {
  baseCurrency: string;
  lines: LandedCostLineInput[];
  expenses: AcquisitionExpenseInput[];
  fxRates?: FxRateSnapshot[];
}): LandedCostResult {
  const fxRates = input.fxRates ?? [];
  const warnings: string[] = [];

  const merchandise = input.lines.map((line) =>
    convertMinor(line.quantity * line.unitCostMinor, line.currency, input.baseCurrency, fxRates),
  );

  const perLineExpenses = input.lines.map(() => 0);
  const perLineAllocations: { expenseId: string; amountMinor: number }[][] = input.lines.map(() => []);

  let totalExpensesMinor = 0;
  for (const expense of input.expenses) {
    const nonRecoverable = Math.max(0, expense.amountMinor - (expense.recoverableTaxMinor ?? 0));
    const converted = convertMinor(nonRecoverable, expense.currency, input.baseCurrency, fxRates);
    totalExpensesMinor += converted;

    const { allocations, warning } = allocateExpense(
      converted,
      input.lines,
      expense.allocationMethod,
      expense.manualAllocations,
    );
    if (warning) warnings.push(`${expense.kind}: ${warning}`);

    allocations.forEach((amount, index) => {
      perLineExpenses[index] += amount;
      perLineAllocations[index].push({ expenseId: expense.id, amountMinor: amount });
    });
  }

  const lines: LandedCostLineResult[] = input.lines.map((line, index) => {
    const landedTotalMinor = merchandise[index] + perLineExpenses[index];
    const landedUnitCostMinor =
      line.quantity > 0
        ? new Decimal(landedTotalMinor).div(line.quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber()
        : 0;
    return {
      variantId: line.variantId,
      quantity: line.quantity,
      merchandiseMinor: merchandise[index],
      allocatedExpenseMinor: perLineExpenses[index],
      landedTotalMinor,
      landedUnitCostMinor,
      allocations: perLineAllocations[index],
    };
  });

  const totalMerchandiseMinor = sumMinor(merchandise);
  const totalLandedMinor = sumMinor(lines.map((line) => line.landedTotalMinor));
  const reconciles =
    totalLandedMinor === totalMerchandiseMinor + totalExpensesMinor &&
    sumMinor(lines.map((line) => line.allocatedExpenseMinor)) === totalExpensesMinor;

  return {
    baseCurrency: input.baseCurrency,
    lines,
    totalMerchandiseMinor,
    totalExpensesMinor,
    totalLandedMinor,
    reconciles,
    warnings,
  };
}

export function weightedAverageCost(input: {
  existingQuantity: number;
  existingUnitCostMinor: number;
  receivedQuantity: number;
  receivedUnitCostMinor: number;
}): number {
  const totalQuantity = input.existingQuantity + input.receivedQuantity;
  if (totalQuantity <= 0) return input.receivedUnitCostMinor;
  const totalValue =
    input.existingQuantity * input.existingUnitCostMinor + input.receivedQuantity * input.receivedUnitCostMinor;
  return new Decimal(totalValue).div(totalQuantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function toMinorUnits(value: string | number, currency: string): number {
  return toMinor(value, currency);
}