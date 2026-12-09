import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Calculate target-margin prices, solve percentage-fee algebra, simulate alternatives and explain trade-offs. Never presents projected demand as guaranteed.",
  model: process.env.MARGIN_SUBAGENT_MODEL ?? "zai/glm-5.3-flash",
  reasoning: "low",
});