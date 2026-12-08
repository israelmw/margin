import { defineSchedule } from "eve/schedules";

export default defineSchedule({
  cron: "0 6 * * *",
  timezone: "UTC",
  content: `Run the daily profitability audit for every active organization.

1. Call listActiveOrganizations.
2. For each organization, call detectMarginAnomalies with that orgId.
3. For the most material anomalies (up to 5 per organization), call createFinding with the same orgId, including severity, confidence, estimated impact and evidence.
4. Do not create action proposals or execute mutations in a scheduled audit. A human must review findings first.
5. Finish with a concise summary of what was reviewed. Do not claim that follow-up reviews occurred unless their scheduled time has passed and you actually ran them.`,
});