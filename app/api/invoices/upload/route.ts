import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { extractText, getDocumentProxy } from "unpdf";
import { db } from "@/lib/db";
import { invoices } from "@/lib/db/schema";
import { requireSession } from "@/lib/auth/server";
import { recordAudit } from "@/agent/lib/context";
import { revalidateOrg } from "@/lib/cache";

export const maxDuration = 60;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["application/pdf", "image/png", "image/jpeg"]);

export async function POST(request: Request) {
  const session = await requireSession();
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "A file is required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds the 5 MB limit" }, { status: 413 });
  }
  if (!ALLOWED.has(file.type)) {
    return NextResponse.json({ error: "Only PDF, PNG and JPEG files are supported" }, { status: 415 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const signature =
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
      ? "application/pdf"
      : bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
        ? "image/png"
        : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
          ? "image/jpeg"
          : null;
  if (!signature || signature !== file.type) {
    return NextResponse.json({ error: "File content does not match its declared type" }, { status: 415 });
  }

  let fileUrl: string | null = null;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`invoices/${session.orgId}/${Date.now()}-${file.name}`, Buffer.from(bytes), {
      access: "private",
      contentType: file.type,
    });
    fileUrl = blob.url;
  }

  let extraction: Record<string, unknown> = {
    status: "needs_review",
    method: "manual",
    note: "No text could be extracted automatically. The agent must not invent values.",
  };

  if (file.type === "application/pdf") {
    try {
      const pdf = await getDocumentProxy(bytes);
      const { text, totalPages } = await extractText(pdf, { mergePages: true });
      const clean = (text ?? "").trim();
      extraction = {
        status: clean.length > 0 ? "extracted" : "needs_review",
        method: "pdf_text",
        pages: totalPages,
        text: clean.slice(0, 24000),
        truncated: clean.length > 24000,
      };
    } catch {
      extraction = {
        status: "needs_review",
        method: "pdf_text_failed",
        note: "PDF text extraction failed. Provide structured values or review manually.",
      };
    }
  } else {
    extraction = {
      status: "needs_review",
      method: "image_upload",
      note: "Image stored for review. OCR/vision extraction is not enabled in this deployment.",
    };
  }

  const number = `UPLOAD-${Date.now().toString(36).toUpperCase()}`;
  const [invoice] = await db
    .insert(invoices)
    .values({
      orgId: session.orgId,
      number,
      status: "received",
      currency: "USD",
      source: "upload",
      fileUrl,
      extraction,
    })
    .returning();

  await recordAudit({
    orgId: session.orgId,
    actorType: "user",
    actorId: session.userId,
    action: "invoice.uploaded",
    entityType: "invoice",
    entityId: invoice.id,
    data: { filename: file.name, size: file.size, type: file.type, stored: Boolean(fileUrl) },
  });

  revalidateOrg(session.orgId);
  return NextResponse.json({ invoiceId: invoice.id, number, extraction });
}
