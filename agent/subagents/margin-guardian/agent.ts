import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Monitor SKU-level profitability: detect negative contribution margins, below-target margins, missing landed costs, channel price inconsistencies and estimated avoidable losses.",
  model: process.env.MARGIN_SUBAGENT_MODEL ?? "zai/glm-5.3-flash",
  reasoning: "low",
});