"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DemoGate() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/demo/start", { method: "POST" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? "Could not start the demo");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start the demo");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-6">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-lime/30 bg-lime/10">
          <span className="text-xl font-semibold text-lime">m</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Enter the Margin demo</h1>
          <p className="text-sm text-muted">
            You will get an isolated workspace for Northstar Supply, a fictional international commerce
            brand with 120 products, 40 days of orders and a live profitability investigation.
          </p>
        </div>
        <Button size="lg" className="w-full" onClick={start} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {loading ? "Preparing your workspace…" : "Launch live demo"}
        </Button>
        {error ? <p className="text-xs text-danger">{error}</p> : null}
        <p className="text-[11px] text-faint">
          No registration or external credentials. Demo sessions expire after 24 hours. All data is
          synthetic.
        </p>
      </div>
    </div>
  );
}