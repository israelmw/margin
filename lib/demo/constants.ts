export const DEMO_ORG_NAME = "Northstar Supply";
export const DEMO_ORG_SLUG = "northstar-supply";
export const DEMO_USER_EMAIL = "operator@northstar.example";
export const DEMO_USER_NAME = "Northstar Operator";

export const SIGNATURE_SKU = "NS-BTL-025";
export const SIGNATURE_PRODUCT_SKU = "NS-BTL-025";
export const SIGNATURE_INVOICE_NUMBER = "INV-2401";
export const SIGNATURE_PO_NUMBER = "PO-2401";

export const DEMO_NOW = new Date("2026-12-08T12:00:00.000Z");
export const DEMO_ORDER_DAYS = 40;
export const DEMO_PRODUCT_COUNT = 120;

export const SIGNATURE_ECONOMICS = {
  priceMinor: 2500,
  reportedCostMinor: 1000,
  landedCostMinor: 1300,
  freightMinor: 15000,
  dutyMinor: 10000,
  localTransportMinor: 5000,
  quantity: 100,
  shippingMinor: 400,
  advertisingMinor: 500,
  returnsMinor: 100,
  paymentFeeBps: 400,
  targetContributionMarginBps: 2000,
} as const;

export function demoSessionExpiry(): Date {
  return new Date(Date.now() + 24 * 60 * 60 * 1000);
}