import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { getAgentActivity } from "@/lib/margin/queries";
import { AgentConsole } from "@/components/agent-console";
import { AutoRefresh } from "@/components/auto-refresh";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDateTime, statusColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const session = await requireSession();
  const { session: liveSession } = await searchParams;
  const { runs, events, scheduled } = await getAgentActivity(session.orgId);

  return (
    <div className="space-y-6">
      <AutoRefresh intervalMs={4000} />
      <PageHeader
        title="Agent activity"
        description="Observable tool executions, durable workflow states and scheduled reviews. Margin shows evidence, not hidden reasoning."
      />

      {liveSession ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Live durable session</h2>
            <Badge variant="lime">eve session</Badge>
          </div>
          <AgentConsole sessionId={liveSession} />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Runs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {runs.length === 0 ? (
              <EmptyState
                title="No investigations yet"
                description="Process a supplier invoice from the inbox to start an autonomous investigation."
              />
            ) : (
              runs.map((run) => {
                const runEvents = events.filter((event) => event.runId === run.id);
                return (
                  <div key={run.id} className="rounded-md border border-line bg-ink-3/40 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={statusColor(run.status)}>{run.status}</Badge>
                      <span className="text-xs font-medium">{run.title ?? run.kind}</span>
                      <span className="ml-auto text-[10px] text-faint">{formatDateTime(run.startedAt)}</span>
                    </div>
                    {run.summary ? <p className="mt-2 text-xs text-muted">{run.summary}</p> : null}
                    {run.sessionId ? (
                      <Link
                        href={`/activity?session=${encodeURIComponent(run.sessionId)}`}
                        className="mt-2 inline-block text-[11px] text-lime hover:underline"
                      >
                        Open durable session
                      </Link>
                    ) : null}
                    {runEvents.length > 0 ? (
                      <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                        {runEvents.map((event) => (
                          <div key={event.id} className="flex items-start gap-2 text-[11px]">
                            <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-faint" />
                            <span className="text-muted">
                              <span className="font-mono text-text">{event.toolName ?? event.type}</span>
                              {" · "}
                              {event.summary}
                              {event.durationMs ? (
                                <span className="text-faint"> ({event.durationMs}ms)</span>
                              ) : null}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scheduled reviews</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {scheduled.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                No follow-up reviews scheduled. After executing an approved plan, Margin schedules a
                profitability review.
              </p>
            ) : (
              scheduled.map((review) => (
                <div key={review.id} className="flex items-start gap-3 rounded-md border border-line bg-ink-3/50 p-3">
                  <CalendarClock className="mt-0.5 h-4 w-4 text-lime" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge className={statusColor(review.status)}>{review.status}</Badge>
                      <span className="text-[10px] text-faint">{formatDateTime(review.dueAt)}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted">{review.note}</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
