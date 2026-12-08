import Decimal from "decimal.js";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

const PRECISIONS: Record<string, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  CAD: 2,
  AUD: 2,
  NZD: 2,
  CHF: 2,
  MXN: 2,
  BRL: 2,
  CNY: 2,
  INR: 2,
  SGD: 2,
  HKD: 2,
  SEK: 2,
  NOK: 2,
  DKK: 2,
  PLN: 2,
  JPY: 0,
  KRW: 0,
  CLP: 0,
  VND: 0,
  ISK: 0,
};

export function currencyPrecision(currency: string): number {
  return PRECISIONS[currency.toUpperCase()] ?? 2;
}

export function currencyFactor(currency: string): Decimal {
  return new Decimal(10).pow(currencyPrecision(currency));
}

export function toMinor(value: string | number | Decimal, currency: string): number {
  const result = new Decimal(value).mul(currencyFactor(currency)).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return result.toNumber();
}

export function fromMinor(minor: number, currency: string): string {
  return new Decimal(minor).div(currencyFactor(currency)).toFixed(currencyPrecision(currency));
}

export function formatMoney(minor: number, currency: string, locale = "en-US"): string {
  const value = new Decimal(minor).div(currencyFactor(currency)).toNumber();
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: currencyPrecision(currency),
    maximumFractionDigits: currencyPrecision(currency),
  }).format(value);
}

export function applyBps(amountMinor: number, bps: number): number {
  return new Decimal(amountMinor).mul(bps).div(10000).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function bpsOf(partMinor: number, wholeMinor: number): number {
  if (wholeMinor === 0) return 0;
  return new Decimal(partMinor).div(wholeMinor).mul(10000).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * Split an integer minor-unit amount across weights with exact reconciliation.
 * Uses the largest-remainder method so the allocations always sum to `totalMinor`.
 */
export function allocateMinor(totalMinor: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sign = totalMinor < 0 ? -1 : 1;
  const total = Math.abs(Math.round(totalMinor));
  const safeWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const weightSum = safeWeights.reduce((a, b) => a + b, 0);
  const effective = weightSum === 0 ? safeWeights.map(() => 1) : safeWeights;
  const effectiveSum = effective.reduce((a, b) => a + b, 0);

  const raw = effective.map((w) => (total * w) / effectiveSum);
  const floors = raw.map((value) => Math.floor(value));
  let remainder = total - floors.reduce((a, b) => a + b, 0);

  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);

  const result = [...floors];
  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    result[order[i].index] += 1;
    remainder -= 1;
  }

  return result.map((value) => value * sign);
}

export function sumMinor(values: number[]): number {
  return values.reduce((total, value) => total + Math.round(value), 0);
}

export { Decimal };