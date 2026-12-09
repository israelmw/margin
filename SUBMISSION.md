# Margin — Builder Challenge Submission

## Verified links

- Live demo: https://margin.patmos.io
- GitHub: https://github.com/israelmw/margin
- Eve health: https://margin.patmos.io/eve/v1/health
- Demo video (local render): `artifacts/margin-demo.mp4`
- Thumbnail: `artifacts/margin-thumbnail.png`
- Ask Margin: real eve chat with streamed tool calls
- Shopify: real Admin GraphQL adapter with encrypted token connection; adapter ready, no store connected
- GitHub social preview: `artifacts/github-social.png`
- Logo: `artifacts/margin-logo.svg`
- Captions: `artifacts/margin-demo.srt`
- Narration script: `artifacts/margin-narration.md`

YouTube URL: not published. Upload `artifacts/margin-demo.mp4` and add the URL
here before submitting.

## Short description

An autonomous agent that detects and fixes profit leaks across Shopify and ERP systems.

(87 characters.)

## X launch post

Introducing Margin.

An autonomous profit engineer for Shopify and modern ERP systems.

It reconciles supplier invoices, calculates real product costs, detects profit
leaks, proposes corrective actions, and verifies the results.

Built with @eve for the Builder Challenge.

Not another chatbot. An agent with a real job.

Live demo: https://margin.patmos.io
GitHub: https://github.com/israelmw/margin
Demo video: [add YouTube URL after upload]

## YouTube metadata

Title:

Margin — The Autonomous Profit Engineer | eve Builder Challenge

Description:

Margin is an autonomous profit engineer for modern commerce.

It connects Shopify, ERP and CSV data, reconciles supplier invoices, calculates
real landed costs, detects margin erosion, proposes corrective actions, waits for
human approval, executes approved changes, verifies them against the connected
systems, and schedules a follow-up review.

The demo film follows Rodri, a fictional clothing maker who knows every supplier
invoice but not the costs that arrive after the sale. Margin finds those hidden
costs, shows the exact fix, and helps him protect his margin.

The product's interactive scenario follows a $25 bottle that appears to have a
60% gross margin. After freight, duties, payment fees, shipping and advertising,
it contributes just $1 — a 4% contribution margin. Margin investigates,
proposes an exact correction, pauses durably for approval, executes, and
verifies.

Built with eve: a Profit Supervisor, specialist subagents, typed tools,
checkpointed durable execution, native approvals, schedules, and evals.

Live demo: https://margin.patmos.io
Source: https://github.com/israelmw/margin

Margin is not endorsed by Vercel, Shopify, or any other provider. Demo data is
synthetic. Real Shopify and Odoo adapters are implemented but require
credentials.

## Final engineering report

### Delivered

- Live Vercel deployment: https://margin.patmos.io
- Public repository: https://github.com/israelmw/margin
- Local project: `/Users/israelwegierski/Code/margin`
- Demo film: `artifacts/margin-demo.mp4` (55s, 1920×1080, 30fps, H.264 + AAC)
  - Only the two artifact-free generated shots; the rest is original motion typography and real UI
  - Captions are not burned in; `artifacts/margin-demo.srt` ships separately
  - Alternates: `artifacts/margin-film-72s.mp4`, `artifacts/margin-performance-31s.mp4`, `artifacts/margin-story-94s.mp4`
  - Narration: ElevenLabs v4 (Rachel) via Vercel AI Gateway.
  - Original cinematic B-roll: Google Veo 3.1 via Vercel AI Gateway.
  - Product interactions are real Playwright recordings of the deployment.
- Thumbnail: `artifacts/margin-thumbnail.png`
- Ask Margin: real eve chat with streamed tool calls
- Shopify: real Admin GraphQL adapter with encrypted token connection; adapter ready, no store connected

### Integrations

| Provider | State |
| --- | --- |
| Reference ERP | Implemented, persistent, exercised in demo |
| Demo storefront | Simulated data, persistent writes, clearly labeled |
| CSV / Excel | Implemented and exercised |
| Shopify Admin GraphQL | Implemented; awaiting merchant credentials |
| Odoo | Implemented read-only; awaiting credentials |
| WooCommerce, Sarah, others | Planned/specification only |

### Eve primitives actually used

- Filesystem-first root agent and three declared subagents.
- `defineTool` with Zod schemas.
- `approval: always()` native durable approval.
- Session streaming, reconnect and resume after browser reload.
- `defineSchedule` daily profitability audit.
- `defineEval` evals with real agent execution.
- Runtime usage limits and session timeouts.

### Verification

- Typecheck: pass.
- Unit/adapter tests: 37 passed.
- Eve evals: golden-path 21/21 gates; financial-tools 7/7; ambiguous-matching
  4/4.
- Playwright E2E: 2 passed, including reload during pending approval, approval,
  execution, verification, scheduled review, and rejection.
- Production golden path: proposal created, durable pause, approval, two
  mutations executed, read-after-write verification passed, follow-up scheduled.
- Vercel schedule `eve.daily-profit-audit` verified active with cron
  `0 6 * * *`.
- Video validation: H.264, 1920×1080, 30fps, 89s, AAC audio, captions and
  thumbnail present.

### Security safeguards

Organization-scoped data, role-based approvals, SHA-256 payload binding,
expiration, duplicate-execution prevention, stale-write checks, read-after-write
verification, private Blob storage, file signature validation, SSRF protections,
rate limits, audit history, and no customer-identifying data sent to models.

### Known limitations

- Public demo uses synthetic data, a reference ERP and simulated storefront.
- Real Shopify/Odoo writes are not exercised without credentials.
- Image invoice OCR is not enabled.
- Demo tenants share a database and are not production tenant isolation.
- YouTube/X publication requires manual upload.

### Remaining manual actions

1. Upload `artifacts/margin-demo.mp4` to YouTube and add the URL here and in the
   X post.
2. Publish the X launch post tagging @eve.
3. Submit the live URL, GitHub URL and short description at
   https://eve.dev/challenge.
