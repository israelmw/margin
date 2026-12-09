# Progress

Updated: 2026-12-08

## Verified working

- `npm run typecheck` passes.
- Playwright E2E: 2/2, including approval resumed by the server after the tab is
  closed, execution and read-after-write verification.
- Production flow verified end to end at https://margin.patmos.io: investigation,
  approval (`resumed: true`), executed, verified, follow-up scheduled.
- Agent evals: 3/3 with 32 gates on the smaller default model.
- Ask Margin chat: real eve session with streamed tool calls and Markdown answers.
- Shopify connection: secure token validation and AES-256-GCM encrypted storage.
  Adapter ready; no store connected in the public demo.
- `npm test`: 37 tests pass (financial engine, Shopify, Odoo, CSV).
- `npx eve eval --url ...`: golden-path 21/21 gates, financial-tools 7/7,
  ambiguous-matching 4/4.
- Playwright: 2/2 E2E tests pass, including browser reload during a pending
  durable approval, approval, execution, verification, and scheduled review.
- Manual golden path against the real eve dev server:
  - INV-2401 extracted, reconciled, landed cost $13.00/unit.
  - Finding: contribution margin 4%.
  - Proposal: cost $10.00 → $13.00 and price $25.00 → $30.27.
  - Turn paused on native eve approval.
  - Approval resumed execution; both mutations verified by read-after-write.
  - Follow-up review scheduled.

## Integration status

| Provider | Status |
| --- | --- |
| Reference ERP | Live in demo, persistent |
| Demo storefront | Simulated data, persistent writes |
| Shopify | Real adapter, awaiting credentials |
| Odoo | Real read-only adapter, awaiting credentials |
| CSV / Excel | Live |
| WooCommerce, Sarah, others | Planned |

## Deployment and submission

- Production: https://margin.patmos.io (public, verified).
- GitHub: https://github.com/israelmw/margin (public).
- Demo film: `artifacts/margin-demo.mp4` (55s, 1080p30, H.264 + AAC). Only the
  two generated shots without artifacts are used; the rest is original motion
  typography and real screenshots of the light, Vercel-style UI. No burned-in
  caption bar; subtitles ship separately in `artifacts/margin-demo.srt`.
  Earlier cuts are kept as `artifacts/margin-film-72s.mp4`,
  `artifacts/margin-performance-31s.mp4` and `artifacts/margin-story-94s.mp4`.
  - Story: a merchant does everything right and still loses money. Cinematic
    B-roll carries the emotion; real production UI proves the investigation,
    durable approval, execution and verification.
  - Narration: ElevenLabs v4 (Rachel) via Vercel AI Gateway.
  - Original cinematic B-roll: Google Veo 3.1 via Vercel AI Gateway.
  - Approval actions now queue the decision until the durable interaction
    reconnects, fixing a race found during recording.
- `SUBMISSION.md` contains the launch post, YouTube metadata and final report.
- Vercel schedule `eve.daily-profit-audit` verified active (`0 6 * * *`).

## Remaining manual actions

- Upload the video to YouTube and publish the X launch post.
- Submit at https://eve.dev/challenge.