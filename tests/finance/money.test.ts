import { describe, expect, it } from "vitest";
import { allocateMinor, applyBps, bpsOf, formatMoney, fromMinor, toMinor } from "../../lib/finance/money";

describe("money", () => {
  it("converts decimal amounts to minor units without float drift", () => {
    expect(toMinor("10.00", "USD")).toBe(1000);
    expect(toMinor("0.1", "USD")).toBe(10);
    expect(toMinor("19.99", "USD")).toBe(1999);
    expect(toMinor("1234.56", "USD")).toBe(123456);
  });

  it("respects zero-decimal currencies", () => {
    expect(toMinor("1500", "JPY")).toBe(1500);
    expect(fromMinor(1500, "JPY")).toBe("1500");
  });

  it("formats money", () => {
    expect(formatMoney(1300, "USD")).toBe("$13.00");
    expect(formatMoney(100000, "USD")).toBe("$1,000.00");
  });

  it("applies basis points with explicit rounding", () => {
    expect(applyBps(2500, 400)).toBe(100);
    expect(applyBps(3027, 400)).toBe(121);
    expect(bpsOf(100, 2500)).toBe(400);
  });

  it("allocates exact minor units by quantity", () => {
    expect(allocateMinor(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(allocateMinor(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });

  it("reconciles allocations exactly after rounding", () => {
    const allocations = allocateMinor(10001, [7, 11, 13, 17]);
    expect(allocations.reduce((a, b) => a + b, 0)).toBe(10001);
  });

  it("handles zero weights and negative amounts deterministically", () => {
    expect(allocateMinor(100, [0, 0])).toEqual([50, 50]);
    expect(allocateMinor(-100, [1, 1, 1])).toEqual([-34, -33, -33]);
  });
});