import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, ShieldAlert } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { getProductDetail } from "@/lib/margin/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/misc";
import { PriceSimulator } from "@/components/price-simulator";
import { formatBps, formatDate, formatDateTime, formatMoney, severityColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession();
  const data = await getProductDetail(session.orgId, id);
  if (!data) notFound();

  const { variant, product, economics, recommendation } = data;

  return (
    <div className="space-y-6">
      <Link href="/profitability" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-text">
        <ArrowLeft className="h-3.5 w-3.5" /> Profitability explorer
      </Link>

      <PageHeader
        title={product.title}
        description={`${variant.sku} · ${data.sales.units} units sold in the last 30 days · ${data.sales.orders} orders`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="outline">{variant.currency}</Badge>
            {data.findings.some((finding) => finding.status === "open") ? (
              <Badge variant="danger">open finding</Badge>
            ) : (
              <Badge variant="lime">monitored</Badge>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-faint">Selling price</p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums">{formatMoney(variant.priceMinor)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-faint">Reported cost</p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums text-muted">
            {formatMoney(variant.reportedCostMinor)}
          </p>
          <p className="mt-1 text-[10px] text-faint">{formatBps(economics.reportedGrossMarginBps)} gross</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-faint">Landed cost</p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums">{formatMoney(variant.landedCostMinor)}</p>
          <p className="mt-1 text-[10px] text-faint">{formatBps(economics.grossMarginBps)} gross</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-faint">Variable selling costs</p>
          <p className="mt-1.5 text-xl font-semibold tabular-nums">
            {formatMoney(data.fixedVariableMinor + economics.percentFeeMinor)}
          </p>
          <p className="mt-1 text-[10px] text-faint">incl. {formatBps(data.percentFeeBps)} fee</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-faint">Contribution profit</p>
          <p
            className={`mt-1.5 text-xl font-semibold tabular-nums ${
              economics.contributionProfitMinor < 0 ? "text-danger" : "text-lime"
            }`}
          >
            {formatMoney(economics.contributionProfitMinor)}
          </p>
          <p className="mt-1 text-[10px] text-faint">per unit · estimated</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-faint">Contribution margin</p>
          <p
            className={`mt-1.5 text-xl font-semibold tabular-nums ${
              economics.contributionMarginBps < 1000 ? "text-warn" : "text-text"
            }`}
          >
            {formatBps(economics.contributionMarginBps)}
          </p>
          <p className="mt-1 text-[10px] text-faint">
            target {formatBps(data.policy?.targetContributionMarginBps ?? 2000)}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Real cost breakdown</CardTitle>
            <p className="text-xs text-muted">Per-unit economics with data sources</p>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between border-b border-line py-2">
              <span className="text-muted">Net selling price</span>
              <span className="font-mono">{formatMoney(economics.netSellingPriceMinor)}</span>
            </div>
            <div className="flex justify-between border-b border-line py-2">
              <span className="text-muted">Landed acquisition cost</span>
              <span className="font-mono">−{formatMoney(economics.landedCostMinor)}</span>
            </div>
            {data.expenses.map((expense) => (
              <div key={expense.id} className="flex items-center justify-between border-b border-line py-2">
                <span className="text-muted">
                  {expense.kind.replaceAll("_", " ")}
                  <span className="ml-2 text-[10px] text-faint">
                    {expense.source === "estimate" || expense.source === "invoice_estimate"
                      ? "estimate"
                      : expense.source}
                  </span>
                </span>
                <span className="font-mono">
                  −
                  {expense.percentBps > 0
                    ? `${formatBps(expense.percentBps)} (${formatMoney(
                        Math.round((economics.netSellingPriceMinor * expense.percentBps) / 10000),
                      )})`
                    : formatMoney(expense.amountMinor)}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-2 font-medium">
              <span>Contribution profit</span>
              <span className={economics.contributionProfitMinor < 0 ? "text-danger" : "text-lime"}>
                {formatMoney(economics.contributionProfitMinor)} · {formatBps(economics.contributionMarginBps)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Price recommendation</CardTitle>
            <p className="text-xs text-muted">
              Target {formatBps(data.policy?.targetContributionMarginBps ?? 2000)} contribution margin
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-faint">Current</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-muted">
                  {formatMoney(variant.priceMinor)}
                </p>
              </div>
              <span className="pb-1 text-faint">→</span>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-faint">Recommended</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-lime">
                  {formatMoney(recommendation.roundedListPriceMinor)}
                </p>
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-muted">
              <p>
                At the recommended price: {formatMoney(recommendation.contributionProfitMinor)} contribution
                per unit ({formatBps(recommendation.contributionMarginBps)}).
              </p>
              <p>
                Includes {formatBps(data.percentFeeBps)} percentage fees solved algebraically and respects
                the configured maximum price change of {formatBps(data.policy?.maxPriceChangeBps ?? 2500)}.
              </p>
              {!recommendation.feasible ? (
                <p className="text-danger">{recommendation.reason}</p>
              ) : null}
            </div>
            <p className="rounded-md border border-line bg-ink-3/50 p-3 text-[11px] text-faint">
              Recommendations are proposals, not executed changes. Margin's agent creates an exact
              before/after proposal and waits for approval.
            </p>
          </CardContent>
        </Card>
      </div>

      <PriceSimulator
        initialPriceMinor={variant.priceMinor}
        landedCostMinor={variant.landedCostMinor}
        fixedVariableCostsMinor={data.fixedVariableMinor}
        percentFeeBps={data.percentFeeBps}
        units={Math.max(1, data.sales.units)}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Cost history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.snapshots.length === 0 ? (
              <p className="text-xs text-muted">No cost snapshots recorded.</p>
            ) : (
              data.snapshots.map((snapshot) => (
                <div key={snapshot.id} className="flex items-center justify-between border-b border-line py-2 text-xs">
                  <div>
                    <p className="font-medium">{snapshot.kind.replaceAll("_", " ")}</p>
                    <p className="text-[10px] text-faint">
                      {snapshot.sourceType} · {formatDate(snapshot.effectiveAt)}
                    </p>
                  </div>
                  <span className="font-mono">{formatMoney(snapshot.unitCostMinor)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Connected mappings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.mappings.map(({ mapping, connection }) => (
              <div key={mapping.id} className="rounded-md border border-line bg-ink-3/50 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{connection.displayName}</span>
                  <Badge variant={mapping.isVerified ? "lime" : "warn"}>
                    {mapping.isVerified ? "verified" : mapping.confidence + "%"}
                  </Badge>
                </div>
                <p className="mt-1 truncate font-mono text-[10px] text-faint">{mapping.externalId}</p>
                <p className="mt-1 text-[10px] text-faint">origin: {mapping.origin}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Channel prices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.channelPrices.map((price) => (
              <div key={price.id} className="flex items-center justify-between border-b border-line py-2 text-xs">
                <span className="text-muted">{price.channel.replaceAll("_", " ")}</span>
                <span className="font-mono">{formatMoney(price.priceMinor)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Source documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.invoiceLines.length === 0 ? (
              <p className="text-xs text-muted">No supplier invoices reference this product yet.</p>
            ) : (
              data.invoiceLines.map(({ line, invoice }) => (
                <div key={line.id} className="flex items-center justify-between rounded-md border border-line bg-ink-3/50 p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-faint" />
                    <div>
                      <p className="font-medium">{invoice.number}</p>
                      <p className="text-[10px] text-faint">
                        {line.quantity} units @ {formatMoney(line.unitCostMinor)} · {invoice.status}
                      </p>
                    </div>
                  </div>
                  <Badge variant={line.matchStatus === "matched" ? "lime" : "warn"}>{line.matchStatus}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Agent findings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.findings.length === 0 ? (
              <p className="text-xs text-muted">No findings for this product.</p>
            ) : (
              data.findings.map((finding) => (
                <div key={finding.id} className="rounded-md border border-line bg-ink-3/50 p-3">
                  <div className="flex items-center gap-2">
                    <Badge className={severityColor(finding.severity)}>{finding.severity}</Badge>
                    <span className="text-[10px] text-faint">{formatDateTime(finding.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium">{finding.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{finding.detail}</p>
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-faint">
                    <ShieldAlert className="h-3 w-3" /> Estimated impact {formatMoney(finding.impactMinor)}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}