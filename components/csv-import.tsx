"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Preview {
  headers: string[];
  sample: Record<string, string>[];
  totalRows: number;
  suggestedMapping: Record<string, string | undefined>;
}

export function CsvImport() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function onFile(selected: File) {
    setFile(selected);
    setResult(null);
    setLoading(true);
    const form = new FormData();
    form.set("file", selected);
    form.set("mode", "preview");
    const response = await fetch("/api/imports/csv", { method: "POST", body: form });
    const body = await response.json();
    setLoading(false);
    if (!response.ok) {
      setResult(body.error ?? "Could not read file");
      return;
    }
    setPreview(body);
    const initial: Record<string, string> = {};
    for (const [key, value] of Object.entries(body.suggestedMapping as Record<string, string | undefined>)) {
      if (value) initial[key] = value;
    }
    setMapping(initial);
  }

  async function runImport() {
    if (!file) return;
    setLoading(true);
    const form = new FormData();
    form.set("file", file);
    form.set("mode", "import");
    form.set("mapping", JSON.stringify(mapping));
    const response = await fetch("/api/imports/csv", { method: "POST", body: form });
    const body = await response.json();
    setLoading(false);
    if (!response.ok) {
      setResult(body.error ?? "Import failed");
      return;
    }
    setResult(`Imported ${body.imported} products · ${body.skipped} skipped`);
    setPreview(null);
    setFile(null);
    router.refresh();
  }

  const fields = [
    { key: "sku", label: "SKU (required)" },
    { key: "title", label: "Product title" },
    { key: "price", label: "Selling price" },
    { key: "cost", label: "Unit cost" },
    { key: "currency", label: "Currency" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>CSV / Excel import</CardTitle>
        <p className="text-xs text-muted">
          Map columns, preview validation, then import products and costs. Duplicate SKUs are reported,
          never silently overwritten.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(event) => {
            const selected = event.target.files?.[0];
            if (selected) void onFile(selected);
            event.target.value = "";
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Choose file
          </Button>
          {file ? (
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <FileSpreadsheet className="h-3.5 w-3.5" /> {file.name}
            </span>
          ) : null}
          {result ? <span className="text-xs text-lime">{result}</span> : null}
        </div>

        {preview ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {fields.map((field) => (
                <label key={field.key} className="space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-faint">{field.label}</span>
                  <select
                    value={mapping[field.key] ?? ""}
                    onChange={(event) => setMapping({ ...mapping, [field.key]: event.target.value })}
                    className="h-8 w-full rounded-[var(--radius-sm)] border border-line bg-ink-3 px-2 text-xs"
                  >
                    <option value="">Not mapped</option>
                    {preview.headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="overflow-x-auto rounded-md border border-line scrollbar-thin">
              <table className="w-full text-[11px]">
                <thead className="border-b border-line bg-white/[0.02]">
                  <tr>
                    {preview.headers.slice(0, 6).map((header) => (
                      <th key={header} className="px-3 py-2 text-left font-medium text-faint">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {preview.sample.map((row, index) => (
                    <tr key={index}>
                      {preview.headers.slice(0, 6).map((header) => (
                        <td key={header} className="max-w-[160px] truncate px-3 py-1.5 text-muted">
                          {row[header]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={runImport} disabled={loading || !mapping.sku}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Import {preview.totalRows} rows
              </Button>
              <span className="text-[11px] text-faint">Only new SKUs are imported.</span>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}