import { defineAgent } from "eve";

export default defineAgent({
  model: "amazon/ergo-1.0",
  reasoning: "high",
  limits: {
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 500_000 ||
      window.outputTokens >= 50_000 ||
      (window.costUsd ?? 0) >= 0.75,
    sessionTimeoutMs: 7 * 24 * 60 * 60 * 1000,
  },
});