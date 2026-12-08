import { CheckCheck, ShieldCheck } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { getProposals } from "@/lib/margin/queries";
import { ApprovalActions } from "@/components/approval-actions";
import { AutoRefresh } from "@/components/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDateTime, formatMoney, statusColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface BeforeAfterAction {
  type: string;
  sku: string;
  connectionName: string;
  before: Record<string, number>;
  after: Record<string, number>;
}

function describeValue(value: Record<string, number>) {
  if ("unitCostMinor" in value) return formatMoney(value.unitCostMinor);
  if ("priceMinor" in value) return formatMoney(value.priceMinor);
  return JSON.stringify(value);
}

export default async function ApprovalsPage() {
  const session = await requireSession();
  const { proposals, executions, verifications } = await getProposals(session.orgId);
  const pending = proposals.filter((proposal) => proposal.status === "pending");
  const history = proposals.filter((proposal) => proposal.status !== "pending");

  return (
    <div className="space-y-6">
      <AutoRefresh intervalMs={5000} />
      <PageHeader
        title="Approval center"
        description="Every financial mutation requires authorization for an exact, immutable payload. Approval expires and cannot be reused for different changes."
      />

      <div className="space-y-4">
        <h2 className="text-sm font-medium">Pending decisions</h2>
        {pending.length === 0 ? (
          <Card>
            <EmptyState
              icon={<CheckCheck className="h-8 w-8" />}
              title="No pending approvals"
              description="When Margin finds a correctable profit leak, it will propose exact changes here and wait for your decision."
            />
          </Card>
        ) : (
          pending.map((proposal) => {
            const beforeAfter = (proposal.beforeAfter as { actions?: BeforeAfterAction[] }).actions ?? [];
            return (
              <Card key={proposal.id} className="overflow-hidden">
                <CardHeader className="border-b border-line">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="warn">awaiting approval</Badge>
                        <span className="text-[10px] text-faint">
                          expires {formatDateTime(proposal.expiresAt)}
                        </span>
                      </div>
                      <CardTitle className="mt-2 text-base">{proposal.title}</CardTitle>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                        {proposal.rationale}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-faint">Estimated impact</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-lime">
                        {formatMoney(proposal.impactMinor, proposal.impactCurrency)}
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="space-y-2">
                    {beforeAfter.map((action, index) => (
                      <div
                        key={`${proposal.id}-${index}`}
                        className="flex flex-col gap-2 rounded-md border border-line bg-ink-3/50 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-medium">
                            {action.type === "update_cost" ? "Update operational cost" : "Update selling price"} · {action.sku}
                          </p>
                          <p className="text-[10px] text-faint">{action.connectionName}</p>
                        </div>
                        <div className="flex items-center gap-3 font-mono">
                          <span className="text-muted line-through">{describeValue(action.before)}</span>
                          <span className="text-faint">→</span>
                          <span className="text-lime">{describeValue(action.after)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex items-center gap-1.5 text-[11px] text-faint">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Payload hash {proposal.payloadHash.slice(0, 20)}… · approval applies only to these
                      actions
                    </p>
                    <ApprovalActions proposalId={proposal.id} sessionId={proposal.sessionId} />
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-sm font-medium">Decision history</h2>
        <Card>
          {history.length === 0 ? (
            <EmptyState
              title="No decisions yet"
              description="Approved and rejected proposals will be recorded here with execution and verification results."
            />
          ) : (
            <div className="divide-y divide-line">
              {history.map((proposal) => {
                const proposalExecutions = executions.filter(
                  (execution) => execution.proposalId === proposal.id,
                );
                const proposalVerifications = verifications.filter(
                  (verification) => verification.proposalId === proposal.id,
                );
                return (
                  <div key={proposal.id} className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={statusColor(proposal.status)}>{proposal.status}</Badge>
                      <span className="text-xs font-medium">{proposal.title}</span>
                      <span className="ml-auto text-[10px] text-faint">
                        {formatDateTime(proposal.decidedAt)}
                      </span>
                    </div>
                    {proposalExecutions.length > 0 ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {proposalExecutions.map((execution) => {
                          const verification = proposalVerifications.find(
                            (item) => item.executionId === execution.id,
                          );
                          return (
                            <div
                              key={execution.id}
                              className="rounded-md border border-line bg-ink-3/50 p-3 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-medium">{execution.operation}</span>
                                <Badge variant={execution.status === "succeeded" ? "lime" : "danger"}>
                                  {execution.status}
                                </Badge>
                              </div>
                              <p className="mt-1 text-[10px] text-faint">
                                {verification
                                  ? verification.passed
                                    ? "Read-after-write verification passed"
                                    : "Verification failed"
                                  : "No verification record"}
                              </p>
                              {execution.error ? (
                                <p className="mt-1 text-[10px] text-danger">{execution.error}</p>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}