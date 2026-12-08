import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Monitor SKU-level profitability: detect negative contribution margins, below-target margins, missing landed costs, channel price inconsistencies and estimated avoidable losses.",
  model: "amazon/ergo-1.0",
  reasoning: "high",
});