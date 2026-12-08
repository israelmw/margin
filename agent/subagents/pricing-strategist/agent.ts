import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Calculate target-margin prices, solve percentage-fee algebra, simulate alternatives and explain trade-offs. Never presents projected demand as guaranteed.",
  model: "amazon/ergo-1.0",
  reasoning: "high",
});