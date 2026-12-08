import { requireSession } from "@/lib/auth/server";
import { getSettings } from "@/lib/margin/queries";
import { SettingsForm } from "@/components/settings-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireSession();
  const { policy, connections } = await getSettings(session.orgId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Financial policy, approval requirements and data-source ownership for this organization."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Financial policy</CardTitle>
            <p className="text-xs text-muted">Used by deterministic pricing and margin tools.</p>
          </CardHeader>
          <CardContent>
            {policy ? (
              <SettingsForm
                initial={{
                  targetContributionMarginBps: policy.targetContributionMarginBps,
                  maxPriceChangeBps: policy.maxPriceChangeBps,
                  priceRounding: policy.priceRounding,
                  costingMethod: policy.costingMethod,
                }}
                isDemo={session.isDemo}
              />
            ) : (
              <p className="text-xs text-muted">No financial policy configured.</p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Approval policy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted">
              <div className="flex items-center justify-between">
                <span>Cost updates</span>
                <Badge variant="warn">always require approval</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Price updates</span>
                <Badge variant="warn">always require approval</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>External communications</span>
                <Badge variant="warn">always require approval</Badge>
              </div>
              <p className="border-t border-line pt-3 text-[11px] text-faint">
                Approvals are bound to an exact payload hash and expire. Agents cannot approve their
                own actions, and mutation tools re-validate the recorded approval before executing.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data-source ownership</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {connections.map((connection) => (
                <div key={connection.id} className="flex items-center justify-between text-xs">
                  <span className="text-muted">{connection.displayName}</span>
                  <span className="text-right text-[11px] text-faint">
                    {connection.isSourceOfTruthFor.join(", ").replaceAll("_", " ") || "—"}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
