"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InvestigateButton({ invoiceId, label = "Investigate" }: { invoiceId: string; label?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/agent/investigate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not start investigation");
      router.push(`/activity?session=${encodeURIComponent(body.sessionId)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start investigation");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" onClick={start} disabled={loading}>
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
        {loading ? "Starting…" : label}
      </Button>
      {error ? <span className="text-[10px] text-danger">{error}</span> : null}
    </div>
  );
}

export function UploadInvoiceButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function upload(file: File) {
    setLoading(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/invoices/upload", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Upload failed");
      setMessage(`${body.number} uploaded · ${body.extraction.status}`);
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = "";
        }}
      />
      <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {loading ? "Uploading…" : "Upload invoice"}
      </Button>
      {message ? <span className="text-[10px] text-muted">{message}</span> : null}
    </div>
  );
}