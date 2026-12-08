# Security

Margin handles supplier invoices and commerce financial data. Treat all such
data as sensitive.

## Reporting

Please report vulnerabilities privately to the repository owner rather than
opening a public issue.

## Controls implemented

- Server-side secret storage; Admin API tokens never reach the browser.
- Organization-scoped queries and session authorization.
- Role-based approval for financial mutations (`owner`, `admin`, `finance`).
- Immutable action payloads with SHA-256 hashes and expiration.
- Read-after-write verification for external mutations.
- Private Vercel Blob storage for uploaded invoices when configured.
- File size limits (5 MB), MIME checks and magic-byte validation.
- Shopify webhook HMAC verification helper.
- SSRF protections for Shopify shop domains and Odoo URLs.
- Rate limits for demo tenant creation and agent investigations.
- Prompt-injection posture: document content is data, never authorization.
- No customer-identifying data is sent to models; sales tools return aggregates.

## Known limitations

- The public demo uses synthetic data and a persistent reference ERP.
- Image invoice OCR is not enabled; image uploads require manual review.
- Real Shopify and Odoo connections require credentials and are not exercised
  in the public deployment.
- Demo tenants are isolated by session cookie but share one database; they are
  not a substitute for production tenant isolation.