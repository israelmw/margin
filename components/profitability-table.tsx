"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownUp, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBps, formatMoney, severityColor } from "@/lib/utils";

export interface ProfitabilityRow {
  variantId: string;
  title: string;
  sku: string;
  currency: string;
  priceMinor: number;
  reportedCostMinor: number;
  landedCostMinor: number;
  fixedVariableMinor: number;
  percentFeeBps: number;
  grossMarginBps: number;
  reportedGrossMarginBps: number;
  contributionProfitMinor: number;
  contributionMarginBps: number;
  unitsSold30d: number;
  revenue30dMinor: number;
  severity: string | null;
  channels: string[];
}

export function ProfitabilityTable({ rows }: { rows: ProfitabilityRow[] }) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<string>("all");
  const [sort, setSort] = useState<"contribution" | "revenue" | "margin">("contribution");

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    const result = rows.filter((row) => {
      if (severity !== "all" && row.severity !== severity) return false;
      if (!q) return true;
      return row.title.toLowerCase().includes(q) || row.sku.toLowerCase().includes(q);
    });
    return [...result].sort((a, b) => {
      if (sort === "revenue") return b.revenue30dMinor - a.revenue30dMinor;
      if (sort === "margin") return a.contributionMarginBps - b.contributionMarginBps;
      return a.contributionProfitMinor - b.contributionProfitMinor;
    });
  }, [rows, query, severity, sort]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search product or SKU…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
            className="h-9 rounded-[var(--radius-sm)] border border-line bg-ink-3 px-3 text-xs text-text"
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
          </select>
          <button
            onClick={() =>
              setSort((current) =>
                current === "contribution" ? "revenue" : current === "revenue" ? "margin" : "contribution",
              )
            }
            className="flex h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-ink-3 px-3 text-xs text-muted hover:text-text"
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
            {sort === "contribution" ? "Lowest profit" : sort === "revenue" ? "Revenue" : "Lowest margin"}
          </button>
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] border border-line bg-ink-2/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Reported cost</TableHead>
              <TableHead className="text-right">Landed cost</TableHead>
              <TableHead className="text-right">Variable costs</TableHead>
              <TableHead className="text-right">Gross margin</TableHead>
              <TableHead className="text-right">Contribution</TableHead>
              <TableHead>Finding</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((row) => (
              <TableRow key={row.variantId}>
                <TableCell>
                  <Link href={`/products/${row.variantId}`} prefetch={false} className="group block">
                    <p className="max-w-[220px] truncate text-xs font-medium group-hover:text-lime">
                      {row.title}
                    </p>
                    <p className="font-mono text-[10px] text-faint">{row.sku}</p>
                  </Link>
                </TableCell>
                <TableCell>
                  <span className="text-[11px] text-muted">{row.channels.join(" · ") || "—"}</span>
                </TableCell>
                <TableCell className="text-right font-mono text-xs">{formatMoney(row.priceMinor)}</TableCell>
                <TableCell className="text-right font-mono text-xs text-muted">
                  {formatMoney(row.reportedCostMinor)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {formatMoney(row.landedCostMinor)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-muted">
                  {formatMoney(row.fixedVariableMinor)}
                  {row.percentFeeBps > 0 ? ` + ${formatBps(row.percentFeeBps)}` : ""}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">{formatBps(row.grossMarginBps)}</TableCell>
                <TableCell className="text-right">
                  <span
                    className={`font-mono text-xs ${
                      row.contributionProfitMinor < 0
                        ? "text-danger"
                        : row.contributionMarginBps < 1000
                          ? "text-warn"
                          : "text-lime"
                    }`}
                  >
                    {formatBps(row.contributionMarginBps)}
                  </span>
                  <p className="font-mono text-[10px] text-faint">
                    {formatMoney(row.contributionProfitMinor)}/unit
                  </p>
                </TableCell>
                <TableCell>
                  {row.severity ? (
                    <Badge className={severityColor(row.severity)}>{row.severity}</Badge>
                  ) : (
                    <span className="text-[11px] text-faint">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-xs text-muted">No products match your filters.</p>
        ) : null}
      </div>
      <p className="text-[11px] text-faint">
        {filtered.length} of {rows.length} products · Contribution uses landed cost and estimated variable
        selling expenses. Advertising and returns are estimates.
      </p>
    </div>
  );
}