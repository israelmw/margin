import { describe, expect, it } from "vitest";
import {
  allocateExpense,
  calculateLandedCost,
  convertMinor,
  weightedAverageCost,
} from "../../lib/finance/landed-cost";

const signatureLines = [
  {
    variantId: "var_trail_bottle",
    quantity: 100,
    unitCostMinor: 1000,
    currency: "USD",
    weightGrams: 300,
  },
];

const signatureExpenses = [
  { id: "exp_freight", kind: "international_shipping", amountMinor: 15000, currency: "USD", allocationMethod: "by_quantity" as const },
  { id: "exp_duty", kind: "customs_duties", amountMinor: 10000, currency: "USD", allocationMethod: "by_quantity" as const },
  { id: "exp_local", kind: "local_transport", amountMinor: 5000, currency: "USD", allocationMethod: "by_quantity" as const },
];

describe("landed cost", () => {
  it("computes the signature $10 -> $13 landed cost", () => {
    const result = calculateLandedCost({
      baseCurrency: "USD",
      lines: signatureLines,
      expenses: signatureExpenses,
    });

    expect(result.totalMerchandiseMinor).toBe(100000);
    expect(result.totalExpensesMinor).toBe(30000);
    expect(result.totalLandedMinor).toBe(130000);
    expect(result.lines[0].landedUnitCostMinor).toBe(1300);
    expect(result.reconciles).toBe(true);
  });

  it("allocates by merchandise value across multiple lines and reconciles", () => {
    const result = calculateLandedCost({
      baseCurrency: "USD",
      lines: [
        { variantId: "a", quantity: 10, unitCostMinor: 1000, currency: "USD" },
        { variantId: "b", quantity: 10, unitCostMinor: 3000, currency: "USD" },
      ],
      expenses: [
        { id: "freight", kind: "freight", amountMinor: 10001, currency: "USD", allocationMethod: "by_value" },
      ],
    });
    expect(result.lines[0].allocatedExpenseMinor + result.lines[1].allocatedExpenseMinor).toBe(10001);
    expect(result.lines[0].allocatedExpenseMinor).toBe(2500);
    expect(result.lines[1].allocatedExpenseMinor).toBe(7501);
    expect(result.reconciles).toBe(true);
  });

  it("excludes recoverable taxes from landed cost", () => {
    const result = calculateLandedCost({
      baseCurrency: "USD",
      lines: signatureLines,
      expenses: [
        {
          id: "duty",
          kind: "customs_duties",
          amountMinor: 10000,
          recoverableTaxMinor: 2500,
          currency: "USD",
          allocationMethod: "by_quantity",
        },
      ],
    });
    expect(result.totalExpensesMinor).toBe(7500);
    expect(result.lines[0].landedUnitCostMinor).toBe(1075);
  });

  it("converts currencies using snapshots", () => {
    const rates = [{ base: "EUR", quote: "USD", rate: "1.08", asOf: "2026-11-01" }];
    expect(convertMinor(10000, "EUR", "USD", rates)).toBe(10800);
    expect(convertMinor(10800, "USD", "EUR", rates)).toBe(10000);
    expect(convertMinor(10000, "USD", "USD", rates)).toBe(10000);
    expect(() => convertMinor(1000, "GBP", "USD", rates)).toThrow(/Missing exchange rate/);
  });

  it("falls back to quantity when weight data is missing", () => {
    const { allocations, warning } = allocateExpense(
      900,
      [
        { variantId: "a", quantity: 1, unitCostMinor: 100, currency: "USD" },
        { variantId: "b", quantity: 2, unitCostMinor: 100, currency: "USD" },
      ],
      "by_weight",
    );
    expect(warning).toMatch(/Weight data missing/);
    expect(allocations).toEqual([300, 600]);
  });

  it("computes weighted-average inventory cost", () => {
    expect(
      weightedAverageCost({
        existingQuantity: 100,
        existingUnitCostMinor: 1000,
        receivedQuantity: 100,
        receivedUnitCostMinor: 1300,
      }),
    ).toBe(1150);
  });
});