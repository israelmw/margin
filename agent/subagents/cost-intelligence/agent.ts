import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Investigate supplier invoices: extract structured data, match products through explicit mappings, reconcile against purchase orders, detect duplicates and discrepancies, and calculate landed costs.",
  model: "amazon/ergo-1.0",
  reasoning: "high",
});