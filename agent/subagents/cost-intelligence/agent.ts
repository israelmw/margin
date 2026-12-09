import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Investigate supplier invoices: extract structured data, match products through explicit mappings, reconcile against purchase orders, detect duplicates and discrepancies, and calculate landed costs.",
  model: process.env.MARGIN_SUBAGENT_MODEL ?? "zai/glm-5.3-flash",
  reasoning: "low",
});