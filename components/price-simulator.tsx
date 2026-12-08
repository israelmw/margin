"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { simulatePrice } from "@/lib/finance/pricing";
import { formatBps, formatMoney } from "@/lib/utils";

export function PriceSimulator({
  initialPriceMinor,
  landedCostMinor,
  fixedVariableCostsMinor,
  percentFeeBps,
  units,
}: {
  initialPriceMinor: number;
  landedCostMinor: number;
  fixedVariableCostsMinor: number;
  percentFeeBps: number;
  units: number;
}) {
  const [price, setPrice] = useState(initialPriceMinor);
  const [discountBps, setDiscountBps] = useState(0);

  const result = useMemo(
    () =>
      simulatePrice({
        sellingPriceMinor: price,
        landedCostMinor,
        fixedVariableCostsMinor,
        percentFeeBps,
        discountBps,
        units,
      }),
    [price, landedCostMinor, fixedVariableCostsMinor, percentFeeBps, discountBps, units],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>What-if simulator</CardTitle>
        <p className="text-xs text-muted">Deterministic projection. Not a demand forecast.</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-wider text-faint">Selling price</span>
            <Input
              type="number"
              min={0}
              step={1}
              value={(price / 100).toFixed(2)}
              onChange={(event) => setPrice(Math.round(Number.parseFloat(event.target.value || "0") * 100))}
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-wider text-faint">Discount</span>
            <Input
              type="number"
              min={0}
              max={50}
              step={1}
              value={discountBps / 100}
              onChange={(event) =>
                setDiscountBps(Math.round(Number.parseFloat(event.target.value || "0") * 100))
              }
            />
          </label>
        </div>
        <input
          type="range"
          min={Math.max(100, Math.round(initialPriceMinor * 0.5))}
          max={Math.round(initialPriceMinor * 1.8)}
          step={1}
          value={price}
          onChange={(event) => setPrice(Number(event.target.value))}
          className="w-full accent-[#b7f36b]"
        />
        <div className="grid grid-cols-3 gap-4 border-t border-line pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-faint">Contribution</p>
            <p
              className={`mt-1 text-lg font-semibold tabular-nums ${
                result.contributionProfitMinor < 0 ? "text-danger" : "text-lime"
              }`}
            >
              {formatMoney(result.contributionProfitMinor)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-faint">Margin</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{formatBps(result.contributionMarginBps)}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-faint">Fee</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-muted">
              {formatMoney(result.percentFeeMinor)}
            </p>
          </div>
        </div>
        <p className="text-[11px] text-faint">
          At {units} units, projected contribution is {formatMoney(result.totalContributionProfitMinor)}. Assumes
          costs stay constant and the percentage fee applies to net sales.
        </p>
      </CardContent>
    </Card>
  );
}