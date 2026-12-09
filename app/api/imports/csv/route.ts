import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { csvImports } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/server";
import { canWrite } from "@/lib/auth/core";
import { importProductRows, parseCsv, type CsvColumnMapping } from "@/lib/commerce/csv";
import { recordAudit } from "@/agent/lib/context";
import { revalidateOrg } from "@/lib/cache";

export const maxDuration = 60;
const MAX_BYTES = 5 * 1024 * 1024;

function suggest(headers: string[], pattern: RegExp): string | undefined {
  return headers.find((header) => pattern.test(header));
}

function toObjects(rows: string[][]): { headers: string[]; objects: Record<string, string>[] } {
  if (rows.length === 0) return { headers: [], objects: [] };
  const [headers, ...data] = rows;
  return {
    headers,
    objects: data.map((cells) => {
      const object: Record<string, string> = {};
      headers.forEach((header, index) => {
        object[header] = cells[index] ?? "";
      });
      return object;
    }),
  };
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!canWrite(session.role)) {
    return NextResponse.json({ error: "Your role cannot import data" }, { status: 403 });
  }
  const form = await request.formData();
  const file = form.get("file");
  const mode = String(form.get("mode") ?? "preview");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "A CSV or Excel file is required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds the 5 MB limit" }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let rows: string[][];
  if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
    const workbook = XLSX.read(bytes, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" }) as string[][];
  } else {
    rows = parseCsv(new TextDecoder().decode(bytes));
  }

  const { headers, objects } = toObjects(rows);
  if (headers.length === 0) {
    return NextResponse.json({ error: "The file has no header row" }, { status: 400 });
  }

  const suggestedMapping: CsvColumnMapping = {
    sku: suggest(headers, /sku|item.?code|variant/i) ?? headers[0],
    title: suggest(headers, /title|name|description/i),
    price: suggest(headers, /price|retail/i),
    cost: suggest(headers, /cost|wholesale/i),
    quantity: suggest(headers, /quantity|qty|stock/i),
    supplier: suggest(headers, /supplier|vendor/i),
    currency: suggest(headers, /currency/i),
  };

  if (mode === "preview") {
    return NextResponse.json({
      headers,
      sample: objects.slice(0, 8),
      totalRows: objects.length,
      suggestedMapping,
    });
  }

  const mappingRaw = form.get("mapping");
  const mapping = mappingRaw ? (JSON.parse(String(mappingRaw)) as CsvColumnMapping) : suggestedMapping;
  if (!mapping.sku || !headers.includes(mapping.sku)) {
    return NextResponse.json({ error: "A valid SKU column mapping is required" }, { status: 400 });
  }

  const result = await importProductRows({ orgId: session.orgId, rows: objects, mapping });
  const [record] = await db
    .insert(csvImports)
    .values({
      orgId: session.orgId,
      filename: file.name,
      status: result.errors.length ? "completed_with_errors" : "completed",
      mapping: mapping as unknown as Record<string, string>,
      stats: { imported: result.imported, skipped: result.skipped, totalRows: objects.length },
      errors: result.errors,
    })
    .returning();

  await recordAudit({
    orgId: session.orgId,
    actorType: "user",
    actorId: session.userId,
    action: "csv.imported",
    entityType: "csv_import",
    entityId: record.id,
    data: { filename: file.name, imported: result.imported, skipped: result.skipped },
  });

  revalidateOrg(session.orgId);
  return NextResponse.json({ importId: record.id, ...result, totalRows: objects.length });
}