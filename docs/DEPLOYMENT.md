# Deployment

## Local development

```bash
npm install
cp .env.example .env.local
# Set DATABASE_URL and AI_GATEWAY_API_KEY
npm run db:migrate
npm run demo:seed
npm run dev
```

`next dev` starts Next.js and the eve agent through `eve/next`.

## Database

Any PostgreSQL 15+ database works. The reference deployment uses Neon through
the Vercel Marketplace.

```bash
npm run db:generate   # create versioned SQL migration
npm run db:migrate    # apply migrations
```

## Vercel

1. Link the project: `npx eve link --project margin --non-interactive`.
2. Provision PostgreSQL and connect it to the project.
3. Set `AI_GATEWAY_API_KEY` if not relying on Vercel OIDC, plus optional
   `BLOB_READ_WRITE_TOKEN`, Shopify and Odoo credentials.
4. Deploy: `npx eve deploy --non-interactive --yes`.

The build runs `next build`; `withEve` emits the agent service, schedules and
workflow routes. The daily audit is `agent/schedules/daily-profit-audit.ts`.

## Verification

```bash
curl https://<deployment>/eve/v1/health
```

Then open the deployment, launch the demo, process INV-2401, approve the
proposal and confirm verified mutations and the scheduled review.

## Notes

- The public demo uses synthetic data and a persistent reference ERP.
- Real Shopify/Odoo writes require credentials and explicit authorization.
- Do not point the demo at a production merchant store.