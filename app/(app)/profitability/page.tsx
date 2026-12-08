import { requireSession } from "@/lib/auth/server";
import { getProfitabilityRows } from "@/lib/margin/queries";
import { PageHeader } from "@/components/ui/misc";
import { ProfitabilityTable } from "@/components/profitability-table";

export const dynamic = "force-dynamic";

export default async function ProfitabilityPage() {
  const session = await requireSession();
  const rows = await getProfitabilityRows(session.orgId);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Profitability explorer"
        description="Product-level economics across channels. Reported gross margin uses supplier cost; contribution uses landed cost and variable selling expenses."
      />
      <ProfitabilityTable rows={rows} />
    </div>
  );
}
