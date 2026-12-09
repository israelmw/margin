import { defineAgent } from "eve";

export default defineAgent({
  model: process.env.MARGIN_AGENT_MODEL ?? "zai/glm-5.3-flash",
  reasoning: "low",
  limits: {
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 250_000 ||
      window.outputTokens >= 25_000 ||
      (window.costUsd ?? 0) >= 0.5,
    sessionTimeoutMs: 7 * 24 * 60 * 60 * 1000,
  },
});