"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function ShopifyConnect({ connected }: { connected: boolean }) {
  const router = useRouter();
  const [shopDomain, setShopDomain] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function connect() {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/connections/shopify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ shopDomain, accessToken }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Connection failed");
      setMessage({ tone: "ok", text: body.message });
      setAccessToken("");
      router.refresh();
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "Connection failed",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-lime" />
          Connect Shopify
        </CardTitle>
        <p className="text-xs text-muted">
          Use a custom app Admin API token with the required scopes. The token is encrypted
          server-side and never exposed to the browser after saving.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {connected ? (
          <p className="flex items-center gap-2 rounded-md border border-lime/20 bg-lime/5 p-3 text-xs text-lime">
            <CheckCircle2 className="h-4 w-4" /> A Shopify store is connected. You can replace the
            credentials below.
          </p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1.5 text-xs text-muted">
            Shop domain
            <Input
              value={shopDomain}
              onChange={(event) => setShopDomain(event.target.value)}
              placeholder="your-store.myshopify.com"
              autoComplete="off"
            />
          </label>
          <label className="space-y-1.5 text-xs text-muted">
            Admin API access token
            <Input
              value={accessToken}
              onChange={(event) => setAccessToken(event.target.value)}
              placeholder="shpat_…"
              type="password"
              autoComplete="off"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={connect} disabled={loading || !shopDomain || !accessToken}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {loading ? "Validating…" : "Validate and connect"}
          </Button>
          <p className="text-[11px] text-faint">
            Required scopes: read_products, write_products, read_inventory, write_inventory,
            read_orders, read_locations.
          </p>
        </div>
        {message ? (
          <p className={message.tone === "ok" ? "text-xs text-lime" : "text-xs text-danger"}>
            {message.text}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
