export interface CsvColumnMapping {
  sku: string;
  title?: string;
  price?: string;
  cost?: string;
  quantity?: string;
  supplier?: string;
  currency?: string;
}

export interface CsvPreviewRow {
  rowNumber: number;
  values: Record<string, string>;
  errors: string[];
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim().length > 0)) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim().length > 0)) rows.push(row);
  return rows;
}

export function previewCsv(input: {
  text: string;
  mapping: CsvColumnMapping;
  maxRows?: number;
}): { headers: string[]; rows: CsvPreviewRow[]; totalRows: number } {
  const parsed = parseCsv(input.text);
  if (parsed.length === 0) return { headers: [], rows: [], totalRows: 0 };
  const [headers, ...dataRows] = parsed;
  const indexOf = (column?: string) => (column ? headers.indexOf(column) : -1);
  const skuIndex = indexOf(input.mapping.sku);

  const rows = dataRows.slice(0, input.maxRows ?? 25).map((cells, index) => {
    const values: Record<string, string> = {};
    headers.forEach((header, cellIndex) => {
      values[header] = cells[cellIndex] ?? "";
    });
    const errors: string[] = [];
    if (skuIndex < 0) errors.push(`Mapped SKU column "${input.mapping.sku}" not found`);
    const sku = skuIndex >= 0 ? (cells[skuIndex] ?? "").trim() : "";
    if (!sku) errors.push("Missing SKU");
    return { rowNumber: index + 2, values, errors };
  });

  return { headers, rows, totalRows: dataRows.length };
}