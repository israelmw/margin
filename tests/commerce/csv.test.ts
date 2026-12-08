import { describe, expect, it } from "vitest";
import { parseCsv, previewCsv } from "../../lib/commerce/csv-parse";

describe("CSV import", () => {
  it("parses quoted fields and escaped quotes", () => {
    const rows = parseCsv('sku,title,price\nNS-1,"Bottle, 25oz",25.00\nNS-2,"He said ""hi""",10.00');
    expect(rows).toEqual([
      ["sku", "title", "price"],
      ["NS-1", "Bottle, 25oz", "25.00"],
      ["NS-2", 'He said "hi"', "10.00"],
    ]);
  });

  it("previews mapped rows and reports missing SKUs", () => {
    const preview = previewCsv({
      text: "sku,title,price\nNS-1,Bottle,25\n,No SKU,10",
      mapping: { sku: "sku", title: "title", price: "price" },
    });
    expect(preview.totalRows).toBe(2);
    expect(preview.rows[0].errors).toEqual([]);
    expect(preview.rows[1].errors).toContain("Missing SKU");
  });

  it("reports a missing mapped column", () => {
    const preview = previewCsv({
      text: "code,title\nNS-1,Bottle",
      mapping: { sku: "sku" },
    });
    expect(preview.rows[0].errors[0]).toMatch(/Mapped SKU column/);
  });
});
