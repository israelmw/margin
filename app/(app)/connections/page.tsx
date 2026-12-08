import { Cable, CheckCircle2, Clock, Database, FileSpreadsheet, PlugZap } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { getConnections } from "@/lib/margin/queries";
import { INTEGRATIONS } from "@/lib/commerce/registry";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { CsvImport } from "@/components/csv-import";
import { ShopifyConnect } from "@/components/shopify-connect";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, { label: string; variant: "lime" | "warn" | "danger" | "default" | "outline" }> = {
  connected: { label: "connected", variant: "lime" },
  demo: { label: "demo data", variant: "warn" },
  disconnected: { label: "disconnected", variant: "default" },
  error: { label: "error", variant: "danger" },
};

export default async function ConnectionsPage() {
  const session = await requireSession();
  const connections = await getConnections(session.orgId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Connections"
        description="Margin is an intelligence layer, not a system replacement. Each connection declares capabilities and source-of-truth ownership."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {connections.map((connection) => {
          const status = STATUS_BADGE[connection.status] ?? STATUS_BADGE.disconnected;
          const capabilities = Object.entries(connection.capabilities)
            .filter(([, enabled]) => enabled)
            .map(([name]) => name);
          return (
            <Card key={connection.id}>
              <CardHeader className="flex-row items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-white/5">
                    {connection.provider === "demo_erp" ? (
                      <Database className="h-4 w-4 text-lime" />
                    ) : connection.provider === "csv" ? (
                      <FileSpreadsheet className="h-4 w-4 text-lime" />
                    ) : (
                      <Cable className="h-4 w-4 text-lime" />
                    )}
                  </div>
                  <div>
                    <CardTitle>{connection.displayName}</CardTitle>
                    <p className="mt-0.5 text-[11px] text-faint">
                      {connection.provider} · last sync {formatDateTime(connection.lastSyncAt)}
                    </p>
                  </div>
                </div>
                <Badge variant={status.variant}>{status.label}</Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-faint">Source of truth for</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {connection.isSourceOfTruthFor.length === 0 ? (
                      <span className="text-xs text-muted">No ownership assigned</span>
                    ) : (
                      connection.isSourceOfTruthFor.map((domain) => (
                        <Badge key={domain} variant="outline">
                          {domain.replaceAll("_", " ")}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-faint">Capabilities</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {capabilities.map((capability) => (
                      <Badge key={capability} variant="default">
                        {capability}
                      </Badge>
                    ))}
                  </div>
                </div>
                {connection.provider === "shopify" ? (
                  <p className="rounded-md border border-warn/20 bg-warn/5 p-3 text-[11px] text-warn">
                    This workspace uses simulated storefront records. No Shopify store is connected and
                    no Admin API credentials are present.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <ShopifyConnect
        connected={connections.some(
          (connection) => connection.provider === "shopify" && connection.status === "connected",
        )}
      />

      <CsvImport />

      <Card>
        <CardHeader>
          <CardTitle>Integration directory</CardTitle>
          <p className="text-xs text-muted">
            Live means exercised in this deployment. Adapter ready means the real integration is
            implemented but awaits credentials. Planned means no adapter ships.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {INTEGRATIONS.map((integration) => (
              <div key={integration.provider} className="rounded-md border border-line bg-ink-3/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">{integration.name}</p>
                  <Badge
                    variant={
                      integration.status === "live" || integration.status === "demo"
                        ? "lime"
                        : integration.status === "planned"
                          ? "outline"
                          : "warn"
                    }
                  >
                    {integration.status === "awaiting_credentials" ? "adapter ready" : integration.status}
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">{integration.description}</p>
                <p className="mt-2 flex items-start gap-1.5 text-[10px] text-faint">
                  {integration.status === "planned" ? (
                    <Clock className="mt-0.5 h-3 w-3 shrink-0" />
                  ) : integration.status === "live" || integration.status === "demo" ? (
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-lime" />
                  ) : (
                    <PlugZap className="mt-0.5 h-3 w-3 shrink-0 text-warn" />
                  )}
                  {integration.setup}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}