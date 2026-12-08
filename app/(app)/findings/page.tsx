import Link from "next/link";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { getFindings } from "@/lib/margin/queries";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDateTime, formatMoney, severityColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FindingsPage() {
  const session = await requireSession();
  const rows = await getFindings(session.orgId);
  const open = rows.filter((row) => row.finding.status === "open");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Findings"
        description="Evidence-backed problems and opportunities discovered by Margin's agents. Estimated impact is projected, not realized profit."
        actions={<Badge variant="outline">{open.length} open</Badge>}
      />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldAlert className="h-8 w-8" />}
            title="No findings yet"
            description="Run an investigation or wait for the daily profitability audit. Findings will include evidence and recommended actions."
          />
        </Card>
      ) : (
        <div className="grid gap-3">
          {rows.map(({ finding, variant, product }) => (
            <Card key={finding.id} className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={severityColor(finding.severity)}>{finding.severity}</Badge>
                    <Badge variant="outline">{finding.kind.replaceAll("_", " ")}</Badge>
                    <span className="text-[10px] text-faint">{finding.confidence}% confidence</span>
                    <span className="text-[10px] text-faint">· {formatDateTime(finding.createdAt)}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-medium">{finding.title}</h3>
                  <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-muted">{finding.detail}</p>
                  {finding.recommendedAction ? (
                    <p className="mt-2 text-xs text-text">
                      <span className="text-faint">Recommended: </span>
                      {finding.recommendedAction}
                    </p>
                  ) : null}
                  {variant && product ? (
                    <Link
                      href={`/products/${variant.id}`}
                      className="mt-3 inline-flex items-center gap-1 text-[11px] text-lime hover:underline"
                    >
                      {product.title} · {variant.sku} <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ) : null}
                </div>
                <div className="shrink-0 md:text-right">
                  <p className="text-[11px] uppercase tracking-wider text-faint">Estimated impact</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-danger">
                    {formatMoney(finding.impactMinor, finding.impactCurrency)}
                  </p>
                  <p className="mt-1 text-[10px] text-faint">projected</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
