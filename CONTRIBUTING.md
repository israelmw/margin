# Contributing to Margin

Thanks for your interest. Margin is an open-source autonomous profit engineering
project built for the Vercel eve Builder Challenge.

## Development setup

```bash
git clone https://github.com/israelmw/margin.git
cd margin
npm install
cp .env.example .env.local   # add DATABASE_URL and AI_GATEWAY_API_KEY
npm run db:migrate
npm run demo:seed
npm run dev
```

## Quality gates

```bash
npm run typecheck
npm test
npx eve eval --url http://127.0.0.1:<eve-port>
npx playwright test
```

- Financial logic must be deterministic and covered by unit tests.
- Adapters must expose capability metadata and fail safely.
- Mutation tools must require approval and verify writes.
- Never commit secrets or real merchant data.

## Adding a commerce adapter

1. Implement `CommerceAdapter` from `lib/commerce/types.ts`.
2. Expose only capabilities the provider actually supports.
3. Add the provider to `lib/commerce/registry.ts` with an honest status.
4. Add contract tests under `tests/commerce/`.
5. Document setup and limitations in `docs/INTEGRATIONS.md`.

See `docs/INTEGRATIONS.md` for the adapter contract and the Sarah ERP
specification.