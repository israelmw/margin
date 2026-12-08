"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SettingsForm({
  initial,
  isDemo,
}: {
  initial: {
    targetContributionMarginBps: number;
    maxPriceChangeBps: number;
    priceRounding: string;
    costingMethod: string;
  };
  isDemo: boolean;
}) {
  const router = useRouter();
  const [target, setTarget] = useState(initial.targetContributionMarginBps / 100);
  const [maxChange, setMaxChange] = useState(initial.maxPriceChangeBps / 100);
  const [rounding, setRounding] = useState(initial.priceRounding);
  const [costing, setCosting] = useState(initial.costingMethod);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        targetContributionMarginBps: Math.round(target * 100),
        maxPriceChangeBps: Math.round(maxChange * 100),
        priceRounding: rounding,
        costingMethod: costing,
      }),
    });
    setSaving(false);
    setMessage(response.ok ? "Settings saved." : "Could not save settings.");
    if (response.ok) router.refresh();
  }

  async function reset() {
    if (!confirm("Reset this demo workspace to its original state? All investigations and approvals will be lost.")) {
      return;
    }
    setResetting(true);
    const response = await fetch("/api/demo/reset", { method: "POST" });
    if (response.ok) {
      router.push("/overview");
      router.refresh();
    } else {
      setMessage("Could not reset the demo.");
      setResetting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-faint">Target contribution margin (%)</span>
          <Input
            type="number"
            min={0}
            max={90}
            step={0.5}
            value={target}
            onChange={(event) => setTarget(Number.parseFloat(event.target.value || "0"))}
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-faint">Maximum price change (%)</span>
          <Input
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={maxChange}
            onChange={(event) => setMaxChange(Number.parseFloat(event.target.value || "0"))}
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-faint">Price rounding</span>
          <select
            value={rounding}
            onChange={(event) => setRounding(event.target.value)}
            className="h-9 w-full rounded-[var(--radius-sm)] border border-line bg-ink-3 px-3 text-sm"
          >
            <option value="up_to_cents">Up to cents</option>
            <option value="up_to_whole">Up to whole currency</option>
            <option value="psychological_99">Psychological .99</option>
            <option value="none">No rounding</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-faint">Costing method</span>
          <select
            value={costing}
            onChange={(event) => setCosting(event.target.value)}
            className="h-9 w-full rounded-[var(--radius-sm)] border border-line bg-ink-3 px-3 text-sm"
          >
            <option value="weighted_average">Weighted average</option>
            <option value="fifo">FIFO</option>
            <option value="landed_replacement">Landed replacement cost</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save settings
        </Button>
        {isDemo ? (
          <Button variant="destructive" onClick={reset} disabled={resetting}>
            {resetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Reset demo workspace
          </Button>
        ) : null}
        {message ? <span className="text-xs text-muted">{message}</span> : null}
      </div>
    </div>
  );
}