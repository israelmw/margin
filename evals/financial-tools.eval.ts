import { defineEval } from "eve/evals";
import { equals, includes } from "eve/evals/expect";
import type config from "./evals.config";

export default defineEval<typeof config>({
  description: "The agent uses deterministic financial tools for contribution margin and target price.",
  timeoutMs: 300000,
  async test(t) {
    const { token, signatureVariantId } = t.context;
    const turn = await t.send(
      `Use calculateContributionMargin and calculateRequiredPrice for variant ${signatureVariantId}. Report the exact contribution profit, contribution margin and required price.`,
      { headers: { cookie: `margin_session=${token}` } },
    );
    t.calledTool("calculateContributionMargin");
    t.calledTool("calculateRequiredPrice");

    const marginCall = turn.toolCalls.find((call) => call.name === "calculateContributionMargin");
    const priceCall = turn.toolCalls.find((call) => call.name === "calculateRequiredPrice");
    const marginOutput = marginCall?.output as
      | { economics?: { contributionProfitMinor?: number; contributionMarginBps?: number } }
      | undefined;
    const priceOutput = priceCall?.output as
      | { recommendation?: { feasible?: boolean; contributionMarginBps?: number } }
      | undefined;

    t.check(marginOutput?.economics?.contributionProfitMinor, equals(400));
    t.check(marginOutput?.economics?.contributionMarginBps, equals(1600));
    t.check(priceOutput?.recommendation?.feasible, equals(true));
    t.check((priceOutput?.recommendation?.contributionMarginBps ?? 0) >= 2000, equals(true));
    t.check(turn.reply ?? "", includes("Required price"));
  },
});
