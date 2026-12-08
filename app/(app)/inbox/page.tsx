import { eq } from "drizzle-orm";
import { FileText } from "lucide-react";
import { requireSession } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { invoiceLines } from "@/lib/db/schema";
import { getInvoices } from "@/lib/margin/queries";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InvestigateButton, UploadInvoiceButton } from "@/components/invoice-actions";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "lime" | "warn" | "danger" | "default"> = {
  received: "warn",
  extracted: "default",
  reconciled: "default",
  costed: "lime",
  paid: "lime",
  duplicate: "danger",
  needs_review: "warn",
};

export default async function InboxPage() {
  const session = await requireSession();
  const rows = await getInvoices(session.orgId);
  const lines = await db.select().from(invoiceLines).where(eq(invoiceLines.orgId, session.orgId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inbox"
        description="Supplier invoices and financial documents. Upload a PDF or process the seeded invoice to start an autonomous investigation."
        actions={<UploadInvoiceButton />}
      />

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title="No invoices yet"
            description="Upload a supplier invoice PDF or connect an ERP to receive documents automatically."
            action={<UploadInvoiceButton />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Extraction</TableHead>
                <TableHead>Lines</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ invoice, supplier }) => {
                const invoiceLineRows = lines.filter((line) => line.invoiceId === invoice.id);
                const matched = invoiceLineRows.filter((line) => line.matchStatus === "matched").length;
                const discrepancies = invoiceLineRows.filter((line) => line.discrepancy).length;
                const extraction = invoice.extraction as { status?: string; method?: string };
                const isSignature = invoice.number === "INV-2401";
                return (
                  <TableRow key={invoice.id} className={isSignature ? "bg-lime/[0.03]" : undefined}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-faint" />
                        <div>
                          <p className="text-xs font-medium">
                            {invoice.number}
                            {isSignature ? (
                              <Badge variant="lime" className="ml-2">
                                signature scenario
                              </Badge>
                            ) : null}
                          </p>
                          <p className="text-[10px] text-faint">{invoice.source}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted">{supplier?.name ?? "Unknown supplier"}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[invoice.status] ?? "default"}>{invoice.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-[11px] text-muted">
                        {extraction.status ?? "pending"}
                        {extraction.method ? ` · ${extraction.method}` : ""}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-[11px] text-muted">
                        {invoiceLineRows.length === 0
                          ? "—"
                          : `${matched}/${invoiceLineRows.length} matched`}
                        {discrepancies > 0 ? (
                          <span className="ml-1 text-warn">· {discrepancies} discrepancy</span>
                        ) : null}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatMoney(invoice.totalMinor, invoice.currency)}
                    </TableCell>
                    <TableCell className="text-[11px] text-muted">{formatDate(invoice.issuedAt)}</TableCell>
                    <TableCell className="text-right">
                      {invoice.status === "duplicate" ? (
                        <Badge variant="danger">blocked</Badge>
                      ) : (
                        <InvestigateButton
                          invoiceId={invoice.id}
                          label={isSignature ? "Run investigation" : "Investigate"}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}