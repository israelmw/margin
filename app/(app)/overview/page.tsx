import Link from "next/link";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { getOverview } from "@/lib/margin/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Stat } from "@/components/ui/misc";
import nextDynamic from "next/dynamic";

const RevenueChart = nextDynamic(
  () => import("@/components/charts/revenue-chart").then((mod) => mod.RevenueChart),
  { loading: () => <div className="h-64 animate-pulse rounded bg-hover" /> },
);
import { formatBps, formatDateTime, formatMoney, severityColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const session = await requireSession();
  const data = await getOverview(session.orgId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="The money you made, the money you kept, and the profit still leaking out of your business."
        actions={
          <Badge variant="outline">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" />
            Last {data.periodDays} days
          </Badge>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4">
          <Stat label="Revenue" value={formatMoney(data.revenueMinor)} sub={`${data.orderCount} orders`} />
        </Card>
        <Card className="p-4">
          <Stat label="Gross profit" value={formatMoney(data.grossProfitMinor)} sub="Realized, historical cost" />
        </Card>
        <Card className="p-4">
          <Stat label="Gross margin" value={formatBps(data.grossMarginBps)} sub="Realized" />
        </Card>
        <Card className="p-4">
          <Stat
            label="Contribution profit"
            value={formatMoney(data.contributionProfitMinor)}
            sub="Estimated selling costs"
            tone={data.contributionProfitMinor < 0 ? "danger" : "default"}
          />
        </Card>
        <Card className="p-4">
          <Stat
            label="Contribution margin"
            value={formatBps(data.contributionMarginBps)}
            sub="Estimated"
            tone={data.contributionMarginBps < 1000 ? "warn" : "default"}
          />
        </Card>
        <Card className="p-4">
          <Stat
            label="Profit leaking"
            value={formatMoney(data.profitAtRiskMinor)}
            sub="Open findings · projected"
            tone="danger"
          />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Revenue and gross profit</CardTitle>
              <p className="text-xs text-muted">Daily realized sales across all channels</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-lime" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-muted" /> Gross profit
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <RevenueChart data={data.daily} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Agent activity</CardTitle>
            <Link href="/activity" className="text-xs text-lime hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.timeline.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted">
                No agent activity yet. Process an invoice to start an investigation.
              </p>
            ) : (
              data.timeline.map((event) => (
                <div key={event.id} className="flex gap-3">
                  <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-text">{event.summary}</p>
                    <p className="mt-0.5 text-[10px] text-faint">
                      {event.agentName} · {event.toolName ?? event.type} · {formatDateTime(event.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Open findings</CardTitle>
            <Link href="/findings" className="text-xs text-lime hover:underline">
              {data.openFindings} open
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentFindings.map((finding) => (
              <Link
                key={finding.id}
                href="/findings"
                className="flex items-start gap-3 rounded-md border border-line bg-ink-3/50 p-3 transition-colors hover:bg-hover"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge className={severityColor(finding.severity)}>{finding.severity}</Badge>
                    <span className="text-[10px] text-faint">{finding.confidence}% confidence</span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium leading-snug">{finding.title}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    Estimated impact {formatMoney(finding.impactMinor, finding.impactCurrency)}
                  </p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Approvals and verification</CardTitle>
            <Link href="/approvals" className="text-xs text-lime hover:underline">
              Approval center
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Stat label="Pending approvals" value={String(data.pendingApprovals)} tone={data.pendingApprovals > 0 ? "warn" : "default"} />
              <Stat label="Verified actions" value={String(data.verifiedActions)} tone="lime" />
            </div>
            <div className="space-y-2">
              {data.recentExecutions.length === 0 ? (
                <p className="rounded-md border border-dashed border-line p-4 text-center text-xs text-muted">
                  No external mutations yet. Approved actions will appear here with their verification
                  results.
                </p>
              ) : (
                data.recentExecutions.map((execution) => (
                  <div key={execution.id} className="flex items-center justify-between rounded-md border border-line bg-ink-3/50 px-3 py-2">
                    <div>
                      <p className="text-xs font-medium">{execution.operation}</p>
                      <p className="text-[10px] text-faint">{formatDateTime(execution.finishedAt)}</p>
                    </div>
                    <Badge variant={execution.status === "succeeded" ? "lime" : "danger"}>
                      {execution.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
            <Link
              href="/inbox"
              className="flex items-center justify-between rounded-md border border-transparent bg-accent px-4 py-3 text-xs text-ink transition-colors hover:bg-accent-hover"
            >
              <span>Process the new supplier invoice</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}